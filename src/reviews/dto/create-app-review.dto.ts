import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';

export class CreateAppReviewDto {
  @ApiProperty({ example: 'Guest Reviewer' })
  @IsString()
  @Length(2, 100)
  reviewerName!: string;

  @ApiProperty({ example: 5, minimum: 1, maximum: 5 })
  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @ApiProperty({ example: 'The marketplace flow is easy to understand.' })
  @IsString()
  @Length(1, 2000)
  comment!: string;

  @IsOptional()
  ignored?: never;
}
