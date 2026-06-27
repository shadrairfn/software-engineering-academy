import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq } from 'drizzle-orm';
import { DB } from '../db/db.module';
import type { Db } from '../db/db.module';
import { products, stores } from '../db/schema';

const PLACEHOLDER_PRODUCTS = [
  {
    id: 'placeholder-keyboard',
    name: 'Keyboard Mechanical SEAPEDIA',
    description: 'Placeholder catalog item for Level 1 public browsing.',
    price: 350000,
    stock: 20,
    store: {
      id: 'placeholder-store',
      name: 'SEAPEDIA Demo Store',
      description: 'Demo store until Seller product CRUD is implemented in Phase 2.',
    },
  },
  {
    id: 'placeholder-headset',
    name: 'Headset Wireless SEAPEDIA',
    description: 'Another placeholder item visible to guests.',
    price: 275000,
    stock: 15,
    store: {
      id: 'placeholder-store',
      name: 'SEAPEDIA Demo Store',
      description: 'Demo store until Seller product CRUD is implemented in Phase 2.',
    },
  },
];

@Injectable()
export class CatalogService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async listProducts() {
    const rows = await this.db
      .select({
        id: products.id,
        name: products.name,
        description: products.description,
        price: products.price,
        stock: products.stock,
        storeId: stores.id,
        storeName: stores.name,
        storeDescription: stores.description,
        createdAt: products.createdAt,
      })
      .from(products)
      .innerJoin(stores, eq(stores.id, products.storeId))
      .where(eq(products.isActive, true))
      .orderBy(desc(products.createdAt));

    if (!rows.length) {
      return {
        source: 'placeholder',
        items: PLACEHOLDER_PRODUCTS,
      };
    }

    return {
      source: 'database',
      items: rows.map((row) => ({
        id: row.id,
        name: row.name,
        description: row.description,
        price: row.price,
        stock: row.stock,
        store: {
          id: row.storeId,
          name: row.storeName,
          description: row.storeDescription,
        },
        createdAt: row.createdAt,
      })),
    };
  }

  async getProductDetail(id: string) {
    const placeholder = PLACEHOLDER_PRODUCTS.find((product) => product.id === id);
    if (placeholder) {
      return {
        source: 'placeholder',
        product: placeholder,
      };
    }

    const [row] = await this.db
      .select({
        id: products.id,
        name: products.name,
        description: products.description,
        price: products.price,
        stock: products.stock,
        storeId: stores.id,
        storeName: stores.name,
        storeDescription: stores.description,
        createdAt: products.createdAt,
      })
      .from(products)
      .innerJoin(stores, eq(stores.id, products.storeId))
      .where(and(eq(products.id, id), eq(products.isActive, true)))
      .limit(1);

    if (!row) {
      throw new NotFoundException('Product not found.');
    }

    return {
      source: 'database',
      product: {
        id: row.id,
        name: row.name,
        description: row.description,
        price: row.price,
        stock: row.stock,
        store: {
          id: row.storeId,
          name: row.storeName,
          description: row.storeDescription,
        },
        createdAt: row.createdAt,
      },
    };
  }
}
