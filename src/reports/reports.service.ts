import { Inject, Injectable } from '@nestjs/common';
import { desc, eq } from 'drizzle-orm';
import { DB } from '../db/db.module';
import type { Db } from '../db/db.module';
import { orders, sellerLedger, stores } from '../db/schema';

type OrderStatus = typeof orders.$inferSelect.currentStatus;

@Injectable()
export class ReportsService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async getBuyerSpendingReport(buyerId: string) {
    const buyerOrders = await this.db
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        currentStatus: orders.currentStatus,
        subtotal: orders.subtotal,
        discountAmount: orders.discountAmount,
        ppnAmount: orders.ppnAmount,
        deliveryFee: orders.deliveryFee,
        finalTotal: orders.finalTotal,
        paidAt: orders.paidAt,
        createdAt: orders.createdAt,
      })
      .from(orders)
      .where(eq(orders.buyerId, buyerId))
      .orderBy(desc(orders.createdAt));

    const paidOrders = buyerOrders.filter((order) => order.currentStatus !== 'DIKEMBALIKAN');
    const returnedOrders = buyerOrders.filter((order) => order.currentStatus === 'DIKEMBALIKAN');

    return {
      buyerId,
      summary: {
        totalOrders: buyerOrders.length,
        paidOrderCount: paidOrders.length,
        returnedOrderCount: returnedOrders.length,
        grossSubtotal: this.sumBy(paidOrders, 'subtotal'),
        totalDiscount: this.sumBy(paidOrders, 'discountAmount'),
        totalPpn: this.sumBy(paidOrders, 'ppnAmount'),
        totalDeliveryFee: this.sumBy(paidOrders, 'deliveryFee'),
        totalSpent: this.sumBy(paidOrders, 'finalTotal'),
        refundedOrderValue: this.sumBy(returnedOrders, 'finalTotal'),
      },
      byStatus: this.countByStatus(buyerOrders),
      recentOrders: buyerOrders.slice(0, 10),
    };
  }

  async getSellerIncomeReport(sellerId: string) {
    const sellerOrders = await this.db
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        currentStatus: orders.currentStatus,
        subtotal: orders.subtotal,
        discountAmount: orders.discountAmount,
        ppnAmount: orders.ppnAmount,
        deliveryFee: orders.deliveryFee,
        finalTotal: orders.finalTotal,
        sellerSettledAt: orders.sellerSettledAt,
        createdAt: orders.createdAt,
        storeId: stores.id,
        storeName: stores.name,
      })
      .from(orders)
      .innerJoin(stores, eq(stores.id, orders.storeId))
      .where(eq(stores.sellerId, sellerId))
      .orderBy(desc(orders.createdAt));

    const ledgerEntries = await this.db
      .select({
        id: sellerLedger.id,
        orderId: sellerLedger.orderId,
        type: sellerLedger.type,
        amount: sellerLedger.amount,
        note: sellerLedger.note,
        createdAt: sellerLedger.createdAt,
      })
      .from(sellerLedger)
      .where(eq(sellerLedger.sellerId, sellerId))
      .orderBy(desc(sellerLedger.createdAt));

    const nonReturnedOrders = sellerOrders.filter((order) => order.currentStatus !== 'DIKEMBALIKAN');
    const returnedOrders = sellerOrders.filter((order) => order.currentStatus === 'DIKEMBALIKAN');
    const incomeEntries = ledgerEntries.filter((entry) => entry.type === 'INCOME');
    const reversalEntries = ledgerEntries.filter((entry) => entry.type === 'REVERSAL');

    return {
      sellerId,
      summary: {
        totalOrders: sellerOrders.length,
        activeOrCompletedOrderCount: nonReturnedOrders.length,
        returnedOrderCount: returnedOrders.length,
        grossProductSales: this.sumBy(nonReturnedOrders, 'subtotal'),
        totalDiscountShared: this.sumBy(nonReturnedOrders, 'discountAmount'),
        netProductSales: this.sumBy(nonReturnedOrders, 'subtotal') - this.sumBy(nonReturnedOrders, 'discountAmount'),
        recognizedIncome: this.sumBy(incomeEntries, 'amount') - this.sumBy(reversalEntries, 'amount'),
        pendingSettlementValue: this.sumBy(
          nonReturnedOrders.filter((order) => !order.sellerSettledAt),
          'subtotal',
        ),
      },
      byStatus: this.countByStatus(sellerOrders),
      recentOrders: sellerOrders.slice(0, 10),
      recentLedgerEntries: ledgerEntries.slice(0, 10),
    };
  }

  private sumBy<T extends Record<K, number>, K extends keyof T>(items: T[], key: K): number {
    return items.reduce((sum, item) => sum + item[key], 0);
  }

  private countByStatus(items: Array<{ currentStatus: OrderStatus }>) {
    return items.reduce(
      (counts, item) => {
        counts[item.currentStatus] += 1;
        return counts;
      },
      {
        SEDANG_DIKEMAS: 0,
        MENUNGGU_PENGIRIM: 0,
        SEDANG_DIKIRIM: 0,
        PESANAN_SELESAI: 0,
        DIKEMBALIKAN: 0,
      } satisfies Record<OrderStatus, number>,
    );
  }
}
