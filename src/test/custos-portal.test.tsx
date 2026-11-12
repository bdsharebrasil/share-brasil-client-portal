import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CustosBalanco } from "@/components/portal/CustosBalanco";
import { SimuladorCustosVoo } from "@/components/portal/SimuladorCustosVoo";
import { AeronaveSelecionadaProvider } from "@/lib/aeronave-selecionada";
import { api } from "@/lib/api";
import { parseApiResponse } from "@/lib/api-schemas";
import { centavos } from "@/lib/format";
import type { CustosPortal, SimulacaoCustos } from "@/lib/custos-portal";
import type { ReactNode } from "react";

vi.mock("@/lib/api", () => ({
  api: vi.fn(),
  mensagemErro: () => "Erro ao carregar os dados",
}));
const resumo = (total: number, minutos: number) => ({
  total_centavos: total,
  minutos_voo: minutos,
  etapas_sem_tempo: 0,
  custo_hora_centavos: minutos ? Math.round((total * 60) / minutos) : null,
  grupos: {
    fixos: { valor_centavos: total, percentual: 100 },
    variaveis: { valor_centavos: 0, percentual: 0 },
    reservas: { valor_centavos: 0, percentual: 0 },
    extras: { valor_centavos: 0, percentual: 0 },
    nao_classificados: { valor_centavos: 0, percentual: 0 },
  },
});
const custos: CustosPortal = {
  aeronave_id: "aeronave-a",
  meses: ["2026-10"],
  resumo: { aeronave: resumo(100000, 9000), cotista: resumo(60000, 7200) },
  mensal: ["2026-09", "2026-10"].map((mes) => ({
    mes,
    aeronave: resumo(100000, 9000),
    cotista: resumo(60000, 7200),
  })),
  fontes: { custos: true, voos: true },
  vinculo: {
    cotista_id: "cota-a",
    percentual_sociedade: 60,
    matricula_registro: "PT-TESTE",
    quantidade_cotas: 2,
  },
  premissas: {
    meses_observados: 12,
    fixo_anual_centavos: 1200000,
    reserva_hora_centavos: 1000,
    taxas_trecho_centavos: 1000,
    viagem_dia_centavos: 1000,
    nao_classificados_centavos: 0,
  },
};
const resultado: SimulacaoCustos = {
  distancia_nm: 100,
  tempo_voo_minutos: 120,
  ida_e_volta: true,
  projecao: {
    curto_prazo_centavos: 15000,
    medio_prazo_centavos: 10000,
    longo_prazo_centavos: 5000,
    total_alocado_centavos: 30000,
    subtotal_conhecido_centavos: 30000,
    custo_hora_centavos: 15000,
    por_passageiro_centavos: 7500,
    fixo_mensal_cotista_centavos: 10000,
    completo: true,
    dias: 1,
    componentes: {
      combustivel_centavos: 10000,
      taxas_centavos: 2000,
      viagem_centavos: 3000,
    },
    meses_base: ["2025-11", "2026-10"],
    meses_observados: 12,
    percentual_participacao: 60,
    cotas_hipoteticas: null,
    passageiros: 4,
    pendencias: [],
    fontes: {
      fixos: "historico",
      taxas: "cadastro_aeronave",
      viagem: "media_por_dia_com_voo",
      reservas: "reserva_historica_por_hora",
    },
  },
};
function Campo({
  label,
  value,
  onChange,
}: {
  label: string;
  value: { code: string; label: string } | null;
  onChange: (v: { code: string; label: string }) => void;
}) {
  return (
    <label>
      {label}
      <select
        aria-label={label}
        value={value?.code ?? ""}
        onChange={(e) =>
          onChange({ code: e.target.value, label: e.target.value })
        }
      >
        <option value="">Escolha</option>
        <option value="SBCY">SBCY</option>
        <option value="SBSI">SBSI</option>
      </select>
    </label>
  );
}
function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <AeronaveSelecionadaProvider
        aeronaves={[
          {
            id: "cota-a",
            aeronave_id: "aeronave-a",
            percentual_sociedade: 60,
            modelo_aeronave: null,
            matricula_registro: "PT-TESTE",
            fabricante: null,
            modelo: null,
            status: "ativa",
            ano: null,
            base: null,
            url_imagem: null,
            tipo_aeronave: "TURBOELICE",
          },
        ]}
      >
        {children}
      </AeronaveSelecionadaProvider>
    </QueryClientProvider>
  );
}
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Custos reais do portal", () => {
  it("separa o total da aeronave da cota e permite selecionar o mês pelo gráfico", async () => {
    vi.mocked(api).mockResolvedValue(custos);
    const selecionar = vi.fn();
    render(
      <CustosBalanco
        aeronaveId="aeronave-a"
        meses={["2026-10"]}
        hidden={false}
        money={centavos}
        onSelectMonth={selecionar}
      />,
      { wrapper },
    );
    await screen.findByText("DESPESAS DA AERONAVE");
    expect(screen.getByText("150h 00min")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Visualização dos custos"), {
      target: { value: "cotista" },
    });
    expect(screen.getByText("SUA PARTE NAS DESPESAS")).toBeInTheDocument();
    expect(screen.getByText("120h 00min")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /setembro de 2026/ }));
    expect(selecionar).toHaveBeenCalledWith("2026-09");
    expect(vi.mocked(api).mock.calls[0]![0]).toContain(
      "aeronave_id=aeronave-a",
    );
  });

  it("usa participação real e descarta o resultado quando as entradas mudam", async () => {
    vi.mocked(api).mockImplementation(async (path) =>
      path === "simulador/voo" ? resultado : custos,
    );
    render(<SimuladorCustosVoo CampoAerodromo={Campo as never} />, { wrapper });
    await screen.findByText("120 horas por cotista");
    fireEvent.change(screen.getByLabelText("Origem"), {
      target: { value: "SBCY" },
    });
    fireEvent.change(screen.getByLabelText("Destino"), {
      target: { value: "SBSI" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Calcular minha simulação/ }),
    );
    await screen.findByText("Curto prazo");
    const chamada = vi
      .mocked(api)
      .mock.calls.find(([path]) => path === "simulador/voo")!;
    expect(JSON.parse(chamada[1]!.body as string)).toMatchObject({
      aeronave_id: "aeronave-a",
      horas_ano: 120,
      incluir_estrutura: true,
    });
    expect(JSON.parse(chamada[1]!.body as string)).not.toHaveProperty(
      "quantidade_cotas",
    );
    fireEvent.change(screen.getByLabelText("Dias de jornada"), {
      target: { value: "3" },
    });
    await waitFor(() =>
      expect(screen.queryByText("Curto prazo")).not.toBeInTheDocument(),
    );
    fireEvent.change(
      screen.getByLabelText("Quantidade de cotas da simulação"),
      { target: { value: "4" } },
    );
    fireEvent.click(
      screen.getByRole("button", { name: /Calcular minha simulação/ }),
    );
    await screen.findByText("Curto prazo");
    const ultimo = vi
      .mocked(api)
      .mock.calls.filter(([path]) => path === "simulador/voo")
      .at(-1)!;
    expect(JSON.parse(ultimo[1]!.body as string)).toMatchObject({
      quantidade_cotas: 4,
      dias_jornada: 3,
    });
  });

  it("diferencia campos ausentes de valor zero e rejeita indicadores inválidos da API", () => {
    expect(
      parseApiResponse("financeiro/custos?meses=2026-10", custos),
    ).toMatchObject({ resumo: custos.resumo });
    expect(() =>
      parseApiResponse("financeiro/custos", {
        ...custos,
        resumo: {
          ...custos.resumo,
          aeronave: { ...custos.resumo.aeronave, total_centavos: 0.1 },
        },
      }),
    ).toThrow();
    expect(() =>
      parseApiResponse("simulador/voo", {
        total_centavos: 100,
        distancia_nm: 1,
        tempo_voo_minutos: 1,
        projecao: {},
      }),
    ).toThrow();
  });
});
