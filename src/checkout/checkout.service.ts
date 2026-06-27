import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq, gte, inArray, sql } from 'drizzle-orm';
import { CartService } from '../cart/cart.service';
import { DELIVERY_RULES } from '../common/delivery/delivery-rules';
import { calculatePpn } from '../common/money/money';
import { DB } from '../db/db.module';
import type { Db, DbExecutor } from '../db/db.module';
import {
  buyerAddresses,
  cartItems,
  carts,
  orderItems,
  orders,
  orderStatusHistory,
  products,
  walletTransactions,
  wallets,
} from '../db/schema';
import { DiscountsService } from '../discounts/discounts.service';
import { CheckoutDto } from './dto/checkout.dto';

@Injectable()
export class CheckoutService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly cartService: CartService,
    private readonly discountsService: DiscountsService,
  ) {}

  async previewCheckout(buyerId: string, dto: CheckoutDto) {
    await this.getAddressForBuyerOrThrow(buyerId, dto.addressId);
    const { items } = await this.cartService.getCartForCheckout(buyerId);
    const discount = await this.discountsService.validateDiscountCode(
      dto.discountCode,
      this.calculateSubtotal(items),
    );
    const summary = this.calculateCheckoutSummary(items, dto.deliveryMethod, discount.amount);

    return {
      ...summary,
      discountType: discount.type,
      discountCode: discount.code,
      deliveryMethod: dto.deliveryMethod,
      deliveryRule: DELIVERY_RULES[dto.deliveryMethod],
      items,
    };
  }

  async checkout(buyerId: string, dto: CheckoutDto) {
    return this.db.transaction(async (tx) => {
      await this.getAddressForBuyerOrThrow(buyerId, dto.addressId, tx);

      const { cart, items } = await this.cartService.getCartForCheckout(buyerId, tx);
      if (!items.length) {
        throw new BadRequestException('Cart is empty.');
      }

      const storeIds = new Set(items.map((item) => item.storeId));
      if (storeIds.size !== 1 || !cart.storeId) {
        throw new BadRequestException('Checkout requires products from one store only.');
      }

      const subtotal = this.calculateSubtotal(items);
      const discount = await this.discountsService.validateDiscountCode(dto.discountCode, subtotal, tx);
      const summary = this.calculateCheckoutSummary(items, dto.deliveryMethod, discount.amount);
      const [wallet] = await tx.select().from(wallets).where(eq(wallets.buyerId, buyerId)).limit(1);

      if (!wallet) {
        throw new BadRequestException('Buyer wallet was not found.');
      }

      const balanceAfter = wallet.balance - summary.finalTotal;
      if (balanceAfter < 0) {
        throw new BadRequestException('Insufficient wallet balance.');
      }

      const productIds = items.map((item) => item.productId);
      const currentProducts = await tx
        .select({
          id: products.id,
          stock: products.stock,
          isActive: products.isActive,
        })
        .from(products)
        .where(inArray(products.id, productIds));

      const stockByProductId = new Map(currentProducts.map((product) => [product.id, product]));
      for (const item of items) {
        const product = stockByProductId.get(item.productId);
        if (!product?.isActive || product.stock < item.quantity) {
          throw new BadRequestException(`Insufficient stock for ${item.productName}.`);
        }
      }

      const now = new Date();
      const deliveryDeadlineAt = new Date(
        now.getTime() + DELIVERY_RULES[dto.deliveryMethod].slaMinutes * 60_000,
      );

      const [order] = await tx
        .insert(orders)
        .values({
          orderNumber: this.createOrderNumber(),
          buyerId,
          storeId: cart.storeId,
          addressId: dto.addressId,
          deliveryMethod: dto.deliveryMethod,
          currentStatus: 'SEDANG_DIKEMAS',
          subtotal: summary.subtotal,
          discountAmount: summary.discountAmount,
          ppnAmount: summary.ppnAmount,
          deliveryFee: summary.deliveryFee,
          finalTotal: summary.finalTotal,
          discountType: discount.type,
          discountCode: discount.code,
          paidAt: now,
          deliveryDeadlineAt,
        })
        .returning();

      await tx.insert(orderItems).values(
        items.map((item) => ({
          orderId: order.id,
          productId: item.productId,
          productName: item.productName,
          unitPrice: item.unitPrice,
          quantity: item.quantity,
          lineTotal: item.lineTotal,
        })),
      );

      for (const item of items) {
        const [updatedProduct] = await tx
          .update(products)
          .set({
            stock: sql`${products.stock} - ${item.quantity}`,
            updatedAt: now,
          })
          .where(and(eq(products.id, item.productId), gte(products.stock, item.quantity)))
          .returning({ id: products.id });

        if (!updatedProduct) {
          throw new BadRequestException(`Insufficient stock for ${item.productName}.`);
        }
      }

      const [updatedWallet] = await tx
        .update(wallets)
        .set({
          balance: balanceAfter,
          updatedAt: now,
        })
        .where(and(eq(wallets.id, wallet.id), gte(wallets.balance, summary.finalTotal)))
        .returning();

      if (!updatedWallet) {
        throw new BadRequestException('Insufficient wallet balance.');
      }

      await tx.insert(walletTransactions).values({
        walletId: wallet.id,
        orderId: order.id,
        type: 'PAYMENT',
        amount: summary.finalTotal,
        balanceAfter,
        note: `Payment for order ${order.orderNumber}`,
      });

      await tx.insert(orderStatusHistory).values({
        orderId: order.id,
        status: 'SEDANG_DIKEMAS',
        actorUserId: buyerId,
        note: 'Order created after successful checkout.',
      });

      if (discount.type) {
        await this.discountsService.recordRedemption(order.id, buyerId, discount, tx);
      }

      await tx.delete(cartItems).where(eq(cartItems.cartId, cart.id));
      await tx
        .update(carts)
        .set({
          storeId: null,
          updatedAt: now,
        })
        .where(eq(carts.id, cart.id));

      return {
        order,
        financials: summary,
        wallet: {
          id: updatedWallet.id,
          balance: updatedWallet.balance,
        },
      };
    });
  }

  private async getAddressForBuyerOrThrow(
    buyerId: string,
    addressId: string,
    db: DbExecutor = this.db,
  ) {
    const [address] = await db
      .select()
      .from(buyerAddresses)
      .where(and(eq(buyerAddresses.id, addressId), eq(buyerAddresses.buyerId, buyerId)))
      .limit(1);

    if (!address) {
      throw new NotFoundException('Delivery address not found.');
    }

    return address;
  }

  private calculateCheckoutSummary(
    items: Array<{ lineTotal: number }>,
    deliveryMethod: keyof typeof DELIVERY_RULES,
    discountAmount: number,
  ) {
    if (!items.length) {
      throw new BadRequestException('Cart is empty.');
    }

    const subtotal = this.calculateSubtotal(items);
    const taxableBase = Math.max(subtotal - discountAmount, 0);
    const ppnAmount = calculatePpn(taxableBase);
    const deliveryFee = DELIVERY_RULES[deliveryMethod].fee;
    const finalTotal = taxableBase + ppnAmount + deliveryFee;

    return {
      subtotal,
      discountAmount,
      taxableBase,
      ppnRate: 0.12,
      ppnAmount,
      deliveryFee,
      finalTotal,
      discountRule: 'One optional Voucher or Promo code may be used per checkout. Discount is applied before PPN 12%.',
    };
  }

  private calculateSubtotal(items: Array<{ lineTotal: number }>) {
    return items.reduce((sum, item) => sum + item.lineTotal, 0);
  }

  private createOrderNumber(): string {
    const random = Math.random().toString(36).slice(2, 8).toUpperCase();
    return `SEA-${Date.now()}-${random}`;
  }
}
