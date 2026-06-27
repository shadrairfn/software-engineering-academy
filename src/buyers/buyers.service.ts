import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq } from 'drizzle-orm';
import { sanitizeText } from '../common/security/sanitize';
import { DB } from '../db/db.module';
import type { Db, DbExecutor } from '../db/db.module';
import { buyerAddresses, carts, walletTransactions, wallets } from '../db/schema';
import { CreateAddressDto } from './dto/create-address.dto';
import { TopUpWalletDto } from './dto/top-up-wallet.dto';

@Injectable()
export class BuyersService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async getWallet(buyerId: string) {
    const wallet = await this.getOrCreateWallet(buyerId);

    const transactions = await this.db
      .select({
        id: walletTransactions.id,
        orderId: walletTransactions.orderId,
        type: walletTransactions.type,
        amount: walletTransactions.amount,
        balanceAfter: walletTransactions.balanceAfter,
        note: walletTransactions.note,
        createdAt: walletTransactions.createdAt,
      })
      .from(walletTransactions)
      .where(eq(walletTransactions.walletId, wallet.id))
      .orderBy(desc(walletTransactions.createdAt));

    return {
      wallet,
      transactions,
    };
  }

  async topUpWallet(buyerId: string, dto: TopUpWalletDto) {
    return this.db.transaction(async (tx) => {
      const [existingWallet] = await tx.select().from(wallets).where(eq(wallets.buyerId, buyerId));
      const wallet =
        existingWallet ??
        (
          await tx
            .insert(wallets)
            .values({ buyerId })
            .returning()
        )[0];

      const balanceAfter = wallet.balance + dto.amount;

      const [updatedWallet] = await tx
        .update(wallets)
        .set({
          balance: balanceAfter,
          updatedAt: new Date(),
        })
        .where(eq(wallets.id, wallet.id))
        .returning();

      const [transaction] = await tx
        .insert(walletTransactions)
        .values({
          walletId: wallet.id,
          type: 'TOP_UP',
          amount: dto.amount,
          balanceAfter,
          note: 'Dummy buyer wallet top-up',
        })
        .returning();

      return {
        wallet: updatedWallet,
        transaction,
      };
    });
  }

  async listAddresses(buyerId: string) {
    return this.db
      .select()
      .from(buyerAddresses)
      .where(eq(buyerAddresses.buyerId, buyerId))
      .orderBy(desc(buyerAddresses.isDefault), desc(buyerAddresses.createdAt));
  }

  async createAddress(buyerId: string, dto: CreateAddressDto) {
    return this.db.transaction(async (tx) => {
      if (dto.isDefault) {
        await tx
          .update(buyerAddresses)
          .set({ isDefault: false, updatedAt: new Date() })
          .where(eq(buyerAddresses.buyerId, buyerId));
      }

      const [address] = await tx
        .insert(buyerAddresses)
        .values({
          buyerId,
          recipientName: sanitizeText(dto.recipientName),
          phone: sanitizeText(dto.phone),
          addressLine: sanitizeText(dto.addressLine),
          city: sanitizeText(dto.city),
          province: sanitizeText(dto.province),
          postalCode: sanitizeText(dto.postalCode),
          isDefault: dto.isDefault ?? false,
        })
        .returning();

      return address;
    });
  }

  async getAddressForBuyerOrThrow(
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

  async ensureBuyerCart(buyerId: string, db: DbExecutor = this.db) {
    const [cart] = await db.select().from(carts).where(eq(carts.buyerId, buyerId)).limit(1);

    if (cart) {
      return cart;
    }

    const [created] = await db.insert(carts).values({ buyerId }).returning();
    return created;
  }

  private async getOrCreateWallet(buyerId: string) {
    const [wallet] = await this.db.select().from(wallets).where(eq(wallets.buyerId, buyerId));

    if (wallet) {
      return wallet;
    }

    const [created] = await this.db.insert(wallets).values({ buyerId }).returning();
    return created;
  }
}
