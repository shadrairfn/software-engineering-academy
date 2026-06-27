export const ROLES = ['ADMIN', 'SELLER', 'BUYER', 'DRIVER'] as const;
export const PUBLIC_REGISTRATION_ROLES = ['SELLER', 'BUYER', 'DRIVER'] as const;

export type Role = (typeof ROLES)[number];
export type PublicRegistrationRole = (typeof PUBLIC_REGISTRATION_ROLES)[number];

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && ROLES.includes(value as Role);
}
