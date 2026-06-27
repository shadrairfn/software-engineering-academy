import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq } from 'drizzle-orm';
import { sanitizeText } from '../common/security/sanitize';
import { DB } from '../db/db.module';
import type { Db } from '../db/db.module';
import { products, stores } from '../db/schema';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';

@Injectable()
export class ProductsService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async listMyProducts(sellerId: string) {
    const store = await this.getSellerStoreOrThrow(sellerId);

    return this.db
      .select({
        id: products.id,
        name: products.name,
        description: products.description,
        price: products.price,
        stock: products.stock,
        isActive: products.isActive,
        createdAt: products.createdAt,
        updatedAt: products.updatedAt,
      })
      .from(products)
      .where(eq(products.storeId, store.id))
      .orderBy(desc(products.createdAt));
  }

  async createProduct(sellerId: string, dto: CreateProductDto) {
    const store = await this.getSellerStoreOrThrow(sellerId);

    const [product] = await this.db
      .insert(products)
      .values({
        storeId: store.id,
        name: sanitizeText(dto.name),
        description: sanitizeText(dto.description),
        price: dto.price,
        stock: dto.stock,
      })
      .returning();

    return product;
  }

  async updateProduct(sellerId: string, productId: string, dto: UpdateProductDto) {
    const store = await this.getSellerStoreOrThrow(sellerId);
    const changes = this.normalizeProductUpdate(dto);

    if (!Object.keys(changes).length) {
      throw new BadRequestException('At least one product field must be provided.');
    }

    const [product] = await this.db
      .update(products)
      .set({
        ...changes,
        updatedAt: new Date(),
      })
      .where(and(eq(products.id, productId), eq(products.storeId, store.id)))
      .returning();

    if (!product) {
      throw new NotFoundException('Product not found in your store.');
    }

    return product;
  }

  async deleteProduct(sellerId: string, productId: string) {
    const store = await this.getSellerStoreOrThrow(sellerId);

    const [product] = await this.db
      .update(products)
      .set({
        isActive: false,
        updatedAt: new Date(),
      })
      .where(and(eq(products.id, productId), eq(products.storeId, store.id)))
      .returning();

    if (!product) {
      throw new NotFoundException('Product not found in your store.');
    }

    return {
      success: true,
      product,
    };
  }

  private async getSellerStoreOrThrow(sellerId: string) {
    const [store] = await this.db
      .select()
      .from(stores)
      .where(eq(stores.sellerId, sellerId))
      .limit(1);

    if (!store) {
      throw new BadRequestException('Create your Seller store before managing products.');
    }

    return store;
  }

  private normalizeProductUpdate(dto: UpdateProductDto) {
    const changes: Partial<{
      name: string;
      description: string;
      price: number;
      stock: number;
    }> = {};

    if (dto.name !== undefined) {
      changes.name = sanitizeText(dto.name);
    }

    if (dto.description !== undefined) {
      changes.description = sanitizeText(dto.description);
    }

    if (dto.price !== undefined) {
      changes.price = dto.price;
    }

    if (dto.stock !== undefined) {
      changes.stock = dto.stock;
    }

    return changes;
  }
}
