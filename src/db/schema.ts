import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

export const roleEnum = pgEnum('role', ['ADMIN', 'SELLER', 'BUYER', 'DRIVER']);

export const deliveryMethodEnum = pgEnum('delivery_method', [
  'INSTANT',
  'NEXT_DAY',
  'REGULAR',
]);

export const orderStatusEnum = pgEnum('order_status', [
  'SEDANG_DIKEMAS',
  'MENUNGGU_PENGIRIM',
  'SEDANG_DIKIRIM',
  'PESANAN_SELESAI',
  'DIKEMBALIKAN',
]);

export const walletTransactionTypeEnum = pgEnum('wallet_transaction_type', [
  'TOP_UP',
  'PAYMENT',
  'REFUND',
]);

export const discountTypeEnum = pgEnum('discount_type', ['VOUCHER', 'PROMO']);

export const discountValueTypeEnum = pgEnum('discount_value_type', [
  'FIXED',
  'PERCENT',
]);

export const ledgerTypeEnum = pgEnum('ledger_type', [
  'INCOME',
  'REVERSAL',
  'EARNING',
]);

export const overdueActionTypeEnum = pgEnum('overdue_action_type', [
  'AUTO_REFUND_RETURN',
  'MANUAL_REFUND_RETURN',
]);

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    username: varchar('username', { length: 64 }).notNull(),
    email: varchar('email', { length: 255 }).notNull(),
    passwordHash: text('password_hash').notNull(),
    fullName: varchar('full_name', { length: 120 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    usernameUnique: uniqueIndex('users_username_unique').on(table.username),
    emailUnique: uniqueIndex('users_email_unique').on(table.email),
  }),
);

export const userRoles = pgTable(
  'user_roles',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: roleEnum('role').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.userId, table.role] }),
    roleIdx: index('user_roles_role_idx').on(table.role),
  }),
);

export const authSessions = pgTable(
  'auth_sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    activeRole: roleEnum('active_role'),
    version: integer('version').notNull().default(1),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    userIdx: index('auth_sessions_user_idx').on(table.userId),
    activeSessionIdx: index('auth_sessions_active_idx').on(table.userId, table.revokedAt),
    versionPositive: check('auth_sessions_version_positive', sql`${table.version} > 0`),
  }),
);

export const appReviews = pgTable(
  'app_reviews',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    reviewerName: varchar('reviewer_name', { length: 100 }).notNull(),
    rating: integer('rating').notNull(),
    comment: text('comment').notNull(),
    createdByUserId: uuid('created_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    ratingRange: check('app_reviews_rating_range', sql`${table.rating} between 1 and 5`),
    createdAtIdx: index('app_reviews_created_at_idx').on(table.createdAt),
  }),
);

export const stores = pgTable(
  'stores',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sellerId: uuid('seller_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 120 }).notNull(),
    description: text('description'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    sellerUnique: uniqueIndex('stores_seller_unique').on(table.sellerId),
    nameUnique: uniqueIndex('stores_name_unique').on(table.name),
  }),
);

export const products = pgTable(
  'products',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    storeId: uuid('store_id')
      .notNull()
      .references(() => stores.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 160 }).notNull(),
    description: text('description').notNull(),
    price: bigint('price', { mode: 'number' }).notNull(),
    stock: integer('stock').notNull(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    storeIdx: index('products_store_idx').on(table.storeId),
    activeIdx: index('products_active_idx').on(table.isActive),
    pricePositive: check('products_price_positive', sql`${table.price} > 0`),
    stockNonNegative: check('products_stock_non_negative', sql`${table.stock} >= 0`),
  }),
);

export const wallets = pgTable(
  'wallets',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    buyerId: uuid('buyer_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    balance: bigint('balance', { mode: 'number' }).notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    buyerUnique: uniqueIndex('wallets_buyer_unique').on(table.buyerId),
    balanceNonNegative: check('wallets_balance_non_negative', sql`${table.balance} >= 0`),
  }),
);

