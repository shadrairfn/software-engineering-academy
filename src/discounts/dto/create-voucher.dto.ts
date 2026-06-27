import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsISO8601, IsOptional, IsString, MaxLength, Min } from 'class-validator';

const DISCOUNT_VALUE_TYPES = ['FIXED', 'PERCENT'] as const;

export class CreateVoucherDto {
  @ApiProperty({ example: 'VOUCHER50' })
  @IsString()
  @MaxLength(60)
  code!: string;

  @ApiProperty({ enum: DISCOUNT_VALUE_TYPES, example: 'FIXED' })
  @IsEnum(DISCOUNT_VALUE_TYPES)
  valueType!: (typeof DISCOUNT_VALUE_TYPES)[number];

  @ApiProperty({ example: 50000, minimum: 1 })
  @IsInt()
  @Min(1)
  value!: number;

  @ApiPropertyOptional({ example: 100000, minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  maxDiscount?: number;

  @ApiPropertyOptional({ example: 250000, minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  minSubtotal?: number;

  @ApiProperty({ example: 10, minimum: 1 })
  @IsInt()
  @Min(1)
  remainingUsage!: number;

  @ApiProperty({ example: '2026-12-31T23:59:59.000Z' })
  @IsISO8601()
  expiresAt!: string;
}
