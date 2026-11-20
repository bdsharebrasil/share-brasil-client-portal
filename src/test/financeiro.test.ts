import { describe, expect, it } from "vitest";
import { estaPago } from "@/lib/financeiro";
import { parseApiResponse, reaisParaCentavos } from "@/lib/api-schemas";

describe("status e contrato monetário", () => {
  it.each(["PAGO", "PAGO_DIRETAMENTE", "REEMBOLSADO", " pago "])(
    "considera %s quitado nas duas telas",
    (status) => expect(estaPago(status)).toBe(true),
  );
  it.each(["EM_ABERTO", "EM_ATRASO", "PAGO_PARCIAL", null, ""])("mantém %s pendente", (status) =>
    expect(estaPago(status)).toBe(false),
  );
  it("converte valores legados sem erro de ponto flutuante", () => {
    expect(reaisParaCentavos("1234.56")).toBe(123456);
    expect(reaisParaCentavos(0.29)).toBe(29);
    expect(() => reaisParaCentavos("texto")).toThrow();
    expect(() => reaisParaCentavos(1.001)).toThrow();
  });
  it("normaliza aliases de distância do diário para distancia_nm", () => {
    expect(
      parseApiResponse("diario-bordo", {
        voos: [
          { id: "camel", distanciaNm: "85,5" },
          { id: "legacy", distancia: 42 },
          { id: "snake", distancia_nm: 31 },
          { id: "missing" },
        ],
      }),
    ).toMatchObject({
      voos: [
        { id: "camel", distancia_nm: 85.5 },
        { id: "legacy", distancia_nm: 42 },
        { id: "snake", distancia_nm: 31 },
        { id: "missing", distancia_nm: null },
      ],
    });
  });
  it("normaliza abastecimento e remove unidades ambíguas", () => {
    expect(
      parseApiResponse("abastecimentos?meses=2026-10", {
        abastecimentos: [{ id: "1", valor_total: "1250.50", valor_unitario: "6.25" }],
      }),
    ).toEqual({
      abastecimentos: [{ id: "1", valor_total_centavos: 125050, valor_unitario_centavos: 625 }],
    });
  });
  it("prioriza o campo explícito de centavos", () => {
    expect(
      parseApiResponse("abastecimentos", {
        abastecimentos: [{ id: "1", valor_total: 999, valor_total_centavos: "1234" }],
      }),
    ).toEqual({
      abastecimentos: [{ id: "1", valor_total_centavos: 1234, valor_unitario_centavos: null }],
    });
  });
  it("não aceita dinheiro inválido ou centavos fracionários", () => {
    for (const value of ["abc", "", 1.2, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
      expect(() => parseApiResponse("custom", { valor_centavos: value })).toThrow();
    }
    expect(() => parseApiResponse("financeiro", { despesas: [], resumo: {} })).toThrow();
  });
});
