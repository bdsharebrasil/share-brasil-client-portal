import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CustosBalanco } from "@/components/portal/CustosBalanco";
import { SimuladorCustosVoo } from "@/components/portal/SimuladorCustosVoo";
import { AeronaveSelecionadaProvider } from "@/lib/aeronave-selecionada";
import { api } from "@/lib/api";
import { parseApiResponse } from "@/lib/api-schemas";
import { centavos } from "@/lib/format";
import type { CustosPortal, EstimativaVooIndividual } from "@/lib/custos-portal";
import type { ReactNode } from "react";

vi.mock("motion-components/motion-chart", () => ({}));
vi.mock("motion-components/motion-pie", () => ({}));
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
const resultado: EstimativaVooIndividual = {
  total_centavos: 30000,
  distancia_nm: 100,
  tempo_voo_minutos: 120,
  ida_e_volta: true,
  aviso: null,
  modelo_estimativa: "voo_individual",
  inclui_estrutura_fixa_mensal: false,
  componentes: {
    combustivel_centavos: 20000,
    manutencao_reservas_centavos: 6000,
    taxas_centavos: 4000,
    pernoite_centavos: 0,
  },
  componentes_disponiveis: {
    combustivel: true,
    manutencao_reservas: true,
    taxas: true,
    pernoite: true,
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
        onChange={(e) => onChange({ code: e.target.value, label: e.target.value })}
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
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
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
  it("separa o total da aeronave da cota e alterna a paleta dos gráficos", async () => {
    vi.mocked(api).mockResolvedValue(custos);
    render(<CustosBalanco aeronaveId="aeronave-a" meses={["2026-10"]} money={centavos} />, {
      wrapper,
    });
    await screen.findByText("CUSTO TOTAL DA AERONAVE");
    expect(screen.getByText("150h 00min")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Visualização dos custos"), {
      target: { value: "cotista" },
    });
    expect(screen.getByText("CUSTO ATRIBUÍDO À SUA COTA")).toBeInTheDocument();
    expect(screen.getByText("120h 00min")).toBeInTheDocument();
    expect(document.querySelector("motion-pie")).toHaveAttribute("values", "600.00");
    expect(document.querySelector("motion-pie")).toHaveAttribute("labels", "Fixos");
    expect(document.querySelector("motion-chart")).toHaveAttribute("values", "600.00, 600.00");
    expect(document.querySelector("motion-chart")).toHaveAttribute("series", "Fixos");
    const ocean = screen.getByRole("button", { name: "Ocean" });
    fireEvent.click(ocean);
    expect(ocean).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Default" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    const bloco = document.querySelector<HTMLElement>("#themed")!;
    expect(bloco.style.getPropertyValue("--mc-chart-1")).toBe("#0369a1");
    fireEvent.click(screen.getByRole("button", { name: "Default" }));
    expect(bloco.style.getPropertyValue("--mc-chart-1")).toBe("");
    expect(vi.mocked(api).mock.calls[0]![0]).toContain("aeronave_id=aeronave-a");
  });

  it("estima ida e volta de uma rota sem pedir horas anuais nem quantidade de cotas", async () => {
    vi.mocked(api).mockImplementation(async (path) =>
      path === "simulador/voo" ? resultado : custos,
    );
    render(<SimuladorCustosVoo CampoAerodromo={Campo as never} />, { wrapper });
    expect(screen.getByText("Quanto custaria essa viagem?")).toBeInTheDocument();
    expect(screen.queryByLabelText("Horas anuais planejadas")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Origem"), {
      target: { value: "SBCY" },
    });
    fireEvent.change(screen.getByLabelText("Destino"), {
      target: { value: "SBSI" },
    });
    await screen.findByText("Estimativa do voo completo");
    expect(screen.getByText(/R\$\s*300,00/)).toBeInTheDocument();
    const chamada = vi.mocked(api).mock.calls.find(([path]) => path === "simulador/voo")!;
    const payload = JSON.parse(chamada[1]!.body as string);
    expect(payload).toMatchObject({
      aeronave_id: "aeronave-a",
      origem: "SBCY",
      destino: "SBSI",
      ida_e_volta: true,
      dias_fora: 0,
    });
    expect(payload).not.toHaveProperty("horas_ano");
    expect(payload).not.toHaveProperty("incluir_estrutura");
    expect(payload).not.toHaveProperty("quantidade_cotas");

    fireEvent.change(screen.getByLabelText("Destino"), {
      target: { value: "SBCY" },
    });
    await waitFor(() =>
      expect(screen.queryByText("Estimativa do voo completo")).not.toBeInTheDocument(),
    );
    expect(screen.getByText(/Escolha aeródromos diferentes/)).toBeInTheDocument();
  });

  it("diferencia campos ausentes de valor zero e rejeita indicadores inválidos da API", () => {
    expect(parseApiResponse("financeiro/custos?meses=2026-10", custos)).toMatchObject({
      resumo: custos.resumo,
    });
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
