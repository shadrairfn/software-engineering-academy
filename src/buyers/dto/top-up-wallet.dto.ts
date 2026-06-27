import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Min } from 'class-validator';

export class TopUpWalletDto {
  @ApiProperty({ example: 500000, minimum: 1 })
  @IsInt()
  @Min(1)
  amount!: number;
}
