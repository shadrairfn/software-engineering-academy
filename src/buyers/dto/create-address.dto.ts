import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, Length, MaxLength } from 'class-validator';

export class CreateAddressDto {
  @ApiProperty({ example: 'Bima' })
  @IsString()
  @Length(2, 120)
  recipientName!: string;

  @ApiProperty({ example: '081234567890' })
  @IsString()
  @Length(8, 32)
  phone!: string;

  @ApiProperty({ example: 'Jl. Merdeka No. 1' })
  @IsString()
  @Length(5, 2000)
  addressLine!: string;

  @ApiProperty({ example: 'Jakarta Selatan' })
  @IsString()
  @Length(2, 80)
  city!: string;

  @ApiProperty({ example: 'DKI Jakarta' })
  @IsString()
  @Length(2, 80)
  province!: string;

  @ApiProperty({ example: '12190' })
  @IsString()
  @MaxLength(20)
  postalCode!: string;

  @ApiProperty({ example: true, required: false })
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}
