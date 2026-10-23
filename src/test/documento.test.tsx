import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DocumentoDialog } from "@/components/portal/DocumentoDialog";
import { apiBlob } from "@/lib/api";
vi.mock("@/lib/api", () => ({ apiBlob: vi.fn(), mensagemErro: () => "Falha no documento" }));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
describe("visualização de documentos", () => {
  it("abre antes do download e libera a URL ao fechar", async () => {
    let resolve!: (blob: Blob) => void;
    vi.mocked(apiBlob).mockImplementation(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    const create = vi.fn(() => "blob:documento");
    const revoke = vi.fn();
    Object.defineProperty(URL, "createObjectURL", { configurable: true, value: create });
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: revoke });
    const { rerender } = render(<DocumentoDialog path="arquivo/1" onClose={() => {}} />);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Carregando");
    await act(async () => resolve(new Blob(["pdf"], { type: "application/pdf" })));
    expect(screen.getByTitle("Documento PDF")).toHaveAttribute("src", "blob:documento");
    rerender(<DocumentoDialog path={null} onClose={() => {}} />);
    expect(revoke).toHaveBeenCalledWith("blob:documento");
  });
  it("cancela requisições ao sair e não cria URLs depois do fechamento", async () => {
    let resolve!: (blob: Blob) => void;
    vi.mocked(apiBlob).mockImplementation(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    const create = vi.fn();
    Object.defineProperty(URL, "createObjectURL", { configurable: true, value: create });
    const { unmount } = render(<DocumentoDialog path="arquivo/2" onClose={() => {}} />);
    const signal = vi.mocked(apiBlob).mock.calls.at(-1)![1]!;
    unmount();
    expect(signal.aborted).toBe(true);
    await act(async () => resolve(new Blob(["pdf"], { type: "application/pdf" })));
    expect(create).not.toHaveBeenCalled();
  });
});
