import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CreateAppReviewDto } from './dto/create-app-review.dto';
import { ReviewsService } from './reviews.service';

@ApiTags('Public Reviews')
@Controller('public/reviews')
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Get()
  @ApiOperation({ summary: 'List public SEAPEDIA application reviews' })
  listPublicReviews() {
    return this.reviewsService.listPublicReviews();
  }

  @Post()
  @ApiOperation({ summary: 'Submit a public application review without checkout history' })
  createPublicReview(@Body() dto: CreateAppReviewDto) {
    return this.reviewsService.createPublicReview(dto);
  }
}
