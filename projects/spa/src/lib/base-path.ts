const rawBasePath = process.env.NEXT_PUBLIC_BASE_PATH?.trim() ?? "";

export const BASE_PATH =
  rawBasePath && rawBasePath !== "/" ? rawBasePath.replace(/\/+$/, "") : "";

export function withBasePath(path: string): string {
  if (!path) return BASE_PATH || "/";
  if (!BASE_PATH) return path;
  if (path === "/") return `${BASE_PATH}/`;
  return `${BASE_PATH}${path.startsWith("/") ? path : `/${path}`}`;
}

export function apiPath(path: string): string {
  const p =
    path.startsWith("/api/") || path === "/api"
      ? path
      : `/api${path.startsWith("/") ? path : `/${path}`}`;
  return withBasePath(p);
}
