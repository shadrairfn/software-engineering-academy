export const DELIVERY_METHODS = ['INSTANT', 'NEXT_DAY', 'REGULAR'] as const;

export type DeliveryMethod = (typeof DELIVERY_METHODS)[number];

export const DELIVERY_RULES: Record<
  DeliveryMethod,
  { label: string; fee: number; slaMinutes: number }
> = {
  INSTANT: {
    label: 'Instant',
    fee: 25_000,
    slaMinutes: 120,
  },
  NEXT_DAY: {
    label: 'Next Day',
    fee: 15_000,
    slaMinutes: 24 * 60,
  },
  REGULAR: {
    label: 'Regular',
    fee: 10_000,
    slaMinutes: 3 * 24 * 60,
  },
};
