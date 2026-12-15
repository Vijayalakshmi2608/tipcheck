import type { VercelRequest, VercelResponse } from "@vercel/node";
import { isAllowedRoute, safeQuery } from "../lib/allowlist.js";

const COINGECKO_PRO_BASE = "https://pro-api.coingecko.com/api/v3";
const CACHE_TTL_MS = 60_000;

interface CacheEntry {
  expiresAt: number;
  body: unknown;
}

const cache = new Map<string, CacheEntry>();

function json(res: VercelResponse, status: number, body: unknown) {
  res
    .status(status)
    .setHeader("content-type", "application/json; charset=utf-8")
    .send(body);
}

export function routePath(req: VercelRequest): string {
  const value = req.query.path;
  return (Array.isArray(value) ? value : [value ?? ""])
    .flatMap((part) => part.split("/"))
    .map((part) => {
      try {
        return decodeURIComponent(part);
      } catch {
        return part;
      }
    })
    .filter(Boolean)
    .join("/");
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "GET")
    return json(res, 405, { error: "method_not_allowed" });

  const key = process.env.COINGECKO_API_KEY;
  if (!key) return json(res, 503, { error: "proxy_not_configured" });

  const path = routePath(req);
  if (!isAllowedRoute(path))
    return json(res, 404, { error: "route_not_allowed" });

  const query = safeQuery(new URLSearchParams(req.url?.split("?")[1] ?? ""));
  const upstreamPath = path.startsWith("networks/") ? `onchain/${path}` : path;
  const upstream = `${COINGECKO_PRO_BASE}/${upstreamPath}${query ? `?${query}` : ""}`;
  const cached = cache.get(upstream);
  if (cached && cached.expiresAt > Date.now()) {
    res.setHeader("cache-control", "public, max-age=60");
    return json(res, 200, cached.body);
  }
  if (cached) cache.delete(upstream);

  try {
    const upstreamResponse = await fetch(upstream, {
      headers: { accept: "application/json", "x-cg-pro-api-key": key },
    });
    const text = await upstreamResponse.text();
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      body = { error: "invalid_upstream_json" };
    }

    if (!upstreamResponse.ok) {
      if (upstreamResponse.status === 429)
        return json(res, 429, { error: "upstream_rate_limited" });
      return json(res, 502, {
        error: "upstream_error",
        status: upstreamResponse.status,
      });
    }

    cache.set(upstream, { body, expiresAt: Date.now() + CACHE_TTL_MS });
    res.setHeader("cache-control", "public, max-age=60");
    return json(res, 200, body);
  } catch {
    return json(res, 502, { error: "upstream_unavailable" });
  }
}
