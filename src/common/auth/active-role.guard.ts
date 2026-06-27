import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { REQUIRED_ROLES_KEY } from './roles.decorator';
import { Role } from './role.type';

@Injectable()
export class ActiveRoleGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<Role[]>(REQUIRED_ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles?.length) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user?.activeRole) {
      throw new ForbiddenException('Choose an active role before accessing this endpoint.');
    }

    if (!requiredRoles.includes(user.activeRole)) {
      throw new ForbiddenException(`Endpoint requires active role: ${requiredRoles.join(', ')}.`);
    }

    return true;
  }
}