export const buyerAddresses = pgTable(
  'buyer_addresses',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    buyerId: uuid('buyer_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    recipientName: varchar('recipient_name', { length: 120 }).notNull(),
    phone: varchar('phone', { length: 32 }).notNull(),
    addressLine: text('address_line').notNull(),
    city: varchar('city', { length: 80 }).notNull(),
    province: varchar('province', { length: 80 }).notNull(),
    postalCode: varchar('postal_code', { length: 20 }).notNull(),
    isDefault: boolean('is_default').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    buyerIdx: index('buyer_addresses_buyer_idx').on(table.buyerId),
    defaultIdx: index('buyer_addresses_default_idx').on(table.buyerId, table.isDefault),
  }),
);

export const carts = pgTable(
  'carts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    buyerId: uuid('buyer_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    storeId: uuid('store_id').references(() => stores.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    buyerUnique: uniqueIndex('carts_buyer_unique').on(table.buyerId),
    storeIdx: index('carts_store_idx').on(table.storeId),
  }),
);

export const cartItems = pgTable(
  'cart_items',
  {
    cartId: uuid('cart_id')
      .notNull()
      .references(() => carts.id, { onDelete: 'cascade' }),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'restrict' }),
    quantity: integer('quantity').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.cartId, table.productId] }),
    productIdx: index('cart_items_product_idx').on(table.productId),
    quantityPositive: check('cart_items_quantity_positive', sql`${table.quantity} > 0`),
  }),
);

export const orders = pgTable(
  'orders',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderNumber: varchar('order_number', { length: 40 }).notNull(),
    buyerId: uuid('buyer_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    storeId: uuid('store_id')
      .notNull()
      .references(() => stores.id, { onDelete: 'restrict' }),
    addressId: uuid('address_id')
      .notNull()
      .references(() => buyerAddresses.id, { onDelete: 'restrict' }),
    deliveryMethod: deliveryMethodEnum('delivery_method').notNull(),
    currentStatus: orderStatusEnum('current_status').notNull().default('SEDANG_DIKEMAS'),
    subtotal: bigint('subtotal', { mode: 'number' }).notNull(),
    discountAmount: bigint('discount_amount', { mode: 'number' }).notNull().default(0),
    ppnAmount: bigint('ppn_amount', { mode: 'number' }).notNull(),
    deliveryFee: bigint('delivery_fee', { mode: 'number' }).notNull(),
    finalTotal: bigint('final_total', { mode: 'number' }).notNull(),
    discountType: discountTypeEnum('discount_type'),
    discountCode: varchar('discount_code', { length: 60 }),
    paidAt: timestamp('paid_at', { withTimezone: true }),
    deliveryDeadlineAt: timestamp('delivery_deadline_at', { withTimezone: true }),
    refundedAt: timestamp('refunded_at', { withTimezone: true }),
    sellerSettledAt: timestamp('seller_settled_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    orderNumberUnique: uniqueIndex('orders_order_number_unique').on(table.orderNumber),
    buyerIdx: index('orders_buyer_idx').on(table.buyerId),
    storeIdx: index('orders_store_idx').on(table.storeId),
    statusIdx: index('orders_status_idx').on(table.currentStatus),
    deadlineIdx: index('orders_delivery_deadline_idx').on(table.deliveryDeadlineAt),
    subtotalNonNegative: check('orders_subtotal_non_negative', sql`${table.subtotal} >= 0`),
    discountNonNegative: check(
      'orders_discount_non_negative',
      sql`${table.discountAmount} >= 0`,
    ),
    ppnNonNegative: check('orders_ppn_non_negative', sql`${table.ppnAmount} >= 0`),
    deliveryFeeNonNegative: check(
      'orders_delivery_fee_non_negative',
      sql`${table.deliveryFee} >= 0`,
    ),
    finalTotalNonNegative: check('orders_final_total_non_negative', sql`${table.finalTotal} >= 0`),
    discountNotAboveSubtotal: check(
      'orders_discount_not_above_subtotal',
      sql`${table.discountAmount} <= ${table.subtotal}`,
    ),
  }),
);

