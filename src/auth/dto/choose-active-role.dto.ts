import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { ROLES } from '../../common/auth/role.type';
import type { Role } from '../../common/auth/role.type';

export class ChooseActiveRoleDto {
  @ApiProperty({ enum: ROLES, example: 'BUYER' })
  @IsEnum(ROLES)
  role!: Role;
}
