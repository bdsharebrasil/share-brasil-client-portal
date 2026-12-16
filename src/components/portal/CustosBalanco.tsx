import { useEffect, useState } from "react";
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

const NOMES_GRUPOS: Record<GrupoCusto, string> = {
  fixos: "Fixos",
  variaveis: "Variáveis",
  reservas: "Reservas",
  extras: "Extras",
  nao_classificados: "Não classificados",
};
const GRUPOS = Object.keys(NOMES_GRUPOS) as GrupoCusto[];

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
  useEffect(() => {
    void import("motion-components/motion-chart");
    void import("motion-components/motion-pie");
  }, []);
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
  const gruposNoMes = GRUPOS.filter((g) =>
    dados.mensal.some((m) => m[escopo].grupos[g].valor_centavos > 0),
  );
  const fatias = GRUPOS.filter((g) => resumo.grupos[g].valor_centavos > 0);
  const valorReais = (centavos: number) => (centavos / 100).toFixed(2);
  const rotulosMeses = dados.mensal.map((m) => mesLabel(m.mes)).join(", ");
  const seriesMensais = gruposNoMes
    .map((g) => dados.mensal.map((m) => valorReais(m[escopo].grupos[g].valor_centavos)).join(", "))
    .join("; ");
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
      <div className="cp-charts">
        <motion-chart
          label="Custo mensal por natureza"
          labels={rotulosMeses}
          series={gruposNoMes.map((g) => NOMES_GRUPOS[g]).join(", ")}
          values={seriesMensais}
        />
        <motion-pie
          donut
          label="Composição do custo"
          labels={fatias.map((g) => NOMES_GRUPOS[g]).join(", ")}
          values={fatias.map((g) => valorReais(resumo.grupos[g].valor_centavos)).join(", ")}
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
