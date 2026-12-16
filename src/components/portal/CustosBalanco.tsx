import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, mensagemErro } from "@/lib/api";
import { mesLabel } from "@/lib/format";
import {
  duracaoCusto,
  percentualCusto,
  type CustosPortal,
  type GrupoCusto,
} from "@/lib/custos-portal";
import "./custos-portal.css";

const PALETAS: Record<string, string[]> = {
  default: [],
  ocean: ["#0369a1", "#0ea5e9", "#14b8a6"],
  sunset: ["#c2410c", "#f59e0b", "#be185d"],
  mono: ["#18181b", "#71717a", "#c4c4cc"],
};

type ElementoMotion = React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> &
  Record<string, string | boolean | undefined>;

declare module "react" {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace JSX {
    interface IntrinsicElements {
      "motion-chart": ElementoMotion;
      "motion-pie": ElementoMotion;
    }
  }
}

export function CustosBalanco({
  aeronaveId,
  meses,
  money,
}: {
  aeronaveId: string;
  meses: string[];
  money: (value: unknown) => string;
}) {
  const [escopo, setEscopo] = useState<"aeronave" | "cotista">("aeronave");
  const [paleta, setPaleta] = useState("default");
  const chartsRef = useRef<HTMLDivElement>(null);
  const chaveMeses = [...meses].sort().join(",");
  const query = useQuery({
    queryKey: ["financeiro-custos", aeronaveId, chaveMeses],
    queryFn: ({ signal }) =>
      api<CustosPortal>(
        `financeiro/custos?${new URLSearchParams({ aeronave_id: aeronaveId, meses: chaveMeses })}`,
        { signal },
      ),
    enabled: Boolean(aeronaveId && chaveMeses),
    retry: false,
    staleTime: 30_000,
  });
  const carregado = Boolean(query.data);
  useEffect(() => {
    void import("motion-components/motion-chart");
    void import("motion-components/motion-pie");
  }, []);
  useEffect(() => {
    const el = chartsRef.current;
    if (!el) return;
    const cores = PALETAS[paleta] ?? [];
    for (let i = 1; i <= 3; i++) {
      if (cores[i - 1]) el.style.setProperty(`--mc-chart-${i}`, cores[i - 1]!);
      else el.style.removeProperty(`--mc-chart-${i}`);
    }
  }, [paleta, carregado]);
  if (!aeronaveId) return null;
  if (query.isLoading)
    return (
      <section className="custos-portal cp-panel" role="status">
        Carregando custos e horas da aeronave…
      </section>
    );
  if (query.error)
    return (
      <section className="custos-portal cp-panel" role="alert">
        <p>{mensagemErro(query.error)}</p>
        <button className="cp-button" onClick={() => void query.refetch()}>
          Tentar novamente
        </button>
      </section>
    );
  if (!query.data) return null;
  const dados = query.data,
    resumo = dados.resumo[escopo];
  const periodo =
    meses.length === 1 ? mesLabel(meses[0]!, true) : `${meses.length} meses selecionados`;
  return (
    <section className="custos-portal" aria-label="Custos e horas do balanço">
      <div className="cp-toolbar">
        <span>
          {dados.vinculo.matricula_registro} · {periodo}
        </span>
        <label>
          Visualização
          <select
            aria-label="Visualização dos custos"
            value={escopo}
            onChange={(e) => setEscopo(e.target.value as typeof escopo)}
          >
            <option value="aeronave">Toda a aeronave</option>
            <option value="cotista">Sua cota</option>
          </select>
        </label>
      </div>
      <div className="cp-metrics" aria-label="Resumo do escopo selecionado">
        <div className="cp-panel cp-metric">
          <span>
            {escopo === "aeronave" ? "CUSTO TOTAL DA AERONAVE" : "CUSTO ATRIBUÍDO À SUA COTA"}
          </span>
          <strong>{money(resumo.total_centavos)}</strong>
          <small>{periodo} · despesas e reservas registradas</small>
        </div>
        <div className="cp-panel cp-metric">
          <span>
            {escopo === "aeronave" ? "HORAS DE VOO DA AERONAVE" : "HORAS DE VOO ATRIBUÍDAS"}
          </span>
          <strong>{duracaoCusto(resumo.minutos_voo)}</strong>
          <small>
            {resumo.etapas_sem_tempo
              ? `${resumo.etapas_sem_tempo} etapa(s) sem tempo de voo`
              : "Decolagem até pouso · diário de bordo"}
          </small>
        </div>
        <div className="cp-panel cp-metric cp-highlight">
          <span>
            {escopo === "aeronave"
              ? "CUSTO POR HORA OPERACIONAL"
              : "CUSTO POR HORA OPERACIONAL DA COTA"}
          </span>
          <strong>
            {resumo.custo_hora_centavos === null ? "—" : money(resumo.custo_hora_centavos)}
          </strong>
          <small>
            {resumo.custo_hora_centavos === null
              ? "Exige horas de voo completas no período"
              : "Custo atribuído ÷ horas operacionais AC–COR do mesmo escopo"}
          </small>
        </div>
      </div>
      <div ref={chartsRef} id="themed" className="themed-charts">
        <div className="palettes" role="group" aria-label="Color palette">
          {Object.keys(PALETAS).map((id) => (
            <button key={id} aria-pressed={paleta === id} onClick={() => setPaleta(id)}>
              {id.charAt(0).toUpperCase() + id.slice(1)}
            </button>
          ))}
        </div>
        <motion-chart
          label="Sales by channel"
          labels="Q1, Q2, Q3, Q4"
          series="Web, Store, Partners"
          values="42, 55, 61, 70; 30, 38, 35, 41; 12, 18, 25, 31"
        />
        <motion-pie
          donut
          label="Sales by channel"
          labels="Web, Store, Partners"
          values="228, 144, 86"
        />
      </div>
      {(!dados.fontes.custos || !dados.fontes.voos) && (
        <p className="cp-notice">
          Uma das fontes de custos ou diário de bordo está indisponível. Os indicadores estão
          incompletos.
        </p>
      )}
    </section>
  );
}
