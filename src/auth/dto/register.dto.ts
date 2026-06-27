import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayNotEmpty,
  IsArray,
  IsEmail,
  IsEnum,
  IsString,
  Length,
  MaxLength,
  MinLength,
} from 'class-validator';
import { PUBLIC_REGISTRATION_ROLES } from '../../common/auth/role.type';
import type { PublicRegistrationRole } from '../../common/auth/role.type';

export class RegisterDto {
  @ApiProperty({ example: 'multi_dana' })
  @IsString()
  @Length(3, 64)
  username!: string;

  @ApiProperty({ example: 'dana@example.com' })
  @IsEmail()
  @MaxLength(255)
  email!: string;

  @ApiProperty({ example: 'Dana Multi Role' })
  @IsString()
  @Length(2, 120)
  fullName!: string;

  @ApiProperty({ example: 'Password123!' })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password!: string;

  @ApiProperty({ enum: PUBLIC_REGISTRATION_ROLES, isArray: true, example: ['BUYER', 'SELLER'] })
  @IsArray()
  @ArrayNotEmpty()
  @IsEnum(PUBLIC_REGISTRATION_ROLES, { each: true })
  roles!: PublicRegistrationRole[];
}
