import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { eq, sql } from 'drizzle-orm';
import { isUniqueViolation } from '../common/errors/is-unique-violation';
import { normalizeCode } from '../common/security/sanitize';
import { DB } from '../db/db.module';
import type { Db, DbExecutor } from '../db/db.module';
import { discountRedemptions, promos, vouchers } from '../db/schema';
import { CreatePromoDto } from './dto/create-promo.dto';
import { CreateVoucherDto } from './dto/create-voucher.dto';

type ValidatedDiscount =
  | {
      type: 'VOUCHER';
      code: string;
      amount: number;
      voucherId: string;
      promoId: null;
    }
  | {
      type: 'PROMO';
      code: string;
      amount: number;
      voucherId: null;
      promoId: string;
    }
  | {
      type: null;
      code: null;
      amount: 0;
      voucherId: null;
      promoId: null;
    };

@Injectable()
export class DiscountsService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async createVoucher(dto: CreateVoucherDto) {
    try {
      const [voucher] = await this.db
        .insert(vouchers)
        .values({
          code: normalizeCode(dto.code),
          valueType: dto.valueType,
          value: dto.value,
          maxDiscount: dto.maxDiscount ?? null,
          minSubtotal: dto.minSubtotal ?? 0,
          remainingUsage: dto.remainingUsage,
          expiresAt: new Date(dto.expiresAt),
        })
        .returning();

      return voucher;
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('Voucher code already exists.');
      }
      throw error;
    }
  }

  async createPromo(dto: CreatePromoDto) {
    const startsAt = new Date(dto.startsAt);
    const expiresAt = new Date(dto.expiresAt);

    if (startsAt >= expiresAt) {
      throw new BadRequestException('Promo startsAt must be before expiresAt.');
    }

    try {
      const [promo] = await this.db
        .insert(promos)
        .values({
          code: normalizeCode(dto.code),
          valueType: dto.valueType,
          value: dto.value,
          maxDiscount: dto.maxDiscount ?? null,
          minSubtotal: dto.minSubtotal ?? 0,
          startsAt,
          expiresAt,
        })
        .returning();

      return promo;
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('Promo code already exists.');
      }
      throw error;
    }
  }

  listVouchers() {
    return this.db.select().from(vouchers).orderBy(vouchers.createdAt);
  }

  listPromos() {
    return this.db.select().from(promos).orderBy(promos.createdAt);
  }

  async getVoucher(id: string) {
    const [voucher] = await this.db.select().from(vouchers).where(eq(vouchers.id, id)).limit(1);
    if (!voucher) throw new NotFoundException('Voucher not found.');
    return voucher;
  }

  async getPromo(id: string) {
    const [promo] = await this.db.select().from(promos).where(eq(promos.id, id)).limit(1);
    if (!promo) throw new NotFoundException('Promo not found.');
    return promo;
  }

  async validateDiscountCode(
    code: string | undefined,
    subtotal: number,
    db: DbExecutor = this.db,
  ): Promise<ValidatedDiscount> {
    if (!code?.trim()) {
      return {
        type: null,
        code: null,
        amount: 0,
        voucherId: null,
        promoId: null,
      };
    }

    const normalizedCode = normalizeCode(code);
    const now = new Date();

    const [voucher] = await db
      .select()
      .from(vouchers)
      .where(eq(vouchers.code, normalizedCode))
      .limit(1);

    if (voucher) {
      if (voucher.expiresAt <= now) {
        throw new BadRequestException('Voucher has expired.');
      }
      if (voucher.remainingUsage <= 0) {
        throw new BadRequestException('Voucher usage is exhausted.');
      }
      if (subtotal < voucher.minSubtotal) {
        throw new BadRequestException('Subtotal is below voucher minimum.');
      }

      return {
        type: 'VOUCHER',
        code: normalizedCode,
        amount: this.calculateDiscountAmount(
          subtotal,
          voucher.valueType,
          voucher.value,
          voucher.maxDiscount,
        ),
        voucherId: voucher.id,
        promoId: null,
      };
    }

    const [promo] = await db.select().from(promos).where(eq(promos.code, normalizedCode)).limit(1);

    if (!promo) {
      throw new NotFoundException('Discount code not found.');
    }
    if (promo.startsAt > now || promo.expiresAt <= now) {
      throw new BadRequestException('Promo is not active.');
    }
    if (subtotal < promo.minSubtotal) {
      throw new BadRequestException('Subtotal is below promo minimum.');
    }

    return {
      type: 'PROMO',
      code: normalizedCode,
      amount: this.calculateDiscountAmount(subtotal, promo.valueType, promo.value, promo.maxDiscount),
      voucherId: null,
      promoId: promo.id,
    };
  }

  async recordRedemption(
    orderId: string,
    buyerId: string,
    discount: Exclude<ValidatedDiscount, { type: null }>,
    db: DbExecutor = this.db,
  ) {
    if (discount.type === 'VOUCHER') {
      await db
        .update(vouchers)
        .set({
          remainingUsage: sql`${vouchers.remainingUsage} - 1`,
          updatedAt: new Date(),
        })
        .where(eq(vouchers.id, discount.voucherId));
    }

    await db.insert(discountRedemptions).values({
      orderId,
      buyerId,
      discountType: discount.type,
      voucherId: discount.voucherId,
      promoId: discount.promoId,
      code: discount.code,
      amount: discount.amount,
    });
  }

  private calculateDiscountAmount(
    subtotal: number,
    valueType: 'FIXED' | 'PERCENT',
    value: number,
    maxDiscount: number | null,
  ): number {
    const rawDiscount =
      valueType === 'FIXED' ? value : Math.floor((subtotal * value) / 100);

    return Math.min(rawDiscount, maxDiscount ?? rawDiscount, subtotal);
  }
}
