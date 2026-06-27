import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { JwtSignOptions } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { and, eq, or } from 'drizzle-orm';
import { isUniqueViolation } from '../common/errors/is-unique-violation';
import { sanitizeText } from '../common/security/sanitize';
import { DB } from '../db/db.module';
import type { Db } from '../db/db.module';
import { authSessions, carts, userRoles, users, wallets } from '../db/schema';
import { ChooseActiveRoleDto } from './dto/choose-active-role.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import type { JwtPayload } from '../common/auth/jwt-payload';
import type { PublicRegistrationRole, Role } from '../common/auth/role.type';

@Injectable()
export class AuthService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  async register(dto: RegisterDto) {
    const roles = [...new Set(dto.roles)] as PublicRegistrationRole[];
    if (!roles.length) {
      throw new BadRequestException('At least one non-admin role is required.');
    }

    const username = dto.username.trim().toLowerCase();
    const email = dto.email.trim().toLowerCase();
    const passwordHash = await argon2.hash(dto.password);

    try {
      return await this.db.transaction(async (tx) => {
        const [user] = await tx
          .insert(users)
          .values({
            username,
            email,
            fullName: sanitizeText(dto.fullName),
            passwordHash,
          })
          .returning({
            id: users.id,
            username: users.username,
            email: users.email,
            fullName: users.fullName,
            createdAt: users.createdAt,
          });

        await tx.insert(userRoles).values(roles.map((role) => ({ userId: user.id, role })));

        if (roles.includes('BUYER')) {
          await tx.insert(wallets).values({ buyerId: user.id });
          await tx.insert(carts).values({ buyerId: user.id });
        }

        return {
          user,
          roles,
        };
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('Username or email is already registered.');
      }

      throw error;
    }
  }

  async login(dto: LoginDto) {
    const identifier = dto.usernameOrEmail.trim().toLowerCase();

    const [user] = await this.db
      .select()
      .from(users)
      .where(or(eq(users.username, identifier), eq(users.email, identifier)))
      .limit(1);

    if (!user || !(await argon2.verify(user.passwordHash, dto.password))) {
      throw new UnauthorizedException('Invalid username/email or password.');
    }

    const roles = await this.getOwnedRoles(user.id);
    if (!roles.length) {
      throw new ForbiddenException('This account has no assigned roles.');
    }

    const activeRole = roles.length === 1 ? roles[0] : null;
    const expiresAt = this.getAccessTokenExpiryDate();

    const [session] = await this.db
      .insert(authSessions)
      .values({
        userId: user.id,
        activeRole,
        expiresAt,
      })
      .returning();

    return {
      accessToken: await this.signAccessToken({
        sub: user.id,
        sid: session.id,
        activeRole,
        version: session.version,
      }),
      tokenType: 'Bearer',
      expiresAt,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
      },
      roles,
      activeRole,
      requiresRoleSelection: activeRole === null,
    };
  }

  async chooseActiveRole(userId: string, sessionId: string, dto: ChooseActiveRoleDto) {
    const ownedRoles = await this.getOwnedRoles(userId);
    if (!ownedRoles.includes(dto.role)) {
      throw new ForbiddenException('You do not own that role.');
    }

    const [session] = await this.db
      .select()
      .from(authSessions)
      .where(and(eq(authSessions.id, sessionId), eq(authSessions.userId, userId)))
      .limit(1);

    if (!session || session.revokedAt || session.expiresAt <= new Date()) {
      throw new UnauthorizedException('Invalid or expired session.');
    }

    const nextVersion = session.version + 1;
    const [updated] = await this.db
      .update(authSessions)
      .set({
        activeRole: dto.role,
        version: nextVersion,
        updatedAt: new Date(),
      })
      .where(and(eq(authSessions.id, sessionId), eq(authSessions.userId, userId)))
      .returning();

    return {
      accessToken: await this.signAccessToken({
        sub: userId,
        sid: sessionId,
        activeRole: dto.role,
        version: updated.version,
      }),
      tokenType: 'Bearer',
      expiresAt: updated.expiresAt,
      roles: ownedRoles,
      activeRole: dto.role,
      requiresRoleSelection: false,
    };
  }

  async logout(userId: string, sessionId: string) {
    await this.db
      .update(authSessions)
      .set({
        revokedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(and(eq(authSessions.id, sessionId), eq(authSessions.userId, userId)));

    return { success: true };
  }

  async getProfile(userId: string, sessionId: string) {
    const [profile] = await this.db
      .select({
        id: users.id,
        username: users.username,
        email: users.email,
        fullName: users.fullName,
        activeRole: authSessions.activeRole,
        sessionExpiresAt: authSessions.expiresAt,
      })
      .from(users)
      .innerJoin(authSessions, eq(authSessions.userId, users.id))
      .where(and(eq(users.id, userId), eq(authSessions.id, sessionId)))
      .limit(1);

    if (!profile) {
      throw new UnauthorizedException('Profile session was not found.');
    }

    return {
      ...profile,
      roles: await this.getOwnedRoles(userId),
      financialSummaryPlaceholder: {
        buyerWallet: null,
        sellerIncome: null,
        driverEarnings: null,
        note: 'Financial summaries are introduced in later phases.',
      },
    };
  }

  private async getOwnedRoles(userId: string): Promise<Role[]> {
    const rows = await this.db
      .select({ role: userRoles.role })
      .from(userRoles)
      .where(eq(userRoles.userId, userId));

    return rows.map((row) => row.role as Role);
  }

  private signAccessToken(payload: JwtPayload): Promise<string> {
    const expiresIn = this.config.get<string>(
      'JWT_ACCESS_EXPIRES_IN',
      '2h',
    ) as JwtSignOptions['expiresIn'];

    return this.jwtService.signAsync(payload, {
      secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      expiresIn,
    });
  }

  private getAccessTokenExpiryDate(): Date {
    const expiresIn = this.config.get<string>('JWT_ACCESS_EXPIRES_IN', '2h');
    const match = /^(\d+)([smhd])$/.exec(expiresIn);

    if (!match) {
      return new Date(Date.now() + 2 * 60 * 60 * 1000);
    }

    const value = Number(match[1]);
    const unit = match[2];
    const multipliers = {
      s: 1000,
      m: 60 * 1000,
      h: 60 * 60 * 1000,
      d: 24 * 60 * 60 * 1000,
    } as const;

    return new Date(Date.now() + value * multipliers[unit as keyof typeof multipliers]);
  }
}
