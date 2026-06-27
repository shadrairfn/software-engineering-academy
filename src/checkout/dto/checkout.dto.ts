import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { DELIVERY_METHODS } from '../../common/delivery/delivery-rules';
import type { DeliveryMethod } from '../../common/delivery/delivery-rules';

export class CheckoutDto {
  @ApiProperty({ example: '3d5f9ec8-1b8a-4a12-a2c5-36ad7160f5e8' })
  @IsUUID()
  addressId!: string;

  @ApiProperty({ enum: DELIVERY_METHODS, example: 'REGULAR' })
  @IsEnum(DELIVERY_METHODS)
  deliveryMethod!: DeliveryMethod;

  @ApiProperty({ example: 'PROMO10', required: false })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  discountCode?: string;
}
