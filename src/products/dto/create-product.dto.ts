import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsString, Length, MaxLength, Min } from 'class-validator';

export class CreateProductDto {
  @ApiProperty({ example: 'Keyboard Mechanical' })
  @IsString()
  @Length(2, 160)
  name!: string;

  @ApiProperty({ example: 'Compact mechanical keyboard with hot-swappable switches.' })
  @IsString()
  @Length(1, 4000)
  description!: string;

  @ApiProperty({ example: 350000, minimum: 1 })
  @IsInt()
  @Min(1)
  price!: number;

  @ApiProperty({ example: 20, minimum: 0 })
  @IsInt()
  @Min(0)
  stock!: number;
}
