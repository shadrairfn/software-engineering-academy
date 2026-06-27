import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { desc } from 'drizzle-orm';
import sanitizeHtml from 'sanitize-html';
import { CreateAppReviewDto } from './dto/create-app-review.dto';
import { DB } from '../db/db.module';
import type { Db } from '../db/db.module';
import { appReviews } from '../db/schema';

@Injectable()
export class ReviewsService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async listPublicReviews() {
    return this.db
      .select({
        id: appReviews.id,
        reviewerName: appReviews.reviewerName,
        rating: appReviews.rating,
        comment: appReviews.comment,
        createdAt: appReviews.createdAt,
      })
      .from(appReviews)
      .orderBy(desc(appReviews.createdAt));
  }

  async createPublicReview(dto: CreateAppReviewDto, userId?: string) {
    const comment = sanitizeHtml(dto.comment, {
      allowedTags: [],
      allowedAttributes: {},
    }).trim();

    const reviewerName = sanitizeHtml(dto.reviewerName, {
      allowedTags: [],
      allowedAttributes: {},
    }).trim();

    if (!comment || !reviewerName) {
      throw new BadRequestException('Reviewer name and comment are required.');
    }

    const [review] = await this.db
      .insert(appReviews)
      .values({
        reviewerName,
        rating: dto.rating,
        comment,
        createdByUserId: userId,
      })
      .returning({
        id: appReviews.id,
        reviewerName: appReviews.reviewerName,
        rating: appReviews.rating,
        comment: appReviews.comment,
        createdAt: appReviews.createdAt,
      });

    return review;
  }
}
