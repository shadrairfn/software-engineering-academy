import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { and, eq, isNull } from 'drizzle-orm';
import { ExtractJwt, Strategy } from 'passport-jwt';
import type { CurrentUserPayload, JwtPayload } from '../common/auth/jwt-payload';
import type { Role } from '../common/auth/role.type';
import { DB } from '../db/db.module';
import type { Db } from '../db/db.module';
import { authSessions, userRoles, users } from '../db/schema';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    @Inject(DB) private readonly db: Db,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_ACCESS_SECRET'),
    });
  }

  async validate(payload: JwtPayload): Promise<CurrentUserPayload> {
    const [session] = await this.db
      .select({
        id: authSessions.id,
        userId: authSessions.userId,
        activeRole: authSessions.activeRole,
        version: authSessions.version,
        expiresAt: authSessions.expiresAt,
        username: users.username,
      })
      .from(authSessions)
      .innerJoin(users, eq(users.id, authSessions.userId))
      .where(
        and(
          eq(authSessions.id, payload.sid),
          eq(authSessions.userId, payload.sub),
          isNull(authSessions.revokedAt),
        ),
      )
      .limit(1);

    if (!session || session.expiresAt <= new Date() || session.version !== payload.version) {
      throw new UnauthorizedException('Invalid or expired session.');
    }

    const roles = await this.db
      .select({ role: userRoles.role })
      .from(userRoles)
      .where(eq(userRoles.userId, payload.sub));

    const ownedRoles = roles.map((row) => row.role as Role);

    if (payload.activeRole !== session.activeRole) {
      throw new UnauthorizedException('Token active role does not match the current session.');
    }

    if (session.activeRole && !ownedRoles.includes(session.activeRole as Role)) {
      throw new UnauthorizedException('Active role is no longer available for this user.');
    }

    return {
      sub: payload.sub,
      sid: payload.sid,
      activeRole: session.activeRole as Role | null,
      version: session.version,
      username: session.username,
      roles: ownedRoles,
    };
  }
}
