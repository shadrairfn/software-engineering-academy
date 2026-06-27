import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq } from 'drizzle-orm';
import { DB } from '../db/db.module';
import type { Db } from '../db/db.module';
import {
  orderItems,
  orders,
  orderStatusHistory,
  products,
  stores,
  deliveries,
} from '../db/schema';

@Injectable()
export class OrdersService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async listBuyerOrders(buyerId: string) {
    return this.db
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        currentStatus: orders.currentStatus,
        deliveryMethod: orders.deliveryMethod,
        subtotal: orders.subtotal,
        discountAmount: orders.discountAmount,
        ppnAmount: orders.ppnAmount,
        deliveryFee: orders.deliveryFee,
        finalTotal: orders.finalTotal,
        paidAt: orders.paidAt,
        createdAt: orders.createdAt,
        storeId: stores.id,
        storeName: stores.name,
      })
      .from(orders)
      .innerJoin(stores, eq(stores.id, orders.storeId))
      .where(eq(orders.buyerId, buyerId))
      .orderBy(desc(orders.createdAt));
  }

  async getBuyerOrderDetail(buyerId: string, orderId: string) {
    const order = await this.getOrderForBuyerOrThrow(buyerId, orderId);
    return this.composeOrderDetail(order.id, order);
  }

  async listSellerIncomingOrders(sellerId: string) {
    return this.db
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        buyerId: orders.buyerId,
        currentStatus: orders.currentStatus,
        deliveryMethod: orders.deliveryMethod,
        subtotal: orders.subtotal,
        discountAmount: orders.discountAmount,
        ppnAmount: orders.ppnAmount,
        deliveryFee: orders.deliveryFee,
        finalTotal: orders.finalTotal,
        paidAt: orders.paidAt,
        createdAt: orders.createdAt,
        storeId: stores.id,
        storeName: stores.name,
      })
      .from(orders)
      .innerJoin(stores, eq(stores.id, orders.storeId))
      .where(eq(stores.sellerId, sellerId))
      .orderBy(desc(orders.createdAt));
  }

  async getSellerOrderDetail(sellerId: string, orderId: string) {
    const [order] = await this.db
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        buyerId: orders.buyerId,
        storeId: orders.storeId,
        storeName: stores.name,
        currentStatus: orders.currentStatus,
        deliveryMethod: orders.deliveryMethod,
        subtotal: orders.subtotal,
        discountAmount: orders.discountAmount,
        ppnAmount: orders.ppnAmount,
        deliveryFee: orders.deliveryFee,
        finalTotal: orders.finalTotal,
        paidAt: orders.paidAt,
        deliveryDeadlineAt: orders.deliveryDeadlineAt,
        createdAt: orders.createdAt,
      })
      .from(orders)
      .innerJoin(stores, eq(stores.id, orders.storeId))
      .where(and(eq(orders.id, orderId), eq(stores.sellerId, sellerId)))
      .limit(1);

    if (!order) {
      throw new NotFoundException('Order not found for your store.');
    }

    return this.composeOrderDetail(order.id, order);
  }

  async processOrderBySeller(sellerId: string, orderId: string) {
    return this.db.transaction(async (tx) => {
      const [order] = await tx
        .select({
          id: orders.id,
          currentStatus: orders.currentStatus,
          storeId: orders.storeId,
        })
        .from(orders)
        .innerJoin(stores, eq(stores.id, orders.storeId))
        .where(and(eq(orders.id, orderId), eq(stores.sellerId, sellerId)))
        .limit(1);

      if (!order) {
        throw new NotFoundException('Order not found for your store.');
      }

      if (order.currentStatus !== 'SEDANG_DIKEMAS') {
        throw new BadRequestException('Only Sedang Dikemas orders can be processed.');
      }

      const now = new Date();
      const [updatedOrder] = await tx
        .update(orders)
        .set({
          currentStatus: 'MENUNGGU_PENGIRIM',
          updatedAt: now,
        })
        .where(eq(orders.id, order.id))
        .returning();

      await tx.insert(orderStatusHistory).values({
        orderId: order.id,
        status: 'MENUNGGU_PENGIRIM',
        actorUserId: sellerId,
        note: 'Seller processed the order. Waiting for driver.',
      });

      await tx.insert(deliveries).values({ orderId: order.id }).onConflictDoNothing();

      return updatedOrder;
    });
  }

  private async getOrderForBuyerOrThrow(buyerId: string, orderId: string) {
    const [order] = await this.db
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        storeId: orders.storeId,
        storeName: stores.name,
        currentStatus: orders.currentStatus,
        deliveryMethod: orders.deliveryMethod,
        subtotal: orders.subtotal,
        discountAmount: orders.discountAmount,
        ppnAmount: orders.ppnAmount,
        deliveryFee: orders.deliveryFee,
        finalTotal: orders.finalTotal,
        paidAt: orders.paidAt,
        deliveryDeadlineAt: orders.deliveryDeadlineAt,
        createdAt: orders.createdAt,
      })
      .from(orders)
      .innerJoin(stores, eq(stores.id, orders.storeId))
      .where(and(eq(orders.id, orderId), eq(orders.buyerId, buyerId)))
      .limit(1);

    if (!order) {
      throw new NotFoundException('Order not found.');
    }

    return order;
  }

  private async composeOrderDetail<T extends { id: string }>(orderId: string, order: T) {
    const items = await this.db
      .select({
        id: orderItems.id,
        productId: orderItems.productId,
        productName: orderItems.productName,
        currentProductName: products.name,
        unitPrice: orderItems.unitPrice,
        quantity: orderItems.quantity,
        lineTotal: orderItems.lineTotal,
      })
      .from(orderItems)
      .leftJoin(products, eq(products.id, orderItems.productId))
      .where(eq(orderItems.orderId, orderId));

    const statusHistory = await this.db
      .select({
        id: orderStatusHistory.id,
        status: orderStatusHistory.status,
        actorUserId: orderStatusHistory.actorUserId,
        note: orderStatusHistory.note,
        createdAt: orderStatusHistory.createdAt,
      })
      .from(orderStatusHistory)
      .where(eq(orderStatusHistory.orderId, orderId))
      .orderBy(orderStatusHistory.createdAt);

    return {
      order,
      items,
      statusHistory,
    };
  }
}
