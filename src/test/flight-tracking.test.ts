import { describe, expect, it } from "vitest";
import { urlMapaRastreio, vooConfirmadoAtivo } from "@/lib/flight-tracking";

describe("rastreamento de voo do portal", () => {
  it("mantém o rastreio disponível quando a jornada registra a decolagem", () => {
    expect(
      vooConfirmadoAtivo(
        { status: "decolado", data_agendada: "2026-10-24", dias_duracao: 1 },
        "2026-10-24",
      ),
    ).toBe(true);
  });

  it("preserva o rastreio para voo aprovado na data e oculta solicitações encerradas", () => {
    expect(
      vooConfirmadoAtivo(
        { status: "aprovada", data_agendada: "2026-10-24", dias_duracao: 1 },
        "2026-10-24",
      ),
    ).toBe(true);
    expect(
      vooConfirmadoAtivo(
        { status: "encerrada", data_agendada: "2026-10-24", dias_duracao: 1 },
        "2026-10-24",
      ),
    ).toBe(false);
  });

  it("gera um mapa centrado na posição atual e altera a URL quando as coordenadas mudam", () => {
    const primeira = urlMapaRastreio({ lat: -23.55052, lon: -46.63331 });
    const seguinte = urlMapaRastreio({ lat: -23.551, lon: -46.632 });

    expect(primeira).not.toBeNull();
    expect(seguinte).not.toBe(primeira);
    const query = new URL(primeira!).searchParams;
    expect(query.get("layer")).toBe("mapnik");
    expect(query.get("marker")).toBe("-23.55052,-46.63331");
    expect(query.get("bbox")).toBeTruthy();
  });

  it("não cria mapa para coordenadas fora dos limites geográficos", () => {
    expect(urlMapaRastreio({ lat: 91, lon: 0 })).toBeNull();
    expect(urlMapaRastreio({ lat: 0, lon: Number.NaN })).toBeNull();
  });
});