export const walletTransactions = pgTable(
  'wallet_transactions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    walletId: uuid('wallet_id')
      .notNull()
      .references(() => wallets.id, { onDelete: 'cascade' }),
    orderId: uuid('order_id').references(() => orders.id, { onDelete: 'set null' }),
    type: walletTransactionTypeEnum('type').notNull(),
    amount: bigint('amount', { mode: 'number' }).notNull(),
    balanceAfter: bigint('balance_after', { mode: 'number' }).notNull(),
    note: text('note'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    walletIdx: index('wallet_transactions_wallet_idx').on(table.walletId),
    orderIdx: index('wallet_transactions_order_idx').on(table.orderId),
    amountPositive: check('wallet_transactions_amount_positive', sql`${table.amount} > 0`),
    balanceAfterNonNegative: check(
      'wallet_transactions_balance_after_non_negative',
      sql`${table.balanceAfter} >= 0`,
    ),
  }),
);

export const orderItems = pgTable(
  'order_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'restrict' }),
    productName: varchar('product_name', { length: 160 }).notNull(),
    unitPrice: bigint('unit_price', { mode: 'number' }).notNull(),
    quantity: integer('quantity').notNull(),
    lineTotal: bigint('line_total', { mode: 'number' }).notNull(),
  },
  (table) => ({
    orderIdx: index('order_items_order_idx').on(table.orderId),
    productIdx: index('order_items_product_idx').on(table.productId),
    unitPricePositive: check('order_items_unit_price_positive', sql`${table.unitPrice} > 0`),
    quantityPositive: check('order_items_quantity_positive', sql`${table.quantity} > 0`),
    lineTotalPositive: check('order_items_line_total_positive', sql`${table.lineTotal} > 0`),
  }),
);

export const orderStatusHistory = pgTable(
  'order_status_history',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    status: orderStatusEnum('status').notNull(),
    actorUserId: uuid('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
    note: text('note'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    orderIdx: index('order_status_history_order_idx').on(table.orderId),
    statusIdx: index('order_status_history_status_idx').on(table.status),
    createdAtIdx: index('order_status_history_created_at_idx').on(table.createdAt),
  }),
);

export const vouchers = pgTable(
  'vouchers',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    code: varchar('code', { length: 60 }).notNull(),
    valueType: discountValueTypeEnum('value_type').notNull(),
    value: integer('value').notNull(),
    maxDiscount: bigint('max_discount', { mode: 'number' }),
    minSubtotal: bigint('min_subtotal', { mode: 'number' }).notNull().default(0),
    remainingUsage: integer('remaining_usage').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    codeUnique: uniqueIndex('vouchers_code_unique').on(table.code),
    expiresAtIdx: index('vouchers_expires_at_idx').on(table.expiresAt),
    valuePositive: check('vouchers_value_positive', sql`${table.value} > 0`),
    minSubtotalNonNegative: check(
      'vouchers_min_subtotal_non_negative',
      sql`${table.minSubtotal} >= 0`,
    ),
    remainingUsageNonNegative: check(
      'vouchers_remaining_usage_non_negative',
      sql`${table.remainingUsage} >= 0`,
    ),
    maxDiscountPositiveWhenPresent: check(
      'vouchers_max_discount_positive_when_present',
      sql`${table.maxDiscount} is null or ${table.maxDiscount} > 0`,
    ),
  }),
);

export const promos = pgTable(
  'promos',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    code: varchar('code', { length: 60 }).notNull(),
    valueType: discountValueTypeEnum('value_type').notNull(),
    value: integer('value').notNull(),
    maxDiscount: bigint('max_discount', { mode: 'number' }),
    minSubtotal: bigint('min_subtotal', { mode: 'number' }).notNull().default(0),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    codeUnique: uniqueIndex('promos_code_unique').on(table.code),
    activeWindowIdx: index('promos_active_window_idx').on(table.startsAt, table.expiresAt),
    valuePositive: check('promos_value_positive', sql`${table.value} > 0`),
    minSubtotalNonNegative: check(
      'promos_min_subtotal_non_negative',
      sql`${table.minSubtotal} >= 0`,
    ),
    maxDiscountPositiveWhenPresent: check(
      'promos_max_discount_positive_when_present',
      sql`${table.maxDiscount} is null or ${table.maxDiscount} > 0`,
    ),
    validDateRange: check('promos_valid_date_range', sql`${table.startsAt} < ${table.expiresAt}`),
  }),
);

