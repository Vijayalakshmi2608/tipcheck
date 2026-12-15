export const HANDLER_PATH = "/api/route";
export const HEALTH_HANDLER_PATH = "/api/health";

export function handlerForApiPath(pathname: string): string | undefined {
  if (pathname === "/api/health") return HEALTH_HANDLER_PATH;
  if (!pathname.startsWith("/api/") || pathname === "/api/") return undefined;
  return HANDLER_PATH;
}

export function proxyPathFromApiUrl(pathname: string): string | undefined {
  if (handlerForApiPath(pathname) !== HANDLER_PATH) return undefined;
  return pathname.slice("/api/".length);
}
