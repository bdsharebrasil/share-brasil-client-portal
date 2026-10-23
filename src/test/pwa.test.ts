// @vitest-environment node
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { describe, expect, it, vi } from "vitest";
type FetchEventLike = {
  request: { url: string; method: string; mode?: string };
  respondWith: (value: Promise<Response>) => void;
};
function setup(cached?: Response) {
  const handlers: Record<string, (event: FetchEventLike) => void> = {};
  const cache = {
    match: vi.fn().mockResolvedValue(cached),
    delete: vi.fn(),
    put: vi.fn(),
    keys: vi.fn().mockResolvedValue([]),
  };
  const network = vi.fn().mockResolvedValue(new Response("fresh"));
  const caches = {
    open: vi.fn().mockResolvedValue(cache),
    match: vi.fn().mockResolvedValue(new Response("offline")),
  };
  vm.runInNewContext(readFileSync("public/sw.js", "utf8"), {
    self: {
      addEventListener: (name: string, fn: (event: FetchEventLike) => void) => {
        handlers[name] = fn;
      },
      location: { origin: "https://portal.example" },
    },
    caches,
    fetch: network,
    URL,
    Response,
    Headers,
    Date,
    Promise,
  });
  return { handle: handlers["fetch"]!, cache, network, caches };
}
describe("PWA e privacidade do cache", () => {
  it("não intercepta respostas autenticadas da API", () => {
    const { handle, network } = setup();
    const respondWith = vi.fn();
    handle({
      request: { url: "https://portal.example/api/portal/financeiro", method: "GET" },
      respondWith,
    });
    expect(respondWith).not.toHaveBeenCalled();
    expect(network).not.toHaveBeenCalled();
  });
  it("usa fallback offline somente quando navegação falha", async () => {
    const { handle, network } = setup();
    network.mockRejectedValue(new Error("offline"));
    let pending!: Promise<Response>;
    handle({
      request: { url: "https://portal.example/inicio", method: "GET", mode: "navigate" },
      respondWith: (result: Promise<Response>) => {
        pending = result;
      },
    });
    expect(await (await pending).text()).toBe("offline");
  });
  it("renova um asset cujo prazo expirou", async () => {
    const { handle, cache, network } = setup(
      new Response("stale", { headers: { "x-portal-cached-at": "1" } }),
    );
    let pending!: Promise<Response>;
    handle({
      request: new Request("https://portal.example/assets/app.js"),
      respondWith: (result: Promise<Response>) => {
        pending = result;
      },
    });
    expect(await (await pending).text()).toBe("fresh");
    expect(cache.delete).toHaveBeenCalled();
    expect(network).toHaveBeenCalledOnce();
    expect(cache.put).toHaveBeenCalledOnce();
  });
});
