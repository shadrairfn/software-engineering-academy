import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Length, MaxLength } from 'class-validator';

export class UpsertStoreDto {
  @ApiProperty({ example: 'Ayu Gadget Store' })
  @IsString()
  @Length(3, 120)
  name!: string;

  @ApiPropertyOptional({ example: 'Curated gadgets and accessories for daily work.' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;
}
