export const PPN_RATE = 0.12;

export function calculatePpn(taxableBase: number): number {
  return Math.round(taxableBase * PPN_RATE);
}
