import { createFileRoute } from "@tanstack/react-router";

// Proxy fino para o Worker Cloudflare da Share Brasil (evita CORS no navegador).
// O Worker valida a sessão (Bearer) em cada rota /api/portal/*.
const WORKER_BASE = "https://api-workers.sharebrasil.workers.dev";

async function forward(request: Request, splat: string) {
  if (!/^[\w\-./]*$/.test(splat) || splat.includes("..")) {
    return Response.json({ error: "caminho_invalido" }, { status: 400 });
  }
  const incoming = new URL(request.url);
  const target = `${WORKER_BASE}/api/portal/${splat}${incoming.search}`;
  const headers = new Headers();
  for (const name of ["authorization", "content-type", "accept"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const hasBody = !["GET", "HEAD"].includes(request.method);
  const upstream = await fetch(target, {
    method: request.method,
    headers,
    body: hasBody ? await request.arrayBuffer() : undefined,
    redirect: "follow",
  });
  const out = new Headers();
  for (const name of ["content-type", "content-disposition"]) {
    const value = upstream.headers.get(name);
    if (value) out.set(name, value);
  }
  out.set("cache-control", "no-store");
  return new Response(upstream.body, { status: upstream.status, headers: out });
}

export const Route = createFileRoute("/api/portal/$")({
  server: {
    handlers: {
      GET: ({ request, params }) => forward(request, params._splat ?? ""),
      POST: ({ request, params }) => forward(request, params._splat ?? ""),
      PATCH: ({ request, params }) => forward(request, params._splat ?? ""),
      DELETE: ({ request, params }) => forward(request, params._splat ?? ""),
    },
  },
});
