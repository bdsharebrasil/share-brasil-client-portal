import { describe, expect, it } from "vitest";
import { validarComprovante } from "@/lib/comprovante";
describe("comprovantes em todos os fluxos", () => {
  it("permite formatos suportados", () => {
    for (const [name, type] of [
      ["a.pdf", "application/pdf"],
      ["a.JPG", "image/jpeg"],
      ["a.png", "image/png"],
      ["a.webp", "image/webp"],
    ]) {
      expect(() => validarComprovante(new File(["x"], name!, { type: type! }))).not.toThrow();
    }
  });
  it("rejeita tipo e extensão incompatíveis, vazio e acima de 10 MB", () => {
    const invalid = [
      new File(["x"], "x.svg", { type: "image/svg+xml" }),
      new File(["x"], "x.exe", { type: "application/pdf" }),
      new File([], "x.pdf", { type: "application/pdf" }),
      new File([new Uint8Array(10 * 1024 * 1024 + 1)], "x.pdf", { type: "application/pdf" }),
    ];
    for (const file of invalid) expect(() => validarComprovante(file)).toThrow();
  });
});
