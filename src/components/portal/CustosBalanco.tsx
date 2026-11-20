import { useState } from "react";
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

const GRUPOS: Array<{ id: GrupoCusto; nome: string; cor: string }> = [
  { id: "fixos", nome: "Fixos", cor: "#d8b976" },
  { id: "variaveis", nome: "Variáveis", cor: "#739db4" },
  { id: "reservas", nome: "Reserva", cor: "#87b59e" },
  { id: "extras", nome: "Extras", cor: "#b299bf" },
  { id: "nao_classificados", nome: "Não classificados", cor: "#8b93a0" },
];

export function CustosBalanco({
  aeronaveId,
  meses,
  money,
  hidden,
  onSelectMonth,
}: {
  aeronaveId: string;
  meses: string[];
  money: (value: unknown) => string;
  hidden: boolean;
  onSelectMonth: (mes: string) => void;
}) {
  const [escopo, setEscopo] = useState<"aeronave" | "cotista">("aeronave");
  const [metrica, setMetrica] = useState<"custos" | "horas">("custos");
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
  const grupos = GRUPOS.filter((g) => resumo.grupos[g.id].valor_centavos !== 0);
  let acumulado = 0;
  const cores = grupos.map((g) => {
    const inicio = acumulado;
    acumulado += percentualCusto(
      resumo.grupos[g.id].valor_centavos,
      resumo.total_centavos,
    );
    return `${g.cor} ${inicio}% ${acumulado}%`;
  });
  const maximo = Math.max(
    1,
    ...dados.mensal.map((m) =>
      metrica === "custos" ? m[escopo].total_centavos : (m[escopo].minutos_operacionais ?? 0),
    ),
  );
  const periodo =
    meses.length === 1
      ? mesLabel(meses[0]!, true)
      : `${meses.length} meses selecionados`;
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
      <div className="cp-metrics" aria-label="Custos e denominadores separados por escopo">
        <div className="cp-panel cp-metric">
          <span>CUSTO TOTAL DA AERONAVE</span>
          <strong>{money(dados.resumo.aeronave.total_centavos)}</strong>
          <small>
            {dados.resumo.aeronave.minutos_operacionais == null
              ? "Tempo operacional indisponível"
              : `${duracaoCusto(dados.resumo.aeronave.minutos_operacionais)} AC–COR · ${dados.resumo.aeronave.custo_hora_centavos == null ? "custo/h indisponível" : `${money(dados.resumo.aeronave.custo_hora_centavos)}/h`}`}
          </small>
        </div>
        <div className="cp-panel cp-metric">
          <span>CUSTO ATRIBUÍDO AO COTISTA</span>
          <strong>{money(dados.resumo.cotista.total_centavos)}</strong>
          <small>
            {dados.resumo.cotista.minutos_operacionais == null
              ? "Tempo operacional atribuído indisponível"
              : `${duracaoCusto(dados.resumo.cotista.minutos_operacionais)} AC–COR atribuído · ${dados.resumo.cotista.custo_hora_centavos == null ? "custo/h indisponível" : `${money(dados.resumo.cotista.custo_hora_centavos)}/h`}`}
          </small>
        </div>
        <div className="cp-panel cp-metric">
          <span>
            {escopo === "aeronave"
              ? "DESPESAS DA AERONAVE"
              : "SUA PARTE NAS DESPESAS"}
          </span>
          <strong>{money(resumo.total_centavos)}</strong>
          <small>{periodo} · despesas e reservas registradas</small>
        </div>
        <div className="cp-panel cp-metric">
          <span>
            {escopo === "aeronave" ? "TEMPO DE VOO TOTAL" : "SEU TEMPO DE VOO"}
          </span>
          <strong>{duracaoCusto(resumo.minutos_voo)}</strong>
          <small>
            {resumo.etapas_sem_tempo
              ? `${resumo.etapas_sem_tempo} etapa(s) sem tempo de voo`
              : "Decolagem até pouso · diário de bordo"}
          </small>
        </div>
        <div className="cp-panel cp-metric cp-highlight">
          <span>{escopo === "aeronave" ? "CUSTO/HORA DA AERONAVE" : "CUSTO/HORA ATRIBUÍDO AO COTISTA"}</span>
          <strong>
            {resumo.custo_hora_centavos === null
              ? "—"
              : money(resumo.custo_hora_centavos)}
          </strong>
          <small>
            {resumo.custo_hora_centavos === null
              ? "Exige horas de voo completas no período"
              : "Custo atribuído ÷ horas operacionais AC–COR do mesmo escopo"}
          </small>
        </div>
      </div>
      <div className="cp-charts">
        <div className="cp-panel">
          <div className="cp-panel-heading">
            <h3>
              Evolução de{" "}
              {escopo === "aeronave" ? "toda a aeronave" : "sua cota"}
            </h3>
            <div className="cp-toggle">
              <button
                aria-pressed={metrica === "custos"}
                onClick={() => setMetrica("custos")}
              >
                Custos
              </button>
              <button
                aria-pressed={metrica === "horas"}
                onClick={() => setMetrica("horas")}
              >
                Horas operacionais
              </button>
            </div>
          </div>
          <div
            className="cp-bars"
            role="group"
            aria-label="Evolução mensal dos custos e horas"
          >
            {dados.mensal.map((m) => {
              const valor =
                metrica === "custos"
                  ? m[escopo].total_centavos
                  : (m[escopo].minutos_operacionais ?? 0);
              const label =
                metrica === "custos" ? money(valor) : duracaoCusto(valor);
              return (
                <button
                  key={m.mes}
                  className="cp-bar-column"
                  aria-label={`${mesLabel(m.mes, true)}: ${label}`}
                  aria-pressed={meses.includes(m.mes)}
                  onClick={() => onSelectMonth(m.mes)}
                >
                  <span>
                    {metrica === "custos" && hidden
                      ? "••••"
                      : metrica === "custos"
                        ? new Intl.NumberFormat("pt-BR", {
                            notation: "compact",
                            maximumFractionDigits: 1,
                          }).format(valor / 100)
                        : `${(valor / 60).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} h`}
                  </span>
                  <span className="cp-bar-track">
                    <i
                      style={{ height: `${percentualCusto(valor, maximo)}%` }}
                    />
                  </span>
                  <small>{mesLabel(m.mes)}</small>
                </button>
              );
            })}
          </div>
        </div>
        <div className="cp-panel">
          <h3>Centro de custo · {periodo}</h3>
          <div className="cp-distribution">
            <div
              className="cp-donut"
              style={{
                background: cores.length
                  ? `conic-gradient(${cores.join(",")})`
                  : "var(--cp-border)",
              }}
              role="img"
              aria-label={
                grupos.length
                  ? grupos
                      .map(
                        (g) =>
                          `${g.nome}: ${resumo.grupos[g.id].percentual.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`,
                      )
                      .join("; ")
                  : "Sem despesas no período"
              }
            >
              <span>
                <strong>{resumo.total_centavos ? "100%" : "0%"}</strong>
                <small>distribuído</small>
              </span>
            </div>
            <div className="cp-legend">
              {grupos.map((g) => (
                <div key={g.id}>
                  <span>
                    <i style={{ background: g.cor }} />
                    {g.nome}
                  </span>
                  <strong>
                    {resumo.grupos[g.id].percentual.toLocaleString("pt-BR", {
                      maximumFractionDigits: 1,
                    })}
                    %
                  </strong>
                </div>
              ))}
            </div>
          </div>
          <p className="cp-muted">
            {resumo.grupos.nao_classificados.valor_centavos > 0
              ? "Despesas sem natureza identificada permanecem em Não classificados."
              : "Despesas classificadas pela natureza do custo; reserva identificada separadamente."}
          </p>
        </div>
      </div>
      {(!dados.fontes.custos || !dados.fontes.voos) && (
        <p className="cp-notice">
          Uma das fontes de custos ou diário de bordo está indisponível. Os
          indicadores estão incompletos.
        </p>
      )}
      <p className="cp-muted">
        {escopo === "aeronave"
          ? "Total das parcelas de rateio da aeronave, sem duplicar o valor integral de cada despesa."
          : "Despesas da sua cota e voos atribuídos a você, incluindo empréstimos registrados."}{" "}
        Despesas por data de emissão; horas pelo diário de bordo no mesmo
        período. AC–COR determina o custo/hora; DEP–POU informa tempo de voo.
        TR/VT é compartilhado igualmente entre cotistas ativos; empréstimo
        pertence exclusivamente ao tomador. Estornos e cancelamentos são excluídos.
      </p>
    </section>
  );
}
