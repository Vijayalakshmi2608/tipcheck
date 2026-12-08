const MINT = "[1-9A-HJ-NP-Za-km-z]{32,44}";
const POOL = "[^/]+";

export const ALLOWED_ROUTES = [
  new RegExp(`^networks/solana/tokens/${MINT}$`),
  new RegExp(`^networks/solana/tokens/${MINT}/info$`),
  new RegExp(`^networks/solana/tokens/${MINT}/pools$`),
  new RegExp(`^networks/solana/tokens/${MINT}/top_holders$`),
  new RegExp(`^networks/solana/pools/${POOL}/ohlcv/(hour|day)$`),
  /^simple\/price$/,
] as const;

export function isAllowedRoute(path: string): boolean {
  return ALLOWED_ROUTES.some((route) => route.test(path));
}

const ALLOWED_QUERY_KEYS = new Set([
  "ids",
  "vs_currencies",
  "limit",
  "include_empty_buckets",
]);

export function safeQuery(searchParams: URLSearchParams): string {
  const output = new URLSearchParams();
  for (const [key, value] of searchParams.entries()) {
    if (ALLOWED_QUERY_KEYS.has(key)) output.append(key, value);
  }
  return output.toString();
}