export const discountRedemptions = pgTable(
  'discount_redemptions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    buyerId: uuid('buyer_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    discountType: discountTypeEnum('discount_type').notNull(),
    voucherId: uuid('voucher_id').references(() => vouchers.id, { onDelete: 'restrict' }),
    promoId: uuid('promo_id').references(() => promos.id, { onDelete: 'restrict' }),
    code: varchar('code', { length: 60 }).notNull(),
    amount: bigint('amount', { mode: 'number' }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    orderUnique: uniqueIndex('discount_redemptions_order_unique').on(table.orderId),
    buyerIdx: index('discount_redemptions_buyer_idx').on(table.buyerId),
    codeIdx: index('discount_redemptions_code_idx').on(table.code),
    amountNonNegative: check('discount_redemptions_amount_non_negative', sql`${table.amount} >= 0`),
    exactlyOneDiscountSource: check(
      'discount_redemptions_exactly_one_discount_source',
      sql`
        (
          ${table.discountType} = 'VOUCHER'
          and ${table.voucherId} is not null
          and ${table.promoId} is null
        )
        or
        (
          ${table.discountType} = 'PROMO'
          and ${table.promoId} is not null
          and ${table.voucherId} is null
        )
      `,
    ),
  }),
);

export const sellerLedger = pgTable(
  'seller_ledger',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sellerId: uuid('seller_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    type: ledgerTypeEnum('type').notNull(),
    amount: bigint('amount', { mode: 'number' }).notNull(),
    note: text('note'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    sellerIdx: index('seller_ledger_seller_idx').on(table.sellerId),
    orderIdx: index('seller_ledger_order_idx').on(table.orderId),
    typeIdx: index('seller_ledger_type_idx').on(table.type),
  }),
);

export const deliveries = pgTable(
  'deliveries',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    driverId: uuid('driver_id').references(() => users.id, { onDelete: 'set null' }),
    takenAt: timestamp('taken_at', { withTimezone: true }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    orderUnique: uniqueIndex('deliveries_order_unique').on(table.orderId),
    driverIdx: index('deliveries_driver_idx').on(table.driverId),
    completionIdx: index('deliveries_completion_idx').on(table.completedAt),
    completedAfterTaken: check(
      'deliveries_completed_after_taken',
      sql`${table.completedAt} is null or ${table.takenAt} is not null`,
    ),
  }),
);

export const driverLedger = pgTable(
  'driver_ledger',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    driverId: uuid('driver_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    deliveryId: uuid('delivery_id')
      .notNull()
      .references(() => deliveries.id, { onDelete: 'cascade' }),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    type: ledgerTypeEnum('type').notNull().default('EARNING'),
    amount: bigint('amount', { mode: 'number' }).notNull(),
    note: text('note'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    driverIdx: index('driver_ledger_driver_idx').on(table.driverId),
    deliveryIdx: index('driver_ledger_delivery_idx').on(table.deliveryId),
    orderIdx: index('driver_ledger_order_idx').on(table.orderId),
    amountPositive: check('driver_ledger_amount_positive', sql`${table.amount} > 0`),
  }),
);

export const overdueActions = pgTable(
  'overdue_actions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    actionType: overdueActionTypeEnum('action_type').notNull(),
    refundAmount: bigint('refund_amount', { mode: 'number' }).notNull().default(0),
    stockRestored: boolean('stock_restored').notNull().default(false),
    sellerIncomeReversed: boolean('seller_income_reversed').notNull().default(false),
    metadata: jsonb('metadata').notNull().default(sql`'{}'::jsonb`),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    orderUnique: uniqueIndex('overdue_actions_order_unique').on(table.orderId),
    actionTypeIdx: index('overdue_actions_action_type_idx').on(table.actionType),
    refundAmountNonNegative: check(
      'overdue_actions_refund_amount_non_negative',
      sql`${table.refundAmount} >= 0`,
    ),
  }),
);
