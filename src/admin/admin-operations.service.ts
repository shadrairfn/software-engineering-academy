import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { and, desc, eq, inArray, isNull, lte, sql } from 'drizzle-orm';
import { DB } from '../db/db.module';
import type { Db } from '../db/db.module';
import {
  deliveries,
  driverLedger,
  orderItems,
  orders,
  orderStatusHistory,
  overdueActions,
  products,
  sellerLedger,
  stores,
  users,
  walletTransactions,
  wallets,
} from '../db/schema';

const ACTIVE_OVERDUE_STATUSES = [
  'SEDANG_DIKEMAS',
  'MENUNGGU_PENGIRIM',
  'SEDANG_DIKIRIM',
] as const;

type OverdueActionType = typeof overdueActions.$inferInsert.actionType;
type OverdueHandlingResult = {
  orderId: string;
  orderNumber: string;
  previousStatus: typeof orders.$inferSelect.currentStatus;
  newStatus: 'DIKEMBALIKAN';
  refundAmount: number;
  walletBalanceAfter: number;
  stockRestored: boolean;
  sellerIncomeReversed: boolean;
  driverEarningReversed: boolean;
};

@Injectable()
export class AdminOperationsService {
  private readonly logger = new Logger(AdminOperationsService.name);

  constructor(@Inject(DB) private readonly db: Db) {}

  async getMonitoringSummary() {
    const [userCount, storeCount, productCount, orderRows, walletRows, deliveryRows] =
      await Promise.all([
        this.db.select({ count: sql<number>`count(*)::int` }).from(users),
        this.db.select({ count: sql<number>`count(*)::int` }).from(stores),
        this.db.select({ count: sql<number>`count(*)::int` }).from(products),
        this.db
          .select({
            status: orders.currentStatus,
            count: sql<number>`count(*)::int`,
            finalTotal: sql<number>`coalesce(sum(${orders.finalTotal}), 0)::bigint`,
          })
          .from(orders)
          .groupBy(orders.currentStatus),
        this.db
          .select({
            walletCount: sql<number>`count(*)::int`,
            totalBalance: sql<number>`coalesce(sum(${wallets.balance}), 0)::bigint`,
          })
          .from(wallets),
        this.db
          .select({
            openJobs: sql<number>`count(*) filter (where ${deliveries.completedAt} is null)::int`,
            assignedJobs: sql<number>`count(*) filter (where ${deliveries.driverId} is not null and ${deliveries.completedAt} is null)::int`,
            completedJobs: sql<number>`count(*) filter (where ${deliveries.completedAt} is not null)::int`,
          })
          .from(deliveries),
      ]);

    return {
      users: userCount[0]?.count ?? 0,
      stores: storeCount[0]?.count ?? 0,
      products: productCount[0]?.count ?? 0,
      wallets: {
        count: walletRows[0]?.walletCount ?? 0,
        totalBalance: walletRows[0]?.totalBalance ?? 0,
      },
      deliveries: deliveryRows[0] ?? {
        openJobs: 0,
        assignedJobs: 0,
        completedJobs: 0,
      },
      ordersByStatus: this.toStatusSummary(orderRows),
    };
  }

