import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, desc, eq } from 'drizzle-orm';
import { isUniqueViolation } from '../common/errors/is-unique-violation';
import { sanitizeNullableText, sanitizeText } from '../common/security/sanitize';
import { DB } from '../db/db.module';
import type { Db } from '../db/db.module';
import { products, stores } from '../db/schema';
import { UpsertStoreDto } from './dto/upsert-store.dto';

@Injectable()
export class SellersService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async getMyStore(sellerId: string) {
    const [store] = await this.db
      .select()
      .from(stores)
      .where(eq(stores.sellerId, sellerId))
      .limit(1);

    if (!store) {
      throw new NotFoundException('You do not have a store yet.');
    }

    return store;
  }

  async createOrUpdateMyStore(sellerId: string, dto: UpsertStoreDto) {
    const name = sanitizeText(dto.name);
    const description = sanitizeNullableText(dto.description);

    try {
      const [store] = await this.db
        .insert(stores)
        .values({
          sellerId,
          name,
          description,
        })
        .onConflictDoUpdate({
          target: stores.sellerId,
          set: {
            name,
            description,
            updatedAt: new Date(),
          },
        })
        .returning();

      return store;
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('Store name is already used.');
      }

      throw error;
    }
  }

  async getPublicStoreDetail(storeId: string) {
    const [store] = await this.db
      .select({
        id: stores.id,
        name: stores.name,
        description: stores.description,
        createdAt: stores.createdAt,
        updatedAt: stores.updatedAt,
      })
      .from(stores)
      .where(eq(stores.id, storeId))
      .limit(1);

    if (!store) {
      throw new NotFoundException('Store not found.');
    }

    const storeProducts = await this.db
      .select({
        id: products.id,
        name: products.name,
        description: products.description,
        price: products.price,
        stock: products.stock,
        createdAt: products.createdAt,
      })
      .from(products)
      .where(and(eq(products.storeId, storeId), eq(products.isActive, true)))
      .orderBy(desc(products.createdAt));

    return {
      ...store,
      products: storeProducts,
    };
  }
}
