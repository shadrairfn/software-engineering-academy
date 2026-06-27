import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import { DB } from '../db/db.module';
import type { Db, DbExecutor } from '../db/db.module';
import { cartItems, carts, products, stores } from '../db/schema';
import { AddCartItemDto } from './dto/add-cart-item.dto';
import { UpdateCartItemDto } from './dto/update-cart-item.dto';

@Injectable()
export class CartService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async getCartSummary(buyerId: string, db: DbExecutor = this.db) {
    const cart = await this.getOrCreateCart(buyerId, db);
    const items = await this.getCartItems(cart.id, db);

    const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);

    return {
      cart: {
        id: cart.id,
        buyerId: cart.buyerId,
        storeId: cart.storeId,
        createdAt: cart.createdAt,
        updatedAt: cart.updatedAt,
      },
      singleStoreRule:
        'One cart may only contain products from one store. Clear the cart before adding another store.',
      items,
      subtotal,
      totalQuantity: items.reduce((sum, item) => sum + item.quantity, 0),
    };
  }

  async addItem(buyerId: string, dto: AddCartItemDto) {
    return this.db.transaction(async (tx) => {
      const cart = await this.getOrCreateCart(buyerId, tx);
      const product = await this.getActiveProductOrThrow(dto.productId, tx);

      if (product.stock < dto.quantity) {
        throw new BadRequestException('Insufficient product stock.');
      }

      if (cart.storeId && cart.storeId !== product.storeId) {
        throw new ConflictException(
          'Your cart already contains products from another store. Clear the cart before adding this product.',
        );
      }

      if (!cart.storeId) {
        await tx
          .update(carts)
          .set({
            storeId: product.storeId,
            updatedAt: new Date(),
          })
          .where(eq(carts.id, cart.id));
      }

      await tx
        .insert(cartItems)
        .values({
          cartId: cart.id,
          productId: product.id,
          quantity: dto.quantity,
        })
        .onConflictDoUpdate({
          target: [cartItems.cartId, cartItems.productId],
          set: {
            quantity: sql`${cartItems.quantity} + ${dto.quantity}`,
            updatedAt: new Date(),
          },
        });

      return this.getCartSummary(buyerId, tx);
    });
  }

  async updateItem(buyerId: string, productId: string, dto: UpdateCartItemDto) {
    return this.db.transaction(async (tx) => {
      const cart = await this.getOrCreateCart(buyerId, tx);
      const product = await this.getActiveProductOrThrow(productId, tx);

      if (product.stock < dto.quantity) {
        throw new BadRequestException('Insufficient product stock.');
      }

      const [updated] = await tx
        .update(cartItems)
        .set({
          quantity: dto.quantity,
          updatedAt: new Date(),
        })
        .where(and(eq(cartItems.cartId, cart.id), eq(cartItems.productId, productId)))
        .returning();

      if (!updated) {
        throw new NotFoundException('Cart item not found.');
      }

      return this.getCartSummary(buyerId, tx);
    });
  }

  async removeItem(buyerId: string, productId: string) {
    return this.db.transaction(async (tx) => {
      const cart = await this.getOrCreateCart(buyerId, tx);

      const [removed] = await tx
        .delete(cartItems)
        .where(and(eq(cartItems.cartId, cart.id), eq(cartItems.productId, productId)))
        .returning();

      if (!removed) {
        throw new NotFoundException('Cart item not found.');
      }

      await this.resetCartStoreIfEmpty(cart.id, tx);
      return this.getCartSummary(buyerId, tx);
    });
  }

  async clearCart(buyerId: string) {
    return this.db.transaction(async (tx) => {
      const cart = await this.getOrCreateCart(buyerId, tx);

      await tx.delete(cartItems).where(eq(cartItems.cartId, cart.id));
      await tx
        .update(carts)
        .set({
          storeId: null,
          updatedAt: new Date(),
        })
        .where(eq(carts.id, cart.id));

      return this.getCartSummary(buyerId, tx);
    });
  }

  async getCartForCheckout(buyerId: string, db: DbExecutor = this.db) {
    const cart = await this.getOrCreateCart(buyerId, db);
    const items = await this.getCartItems(cart.id, db);
    return { cart, items };
  }

  private async getOrCreateCart(buyerId: string, db: DbExecutor = this.db) {
    const [cart] = await db.select().from(carts).where(eq(carts.buyerId, buyerId)).limit(1);

    if (cart) {
      return cart;
    }

    const [created] = await db.insert(carts).values({ buyerId }).returning();
    return created;
  }

  private async getActiveProductOrThrow(productId: string, db: DbExecutor = this.db) {
    const [product] = await db
      .select()
      .from(products)
      .where(and(eq(products.id, productId), eq(products.isActive, true)))
      .limit(1);

    if (!product) {
      throw new NotFoundException('Product not found.');
    }

    return product;
  }

  private async getCartItems(cartId: string, db: DbExecutor = this.db) {
    const rows = await db
      .select({
        productId: products.id,
        productName: products.name,
        description: products.description,
        unitPrice: products.price,
        stock: products.stock,
        storeId: stores.id,
        storeName: stores.name,
        quantity: cartItems.quantity,
        createdAt: cartItems.createdAt,
        updatedAt: cartItems.updatedAt,
      })
      .from(cartItems)
      .innerJoin(products, eq(products.id, cartItems.productId))
      .innerJoin(stores, eq(stores.id, products.storeId))
      .where(eq(cartItems.cartId, cartId));

    return rows.map((row) => ({
      ...row,
      lineTotal: row.unitPrice * row.quantity,
    }));
  }

  private async resetCartStoreIfEmpty(cartId: string, db: DbExecutor = this.db) {
    const remainingItems = await db
      .select({ productId: cartItems.productId })
      .from(cartItems)
      .where(eq(cartItems.cartId, cartId))
      .limit(1);

    if (!remainingItems.length) {
      await db
        .update(carts)
        .set({
          storeId: null,
          updatedAt: new Date(),
        })
        .where(eq(carts.id, cartId));
    }
  }
}
