import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsISO8601, IsOptional, IsString, MaxLength, Min } from 'class-validator';

const DISCOUNT_VALUE_TYPES = ['FIXED', 'PERCENT'] as const;

export class CreatePromoDto {
  @ApiProperty({ example: 'PROMO10' })
  @IsString()
  @MaxLength(60)
  code!: string;

  @ApiProperty({ enum: DISCOUNT_VALUE_TYPES, example: 'PERCENT' })
  @IsEnum(DISCOUNT_VALUE_TYPES)
  valueType!: (typeof DISCOUNT_VALUE_TYPES)[number];

  @ApiProperty({ example: 10, minimum: 1 })
  @IsInt()
  @Min(1)
  value!: number;

  @ApiPropertyOptional({ example: 30000, minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  maxDiscount?: number;

  @ApiPropertyOptional({ example: 100000, minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  minSubtotal?: number;

  @ApiProperty({ example: '2026-01-01T00:00:00.000Z' })
  @IsISO8601()
  startsAt!: string;

  @ApiProperty({ example: '2026-12-31T23:59:59.000Z' })
  @IsISO8601()
  expiresAt!: string;
}
