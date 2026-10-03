/** Short code shown to the stall, derived from the redemption's ledger entry. */
export function voucherCode(entryId: string) {
  return `PF-${entryId.slice(-6).toUpperCase()}`;
}
