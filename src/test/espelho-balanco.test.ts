import { describe, expect, it } from "vitest";
import { parseApiResponse } from "@/lib/api-schemas";
import { calcularIndicadoresViagemCombustivel } from "@/lib/indicadores-despesas-cotista";

const grupos = () => Object.fromEntries(
  ["fixos", "variaveis", "reservas", "extras", "nao_classificados"].map(
    k => [k, { valor_centavos: 0, percentual: 0 }],
  ),
);

describe("Contrato espelhado do Financeiro Share Brasil", () => {
  it("preserva tempos AC–COR e DEP–POU separados no parsing de custos", () => {
    const resumo = {
      total_centavos: 123400,
      minutos_operacionais: 150,
      minutos_voo: 110,
      etapas_atribuidas: 3,
      etapas_sem_tempo: 0,
      etapas_sem_tempo_voo: 0,
      custo_hora_centavos: 49360,
      grupos: grupos(),
    };
    const payload = {
      aeronave_id: "aeronave-a", meses: ["2026-10"],
      resumo: { aeronave: resumo, cotista: { ...resumo, total_centavos: 61700,
        minutos_operacionais: 75, minutos_voo: 55, custo_hora_centavos: 49360 } },
      mensal: [], fontes: { custos: true, voos: true },
      vinculo: { cotista_id: "cota-a", percentual_sociedade: 50,
        matricula_registro: "PT-EXEMPLO", quantidade_cotas: 2 },
      premissas: { meses_observados: 1, fixo_anual_centavos: null,
        reserva_hora_centavos: null, taxas_trecho_centavos: null,
        viagem_dia_centavos: null, nao_classificados_centavos: 0 },
    };
    const parsed = parseApiResponse("financeiro/custos", payload) as typeof payload;
    expect(parsed.resumo.aeronave.minutos_operacionais).toBe(150);
    expect(parsed.resumo.cotista.minutos_operacionais).toBe(75);
    expect(parsed.resumo.cotista.minutos_voo).toBe(55);
    expect(parsed.resumo.aeronave.total_centavos).toBe(123400);
    expect(parsed.resumo.cotista.total_centavos).toBe(61700);
  });

  it("mantém no contrato o saldo individual retornado pelo motor de conciliação", () => {
    const result = parseApiResponse("balanco", {
      meses: ["2026-10"], lancamentos: [], cotistas: [],
      conciliacao: { status: "PRELIMINAR", avisos: [],
        custoTotalCentavos: 100000, devidoCentavos: 50000,
        pagoPessoalCentavos: 25000, saldoPessoalCentavos: -25000,
        aporteCentavos: 0, posicaoHoldingCentavos: null },
    }) as { conciliacao: { saldoPessoalCentavos: number; status: string } };
    expect(result.conciliacao.saldoPessoalCentavos).toBe(-25000);
    expect(result.conciliacao.status).toBe("PRELIMINAR");
  });

  it("ticket de combustível e viagem usa categoria e IDs únicos, nunca taxa aeroportuária", () => {
    const data = calcularIndicadoresViagemCombustivel([
      { id: "f1", categoria: "COMBUSTÍVEIS", suaParteCentavos: 20000 },
      { id: "f1", categoria: "COMBUSTÍVEIS", suaParteCentavos: 10000 },
      { id: "f2", categoria: "COMBUSTÍVEIS", suaParteCentavos: 10000 },
      { id: "v1", categoria: "DESPESAS DE VIAGEM", suaParteCentavos: 12000 },
      { id: "t1", categoria: "TAXAS AEROPORTUÁRIAS", suaParteCentavos: 9000 },
    ]);
    expect(data.combustivel).toEqual({ totalCentavos: 40000, quantidade: 2, ticketMedioCentavos: 20000 });
    expect(data.viagens).toEqual({ totalCentavos: 12000, quantidade: 1, ticketMedioCentavos: 12000 });
  });
});
