// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { forward } from "@/lib/server/portal-proxy";
const origin = "https://portal.example";
const request = (path: string, method = "GET", extra: Record<string, string> = {}) =>
  new Request(`${origin}/api/portal/${path}`, { method, headers: { origin, ...extra } });
afterEach(() => vi.unstubAllGlobals());
describe("proxy de sessão", () => {
  it("guarda o token em cookie protegido sem expô-lo no JSON", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        Response.json({
          token: "secret",
          expires_at: new Date(Date.now() + 60_000).toISOString(),
          user: { id: "1", login: "cotista" },
        }),
      ),
    );
    const response = await forward(request("login", "POST"), "login");
    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toMatch(
      /__Host-share-portal=secret; Path=\/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=/,
    );
    expect(await response.json()).not.toHaveProperty("token");
    expect(response.headers.get("cache-control")).toBe("no-store");
  });
  it("injeta somente o token do cookie e ignora Bearer enviado pelo cliente", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ user: {} }));
    vi.stubGlobal("fetch", fetchMock);
    await forward(
      request("me", "GET", {
        cookie: "__Host-share-portal=cookie-token",
        authorization: "Bearer fake",
      }),
      "me",
    );
    expect(fetchMock.mock.calls[0]![1].headers.get("authorization")).toBe("Bearer cookie-token");
    expect((await forward(request("me"), "me")).status).toBe(401);
  });
  it("bloqueia mutações de outra origem antes de encaminhar", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect(
      (await forward(request("login", "POST", { origin: "https://evil.example" }), "login")).status,
    ).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("valida a origem externa quando a aplicação está atrás de proxy", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(Response.json({ error: "credenciais_invalidas" }, { status: 401 }));
    vi.stubGlobal("fetch", fetchMock);
    const proxiedRequest = new Request("http://127.0.0.1:8080/api/portal/login", {
      method: "POST",
      headers: {
        origin,
        "x-forwarded-host": "portal.example",
        "x-forwarded-proto": "https",
      },
    });

    const response = await forward(proxiedRequest, "login");

    expect(response.status).toBe(401);
    expect(fetchMock).toHaveBeenCalledOnce();
  });
  it("aceita a origem da requisição quando o proxy envia apenas o host", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(Response.json({ error: "credenciais_invalidas" }, { status: 401 }));
    vi.stubGlobal("fetch", fetchMock);
    const proxiedRequest = new Request(`${origin}/api/portal/login`, {
      method: "POST",
      headers: { origin, "x-forwarded-host": "portal.example" },
    });

    const response = await forward(proxiedRequest, "login");

    expect(response.status).toBe(401);
    expect(fetchMock).toHaveBeenCalledOnce();
  });
  it("solicita revogação remota e limpa o cookie", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    const response = await forward(
      request("logout", "POST", { cookie: "__Host-share-portal=secret" }),
      "logout",
    );
    expect(response.status).toBe(204);
    expect(fetchMock.mock.calls[0]![0]).toContain("/api/portal/logout");
    expect(fetchMock.mock.calls[0]![1].headers.get("authorization")).toBe("Bearer secret");
    expect(response.headers.get("set-cookie")).toContain("Max-Age=0");
  });
  it("limpa o cookie mesmo se Worker não oferece logout e informa a falha", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 404 })));
    const response = await forward(
      request("logout", "POST", { cookie: "__Host-share-portal=secret" }),
      "logout",
    );
    expect(response.status).toBe(502);
    expect(response.headers.get("set-cookie")).toContain("Max-Age=0");
    expect(await response.json()).toEqual({ error: "logout_nao_confirmado" });
  });
});
