import { SetMetadata } from '@nestjs/common';
import { Role } from './role.type';

export const REQUIRED_ROLES_KEY = 'required_roles';
export const Roles = (...roles: Role[]) => SetMetadata(REQUIRED_ROLES_KEY, roles);
