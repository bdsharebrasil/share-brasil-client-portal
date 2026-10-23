import { z } from "zod";

const WORKER_BASE = "https://api-workers.sharebrasil.workers.dev";
const COOKIE = "__Host-share-portal";
const clearCookie = `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`;
const loginSchema = z
  .object({
    token: z.string().min(1).max(8192),
    expires_at: z.string(),
    user: z.object({ id: z.string(), login: z.string() }).passthrough(),
  })
  .passthrough();

function getExternalOrigin(request: Request, incoming: URL): string | null {
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (!forwardedHost && !forwardedProto) return incoming.origin;
  // Alguns proxies fornecem somente um dos cabeçalhos; complete o outro com a URL recebida.
  const host = forwardedHost || incoming.host;
  const proto = forwardedProto || incoming.protocol.slice(0, -1);
  try {
    const external = new URL(`${proto}://${host}`);
    if (!["http:", "https:"].includes(external.protocol) || external.host !== host) {
      return null;
    }
    return external.origin;
  } catch {
    return null;
  }
}

export async function forward(request: Request, splat: string) {
  if (!/^[\w\-./]*$/.test(splat) || splat.includes("..") || splat.startsWith("/")) {
    return Response.json({ error: "caminho_invalido" }, { status: 400 });
  }
  const incoming = new URL(request.url);
  const out = new Headers({ "cache-control": "no-store", "x-portal-time": String(Date.now()) });
  const mutation = !["GET", "HEAD"].includes(request.method);
  const externalOrigin = getExternalOrigin(request, incoming);
  if (mutation && request.headers.get("origin") !== externalOrigin) {
    return Response.json({ error: "origem_invalida" }, { status: 403, headers: out });
  }
  if (["login", "logout"].includes(splat) && request.method !== "POST") {
    return Response.json({ error: "metodo_invalido" }, { status: 405, headers: out });
  }
  const cookieValue = request.headers
    .get("cookie")
    ?.split(";")
    .map((v) => v.trim())
    .find((v) => v.startsWith(`${COOKIE}=`))
    ?.slice(COOKIE.length + 1);
  let token: string | undefined;
  try {
    token = cookieValue ? decodeURIComponent(cookieValue) : undefined;
  } catch {
    /* cookie inválido */
  }
  const logout = splat === "logout";
  if (logout) out.set("set-cookie", clearCookie);
  if (splat !== "login" && !token) {
    if (logout) return new Response(null, { status: 204, headers: out });
    return Response.json({ error: "nao_autorizado" }, { status: 401, headers: out });
  }
  const headers = new Headers();
  for (const name of ["content-type", "accept"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  if (token && splat !== "login") headers.set("authorization", `Bearer ${token}`);
  try {
    const upstream = await fetch(`${WORKER_BASE}/api/portal/${splat}${incoming.search}`, {
      method: request.method,
      headers,
      body: mutation ? await request.arrayBuffer() : null,
      redirect: "manual",
      signal: AbortSignal.timeout(30_000),
    });
    // Cookie sempre removido; falha de revogação remota é informada ao cliente.
    if (logout) {
      return upstream.ok || upstream.status === 401
        ? new Response(null, { status: 204, headers: out })
        : Response.json({ error: "logout_nao_confirmado" }, { status: 502, headers: out });
    }
    if (splat === "login" && upstream.ok) {
      const result = loginSchema.safeParse(await upstream.json());
      const expires = result.success ? Date.parse(result.data.expires_at) : NaN;
      if (!result.success || !Number.isFinite(expires) || expires <= Date.now()) {
        return Response.json({ error: "resposta_api_invalida" }, { status: 502, headers: out });
      }
      out.set(
        "set-cookie",
        `${COOKIE}=${encodeURIComponent(result.data.token)}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${Math.floor((expires - Date.now()) / 1000)}`,
      );
      return Response.json(
        { user: result.data.user, expires_at: result.data.expires_at },
        { headers: out },
      );
    }
    if (upstream.status === 401) out.set("set-cookie", clearCookie);
    for (const name of ["content-type", "content-disposition"]) {
      const value = upstream.headers.get(name);
      if (value) out.set(name, value);
    }
    out.set("x-content-type-options", "nosniff");
    if (upstream.status >= 300 && upstream.status < 400) {
      return Response.json({ error: "redirecionamento_invalido" }, { status: 502, headers: out });
    }
    return new Response(upstream.body, { status: upstream.status, headers: out });
  } catch {
    return Response.json(
      { error: logout ? "logout_nao_confirmado" : "portal_indisponivel" },
      { status: 502, headers: out },
    );
  }
}
