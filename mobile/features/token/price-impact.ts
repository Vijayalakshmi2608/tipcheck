/**
 * Approximate the price impact of selling a USD amount into a balanced pool.
 *
 * Constant-product model: x*y=k. `liquidityUsd` is the pool's total reserve
 * value, so the input-side reserve is approximated as liquidityUsd / 2. The
 * average execution price divided by the spot price is x / (x + amount),
 * therefore impact = amount / (x + amount). This is an estimate, not a
 * guarantee: fees, routing, slippage, and pool imbalance are not modelled.
 */
export function constantProductPriceImpactPct(amountUsd: number, liquidityUsd: number): number | undefined {
  if (!Number.isFinite(amountUsd) || !Number.isFinite(liquidityUsd) || amountUsd < 0 || liquidityUsd <= 0) {
    return undefined
  }
  if (amountUsd === 0) return 0
  const inputReserveUsd = liquidityUsd / 2
  return (amountUsd / (inputReserveUsd + amountUsd)) * 100
}

export function usdPerInrFromStablecoin(inr: number | undefined, usd: number | undefined): number | undefined {
  if (
    inr === undefined ||
    usd === undefined ||
    !Number.isFinite(inr) ||
    !Number.isFinite(usd) ||
    inr <= 0 ||
    usd <= 0
  ) {
    return undefined
  }
  return usd / inr
}

export function calculateExitEstimate(
  amountInr: number,
  usdPerInr: number | undefined,
  liquidityUsd: number | undefined,
) {
  const amountUsd =
    usdPerInr !== undefined && Number.isFinite(amountInr) && amountInr > 0 ? amountInr * usdPerInr : undefined
  const impactPct =
    amountUsd !== undefined && liquidityUsd !== undefined && liquidityUsd >= 50_000
      ? constantProductPriceImpactPct(amountUsd, liquidityUsd)
      : undefined
  return { amountUsd, impactPct }
}
