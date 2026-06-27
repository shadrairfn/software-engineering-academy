import { Role } from './role.type';

export interface JwtPayload {
  sub: string;
  sid: string;
  activeRole: Role | null;
  version: number;
}

export interface CurrentUserPayload extends JwtPayload {
  username: string;
  roles: Role[];
}