  async listRecentOrders() {
    return this.db
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        buyerId: orders.buyerId,
        storeId: stores.id,
        storeName: stores.name,
        sellerId: stores.sellerId,
        currentStatus: orders.currentStatus,
        deliveryMethod: orders.deliveryMethod,
        deliveryDeadlineAt: orders.deliveryDeadlineAt,
        finalTotal: orders.finalTotal,
        paidAt: orders.paidAt,
        refundedAt: orders.refundedAt,
        createdAt: orders.createdAt,
      })
      .from(orders)
      .innerJoin(stores, eq(stores.id, orders.storeId))
      .orderBy(desc(orders.createdAt))
      .limit(50);
  }

  async listOverdueOrders(now = new Date()) {
    return this.db
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        buyerId: orders.buyerId,
        storeId: stores.id,
        storeName: stores.name,
        currentStatus: orders.currentStatus,
        deliveryMethod: orders.deliveryMethod,
        deliveryDeadlineAt: orders.deliveryDeadlineAt,
        finalTotal: orders.finalTotal,
        createdAt: orders.createdAt,
      })
      .from(orders)
      .innerJoin(stores, eq(stores.id, orders.storeId))
      .where(
        and(
          inArray(orders.currentStatus, ACTIVE_OVERDUE_STATUSES),
          lte(orders.deliveryDeadlineAt, now),
          isNull(orders.refundedAt),
        ),
      )
      .orderBy(orders.deliveryDeadlineAt)
      .limit(100);
  }

  @Cron(CronExpression.EVERY_5_MINUTES)
  async handleOverdueOrdersCron() {
    try {
      const result = await this.handleOverdueOrders({ actionType: 'AUTO_REFUND_RETURN' });
      if (result.processedCount > 0) {
        this.logger.log(`Handled ${result.processedCount} overdue order(s).`);
      }
    } catch (error) {
      this.logger.error('Failed to handle overdue orders.', error);
    }
  }

  async handleOverdueOrders(options?: {
    actionType?: OverdueActionType;
    actorUserId?: string | null;
    now?: Date;
  }) {
    const now = options?.now ?? new Date();
    const actionType = options?.actionType ?? 'AUTO_REFUND_RETURN';
    const overdueOrders = await this.listOverdueOrders(now);
    const results: OverdueHandlingResult[] = [];

    for (const order of overdueOrders) {
      const result = await this.returnAndRefundOrder(order.id, {
        actionType,
        actorUserId: options?.actorUserId ?? null,
        now,
      });

      if (result) {
        results.push(result);
      }
    }

    return {
      processedCount: results.length,
      skippedCount: overdueOrders.length - results.length,
      results,
    };
  }

  private async returnAndRefundOrder(
    orderId: string,
    options: { actionType: OverdueActionType; actorUserId: string | null; now: Date },
  ): Promise<OverdueHandlingResult | null> {
    return this.db.transaction(async (tx) => {
      const [returnedOrder] = await tx
        .update(orders)
        .set({
          currentStatus: 'DIKEMBALIKAN',
          refundedAt: options.now,
          updatedAt: options.now,
        })
        .where(
          and(
            eq(orders.id, orderId),
            inArray(orders.currentStatus, ACTIVE_OVERDUE_STATUSES),
            lte(orders.deliveryDeadlineAt, options.now),
            isNull(orders.refundedAt),
          ),
        )
        .returning();

      if (!returnedOrder) {
        return null;
      }

      const items = await tx
        .select({
          productId: orderItems.productId,
          quantity: orderItems.quantity,
        })
        .from(orderItems)
        .where(eq(orderItems.orderId, orderId));

      for (const item of items) {
        await tx
          .update(products)
          .set({
            stock: sql`${products.stock} + ${item.quantity}`,
            updatedAt: options.now,
          })
          .where(eq(products.id, item.productId));
      }

      const [wallet] = await tx
        .select()
        .from(wallets)
        .where(eq(wallets.buyerId, returnedOrder.buyerId))
        .limit(1);

      const buyerWallet =
        wallet ??
        (
          await tx
            .insert(wallets)
            .values({ buyerId: returnedOrder.buyerId })
            .returning()
        )[0];

      const balanceAfter = buyerWallet.balance + returnedOrder.finalTotal;
      const [updatedWallet] = await tx
        .update(wallets)
        .set({
          balance: balanceAfter,
          updatedAt: options.now,
        })
        .where(eq(wallets.id, buyerWallet.id))
        .returning();

      await tx.insert(walletTransactions).values({
        walletId: buyerWallet.id,
        orderId,
        type: 'REFUND',
        amount: returnedOrder.finalTotal,
        balanceAfter,
        note: `Refund for overdue order ${returnedOrder.orderNumber}`,
      });

      await tx.insert(orderStatusHistory).values({
        orderId,
        status: 'DIKEMBALIKAN',
        actorUserId: options.actorUserId,
        note: 'Order automatically returned/refunded because it exceeded the delivery SLA.',
      });

      const sellerReversalCreated = await this.reverseSellerIncomeIfNeeded(tx, returnedOrder, options.now);
      const driverReversalCreated = await this.reverseDriverEarningIfNeeded(tx, orderId, options.now);

      await tx.insert(overdueActions).values({
        orderId,
        actionType: options.actionType,
        refundAmount: returnedOrder.finalTotal,
        stockRestored: true,
        sellerIncomeReversed: sellerReversalCreated,
        metadata: {
          previousStatus: returnedOrder.currentStatus,
          restoredItemCount: items.length,
          driverEarningReversed: driverReversalCreated,
        },
      });

      return {
        orderId,
        orderNumber: returnedOrder.orderNumber,
        previousStatus: returnedOrder.currentStatus,
        newStatus: 'DIKEMBALIKAN' as const,
        refundAmount: returnedOrder.finalTotal,
        walletBalanceAfter: updatedWallet.balance,
        stockRestored: true,
        sellerIncomeReversed: sellerReversalCreated,
        driverEarningReversed: driverReversalCreated,
      };
    });
  }

  private async reverseSellerIncomeIfNeeded(
    tx: Parameters<Parameters<Db['transaction']>[0]>[0],
    order: typeof orders.$inferSelect,
    now: Date,
  ) {
    if (!order.sellerSettledAt) {
      return false;
    }

    const [store] = await tx
      .select({ sellerId: stores.sellerId })
      .from(stores)
      .where(eq(stores.id, order.storeId))
      .limit(1);

    if (!store) {
      return false;
    }

    const sellerIncome = Math.max(order.subtotal - order.discountAmount, 0);
    await tx.insert(sellerLedger).values({
      sellerId: store.sellerId,
      orderId: order.id,
      type: 'REVERSAL',
      amount: sellerIncome,
      note: `Seller income reversal for overdue returned order ${order.orderNumber}`,
      createdAt: now,
    });

    return true;
  }

  private async reverseDriverEarningIfNeeded(
    tx: Parameters<Parameters<Db['transaction']>[0]>[0],
    orderId: string,
    now: Date,
  ) {
    const existingEarnings = await tx
      .select({
        driverId: driverLedger.driverId,
        deliveryId: driverLedger.deliveryId,
        amount: driverLedger.amount,
      })
      .from(driverLedger)
      .where(and(eq(driverLedger.orderId, orderId), eq(driverLedger.type, 'EARNING')));

    if (!existingEarnings.length) {
      return false;
    }

    await tx.insert(driverLedger).values(
      existingEarnings.map((earning) => ({
        driverId: earning.driverId,
        deliveryId: earning.deliveryId,
        orderId,
        type: 'REVERSAL' as const,
        amount: earning.amount,
        note: 'Driver earning reversal for overdue returned order.',
        createdAt: now,
      })),
    );

    return true;
  }

  private toStatusSummary(
    rows: Array<{
      status: typeof orders.$inferSelect.currentStatus;
      count: number;
      finalTotal: number;
    }>,
  ) {
    return rows.reduce(
      (summary, row) => {
        summary[row.status] = {
          count: row.count,
          finalTotal: row.finalTotal,
        };
        return summary;
      },
      {
        SEDANG_DIKEMAS: { count: 0, finalTotal: 0 },
        MENUNGGU_PENGIRIM: { count: 0, finalTotal: 0 },
        SEDANG_DIKIRIM: { count: 0, finalTotal: 0 },
        PESANAN_SELESAI: { count: 0, finalTotal: 0 },
        DIKEMBALIKAN: { count: 0, finalTotal: 0 },
      },
    );
  }
}
