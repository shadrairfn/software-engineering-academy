import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { DB } from '../db/db.module';
import type { Db } from '../db/db.module';
import {
  buyerAddresses,
  deliveries,
  driverLedger,
  orders,
  orderStatusHistory,
  sellerLedger,
  stores,
} from '../db/schema';

@Injectable()
export class DriversService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async listAvailableJobs() {
    return this.db
      .select({
        deliveryId: deliveries.id,
        orderId: orders.id,
        orderNumber: orders.orderNumber,
        deliveryMethod: orders.deliveryMethod,
        deliveryFee: orders.deliveryFee,
        deliveryDeadlineAt: orders.deliveryDeadlineAt,
        storeId: stores.id,
        storeName: stores.name,
        city: buyerAddresses.city,
        province: buyerAddresses.province,
        postalCode: buyerAddresses.postalCode,
        createdAt: deliveries.createdAt,
      })
      .from(deliveries)
      .innerJoin(orders, eq(orders.id, deliveries.orderId))
      .innerJoin(stores, eq(stores.id, orders.storeId))
      .innerJoin(buyerAddresses, eq(buyerAddresses.id, orders.addressId))
      .where(and(eq(orders.currentStatus, 'MENUNGGU_PENGIRIM'), isNull(deliveries.driverId)))
      .orderBy(orders.deliveryDeadlineAt, desc(deliveries.createdAt));
  }

  async listDriverJobs(driverId: string) {
    return this.db
      .select({
        deliveryId: deliveries.id,
        orderId: orders.id,
        orderNumber: orders.orderNumber,
        currentStatus: orders.currentStatus,
        deliveryMethod: orders.deliveryMethod,
        deliveryFee: orders.deliveryFee,
        deliveryDeadlineAt: orders.deliveryDeadlineAt,
        takenAt: deliveries.takenAt,
        completedAt: deliveries.completedAt,
        storeName: stores.name,
        recipientName: buyerAddresses.recipientName,
        phone: buyerAddresses.phone,
        addressLine: buyerAddresses.addressLine,
        city: buyerAddresses.city,
        province: buyerAddresses.province,
        postalCode: buyerAddresses.postalCode,
      })
      .from(deliveries)
      .innerJoin(orders, eq(orders.id, deliveries.orderId))
      .innerJoin(stores, eq(stores.id, orders.storeId))
      .innerJoin(buyerAddresses, eq(buyerAddresses.id, orders.addressId))
      .where(eq(deliveries.driverId, driverId))
      .orderBy(desc(deliveries.takenAt), desc(deliveries.createdAt));
  }

  async takeDeliveryJob(driverId: string, deliveryId: string) {
    return this.db.transaction(async (tx) => {
      const [job] = await tx
        .select({
          deliveryId: deliveries.id,
          orderId: deliveries.orderId,
          driverId: deliveries.driverId,
          currentStatus: orders.currentStatus,
        })
        .from(deliveries)
        .innerJoin(orders, eq(orders.id, deliveries.orderId))
        .where(eq(deliveries.id, deliveryId))
        .limit(1);

      if (!job) {
        throw new NotFoundException('Delivery job not found.');
      }

      if (job.currentStatus !== 'MENUNGGU_PENGIRIM') {
        throw new BadRequestException('Only Menunggu Pengirim orders can be taken by a driver.');
      }

      if (job.driverId) {
        throw new ConflictException('Delivery job has already been taken.');
      }

      const now = new Date();
      const [claimedDelivery] = await tx
        .update(deliveries)
        .set({
          driverId,
          takenAt: now,
          updatedAt: now,
        })
        .where(and(eq(deliveries.id, deliveryId), isNull(deliveries.driverId)))
        .returning();

      if (!claimedDelivery) {
        throw new ConflictException('Delivery job has already been taken.');
      }

      const [updatedOrder] = await tx
        .update(orders)
        .set({
          currentStatus: 'SEDANG_DIKIRIM',
          updatedAt: now,
        })
        .where(and(eq(orders.id, job.orderId), eq(orders.currentStatus, 'MENUNGGU_PENGIRIM')))
        .returning();

      if (!updatedOrder) {
        throw new ConflictException('Order is no longer waiting for a driver.');
      }

      await tx.insert(orderStatusHistory).values({
        orderId: job.orderId,
        status: 'SEDANG_DIKIRIM',
        actorUserId: driverId,
        note: 'Driver took the delivery job.',
      });

      return {
        delivery: claimedDelivery,
        order: updatedOrder,
      };
    });
  }

  async completeDeliveryJob(driverId: string, deliveryId: string) {
    return this.db.transaction(async (tx) => {
      const [job] = await tx
        .select({
          deliveryId: deliveries.id,
          orderId: deliveries.orderId,
          assignedDriverId: deliveries.driverId,
          completedAt: deliveries.completedAt,
          currentStatus: orders.currentStatus,
          deliveryFee: orders.deliveryFee,
          subtotal: orders.subtotal,
          discountAmount: orders.discountAmount,
          sellerSettledAt: orders.sellerSettledAt,
          sellerId: stores.sellerId,
        })
        .from(deliveries)
        .innerJoin(orders, eq(orders.id, deliveries.orderId))
        .innerJoin(stores, eq(stores.id, orders.storeId))
        .where(eq(deliveries.id, deliveryId))
        .limit(1);

      if (!job) {
        throw new NotFoundException('Delivery job not found.');
      }

      if (job.assignedDriverId !== driverId) {
        throw new ForbiddenException('Only the assigned driver can complete this delivery.');
      }

      if (job.completedAt) {
        throw new ConflictException('Delivery job has already been completed.');
      }

      if (job.currentStatus !== 'SEDANG_DIKIRIM') {
        throw new BadRequestException('Only Sedang Dikirim orders can be completed.');
      }

      const now = new Date();
      const [completedDelivery] = await tx
        .update(deliveries)
        .set({
          completedAt: now,
          updatedAt: now,
        })
        .where(and(eq(deliveries.id, deliveryId), eq(deliveries.driverId, driverId), isNull(deliveries.completedAt)))
        .returning();

      if (!completedDelivery) {
        throw new ConflictException('Delivery job has already been completed.');
      }

      const [completedOrder] = await tx
        .update(orders)
        .set({
          currentStatus: 'PESANAN_SELESAI',
          sellerSettledAt: now,
          updatedAt: now,
        })
        .where(and(eq(orders.id, job.orderId), eq(orders.currentStatus, 'SEDANG_DIKIRIM')))
        .returning();

      if (!completedOrder) {
        throw new ConflictException('Order is no longer being delivered.');
      }

      await tx.insert(orderStatusHistory).values({
        orderId: job.orderId,
        status: 'PESANAN_SELESAI',
        actorUserId: driverId,
        note: 'Driver completed the delivery.',
      });

      const sellerIncome = Math.max(job.subtotal - job.discountAmount, 0);
      await tx.insert(sellerLedger).values({
        sellerId: job.sellerId,
        orderId: job.orderId,
        type: 'INCOME',
        amount: sellerIncome,
        note: 'Seller income recognized after delivery completion.',
      });

      await tx.insert(driverLedger).values({
        driverId,
        deliveryId,
        orderId: job.orderId,
        type: 'EARNING',
        amount: job.deliveryFee,
        note: 'Driver earning recognized after delivery completion.',
      });

      return {
        delivery: completedDelivery,
        order: completedOrder,
        settlement: {
          sellerIncome,
          driverEarning: job.deliveryFee,
        },
      };
    });
  }
}
