import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Gauge,
  Plane,
  RefreshCw,
  TrendingUp,
  Wrench,
} from "lucide-react";
import { Empty, PageHeader, Skeleton } from "@/components/portal/ui";
import { mensagemErro } from "@/lib/api";
import { hojeBrasilia } from "@/lib/clock";
import { data as formatData, mesLabel } from "@/lib/format";
import { useAeronaveSelecionada } from "@/lib/aeronave-selecionada";
import { useAeronaveDashboard, useManutencao } from "@/lib/queries";
import type { ManutencaoRegistro } from "@/lib/portal-types";

export const Route = createFileRoute("/_portal/manutencao")({
  head: () => ({
    meta: [
      { title: "Manutenção · Portal Cliente Share Brasil" },
      {
        name: "description",
        content: "Acompanhe a próxima revisão e o histórico de manutenção da sua aeronave.",
      },
      { property: "og:title", content: "Manutenção · Portal Cliente Share Brasil" },
      {
        property: "og:description",
        content: "Acompanhe a próxima revisão e o histórico de manutenção da sua aeronave.",
      },
    ],
  }),
  component: Manutencao,
});

function horas(value: number | null | undefined) {
  if (value == null || !Number.isFinite(Number(value))) return "—";
  return Number(value).toLocaleString("pt-BR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

function tituloMes(ano: number, mes: number) {
  return mesLabel(`${ano}-${String(mes).padStart(2, "0")}`, true);
}

function mesSomado(base: string, meses: number) {
  const [ano = 2000, mes = 1] = base.split("-").map(Number);
  const data = new Date(Date.UTC(ano, mes - 1 + meses, 1, 12));
  return `${data.getUTCFullYear()}-${String(data.getUTCMonth() + 1).padStart(2, "0")}`;
}

function PrevisaoRevisao({
  aeronaveId,
  horasAtual,
  horasRestantes,
  vencida,
}: {
  aeronaveId: string;
  horasAtual: number;
  horasRestantes: number;
  vencida: boolean;
}) {
  const hoje = hojeBrasilia();
  const ano = Number(hoje.slice(0, 4));
  const mesAtual = Number(hoje.slice(5, 7));
  const dashboard = useAeronaveDashboard(aeronaveId, ano);
  const ritmo = dashboard.data ? dashboard.data.estatisticas.horas / Math.max(1, mesAtual) : 0;
  const meses = ritmo > 0 ? Math.max(1, Math.ceil(horasRestantes / ritmo)) : 0;
  const mesRevisao = meses > 0 && meses <= 6 ? mesSomado(hoje, meses) : null;

  return (
    <section className="manutencao-previsao panel space-y-5 p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
          <TrendingUp className="size-5" />
        </span>
        <div>
          <p className="eyebrow">Previsão</p>
          <h2 className="text-base font-semibold">Quando a próxima revisão deve acontecer</h2>
        </div>
      </div>

      {dashboard.isLoading ? (
        <Skeleton className="h-32" />
      ) : vencida ? (
        <p className="text-sm text-muted-foreground">
          A revisão já está vencida. A previsão de data só é exibida após a programação da próxima
          revisão.
        </p>
      ) : ritmo <= 0 ? (
        <p className="text-sm text-muted-foreground">
          Ainda não há horas registradas em {ano} para estimar o ritmo de voo da aeronave.
        </p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-border bg-surface/70 p-4">
              <p className="text-xs text-muted-foreground">Ritmo médio no ano</p>
              <p className="num mt-1 text-lg font-semibold">{horas(ritmo)} h/mês</p>
            </div>
            <div className="rounded-xl border border-border bg-surface/70 p-4">
              <p className="text-xs text-muted-foreground">Revisão prevista para</p>
              <p className="mt-1 text-lg font-semibold capitalize">
                {mesRevisao ? mesLabel(mesRevisao, true) : "Após 6 meses"}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-surface/70 p-4">
              <p className="text-xs text-muted-foreground">Prazo estimado</p>
              <p className="num mt-1 text-lg font-semibold">
                {meses} {meses === 1 ? "mês" : "meses"}
              </p>
            </div>
          </div>

          <ol className="divide-y divide-border overflow-hidden rounded-xl border border-border">
            {Array.from({ length: meses }, (_, index) => index + 1).map((n) => {
              const mes = mesSomado(hoje, n);
              return (
                <li
                  key={n}
                  className={`grid grid-cols-[1fr_auto] gap-3 px-4 py-3 text-sm sm:grid-cols-[minmax(0,1fr)_auto_auto] ${n === meses ? "bg-primary/5 font-semibold" : ""}`}
                >
                  <span className="capitalize">
                    {mesLabel(mes, true)}
                    {n === meses && <span className="ml-2 text-xs text-primary">Revisão</span>}
                  </span>
                  <span className="num text-muted-foreground sm:text-right">
                    Horímetro ~{horas(horasAtual + ritmo * n)} h
                  </span>
                  <span className="num hidden text-muted-foreground sm:block sm:text-right">
                    +{horas(ritmo * n)} h no período
                  </span>
                </li>
              );
            })}
          </ol>
        </>
      )}

      <p className="text-xs text-muted-foreground">
        Estimativa pelo ritmo de horas do ano. O portal ainda não recebe valores de custo de
        manutenção, então esta previsão mostra prazo e horas, sem valor.
      </p>
    </section>
  );
}

function Manutencao() {
  const { data: info, isLoading, isError, error, refetch, isFetching } = useManutencao();
  const { aeronaveId } = useAeronaveSelecionada();
  const aeronaves = info?.aeronaves ?? [];
  const aeronave = aeronaves.find((item) => item.aeronave_id === aeronaveId) ?? aeronaves[0];
  const manutencoes = useMemo(
    () => (info?.manutencoes ?? []).filter((item) => item.aeronave_id === aeronave?.aeronave_id),
    [info?.manutencoes, aeronave?.aeronave_id],
  );
  const emAndamento = manutencoes.filter((item) =>
    ["in_progress", "em_andamento"].includes(String(item.status).toLowerCase()),
  );
  const concluidas = manutencoes.filter((item) =>
    ["completed", "concluida", "concluido"].includes(String(item.status).toLowerCase()),
  );
  const historico = useMemo(() => {
    const grupos = new Map<string, { ano: number; mes: number; itens: ManutencaoRegistro[] }>();
    for (const item of concluidas) {
      const ano = Number(item.ano);
      const mes = Number(item.mes);
      const chave = `${ano}-${String(mes).padStart(2, "0")}`;
      const grupo = grupos.get(chave) ?? { ano, mes, itens: [] };
      grupo.itens.push(item);
      grupos.set(chave, grupo);
    }
    return [...grupos.values()].sort((a, b) => b.ano - a.ano || b.mes - a.mes);
  }, [concluidas]);
  const atual = aeronave?.horas_atual == null ? null : Number(aeronave.horas_atual);
  const proxima =
    aeronave?.proxima_revisao_horas == null || Number(aeronave.proxima_revisao_horas) <= 0
      ? null
      : Number(aeronave.proxima_revisao_horas);
  const restantes =
    aeronave?.horas_restantes == null
      ? atual != null && proxima != null
        ? proxima - atual
        : null
      : Number(aeronave.horas_restantes);
  const vencida = restantes != null && restantes <= 0;

  return (
    <div className="animate-rise manutencao-page">
      <PageHeader
        eyebrow="Aeronavegabilidade"
        title="Manutenção e CTM"
        description="Acompanhe o horímetro, as próximas revisões e os registros do Controle Técnico de Manutenção da sua aeronave."
      />
      <div className="manutencao-conteudo space-y-5 px-4 pb-8 sm:px-8">
        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-48" />
            <Skeleton className="h-28" />
            <Skeleton className="h-48" />
          </div>
        ) : isError ? (
          <section className="panel flex flex-col items-center gap-3 p-8 text-center">
            <AlertTriangle className="size-6 text-warning" />
            <div>
              <h2 className="text-sm font-semibold">Não foi possível carregar a manutenção</h2>
              <p className="mt-1 text-sm text-muted-foreground">{mensagemErro(error)}</p>
            </div>
            <button
              onClick={() => void refetch()}
              className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2 text-sm font-medium hover:bg-surface-2"
            >
              <RefreshCw className={`size-4 ${isFetching ? "animate-spin" : ""}`} /> Tentar
              novamente
            </button>
          </section>
        ) : aeronaves.length === 0 ? (
          <section className="panel">
            <Empty
              icon={Plane}
              title="Nenhuma aeronave vinculada"
              text="Não encontramos uma aeronave ativa vinculada à sua participação."
            />
          </section>
        ) : (
          <>
            <section
              className={`manutencao-hero panel relative overflow-hidden p-5 sm:p-7 ${vencida && !emAndamento.length ? "border-destructive/30" : ""}`}
            >
              <div className="absolute right-0 top-0 h-40 w-40 rounded-full bg-primary/5 blur-3xl" />
              <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                      <Wrench className="size-3.5" /> Próxima revisão
                    </span>
                    {aeronave?.matricula_registro && (
                      <span className="min-w-0 break-words text-xs text-muted-foreground [overflow-wrap:anywhere]">
                        {aeronave.matricula_registro}
                      </span>
                    )}
                  </div>
                  <h2 className="mt-4 min-w-0 break-words text-xl font-semibold [overflow-wrap:anywhere] sm:text-2xl">
                    {[aeronave?.fabricante, aeronave?.modelo].filter(Boolean).join(" ") ||
                      "Sua aeronave"}
                  </h2>
                  <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
                    <span className="inline-flex items-center gap-2">
                      <Gauge className="size-4" /> Horímetro atual:{" "}
                      <strong className="font-semibold text-foreground">
                        {atual == null ? "—" : `${horas(atual)} h`}
                      </strong>
                    </span>
                    <span className="inline-flex items-center gap-2">
                      <Clock3 className="size-4" /> Revisão programada:{" "}
                      <strong className="font-semibold text-foreground">
                        {proxima == null ? "Não informada" : `${horas(proxima)} h`}
                      </strong>
                    </span>
                  </div>
                </div>
                <div
                  className={`rounded-2xl border p-5 text-center sm:min-w-64 ${emAndamento.length ? "border-warning/30 bg-warning/5" : vencida ? "border-destructive/25 bg-destructive/5" : "border-border bg-surface/70"}`}
                >
                  {emAndamento.length ? (
                    <>
                      <p className="eyebrow text-warning">AERONAVE EM MANUTENÇÃO</p>
                      <p className="mt-2 text-lg font-semibold">Serviço em andamento</p>
                    </>
                  ) : restantes == null ? (
                    <>
                      <p className="eyebrow">PRÓXIMA REVISÃO</p>
                      <p className="mt-2 text-lg font-semibold">Sem previsão cadastrada</p>
                    </>
                  ) : vencida ? (
                    <>
                      <p className="eyebrow text-destructive">ATENÇÃO</p>
                      <p className="num mt-2 text-2xl font-bold text-destructive">
                        Revisão vencida
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Ultrapassou {horas(Math.abs(restantes))} horas do limite
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="eyebrow">FALTAM</p>
                      <p className="num mt-1 text-3xl font-bold text-primary sm:text-4xl">
                        {horas(restantes)} <span className="text-base font-semibold">HORAS</span>
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        para o início da revisão programada
                      </p>
                    </>
                  )}
                </div>
              </div>
            </section>

            {emAndamento.length > 0 && (
              <section className="manutencao-em-andamento panel overflow-hidden">
                <div className="flex items-center gap-3 border-b border-border px-5 py-4">
                  <span className="grid size-10 place-items-center rounded-xl bg-warning/10 text-warning">
                    <Wrench className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="eyebrow text-warning">Status atual</p>
                    <h2 className="text-base font-semibold">Aeronave em manutenção</h2>
                  </div>
                  <span className="rounded-full bg-warning/12 px-3 py-1 text-xs font-semibold text-warning">
                    Em andamento
                  </span>
                </div>
                <div className="divide-y divide-border">
                  {emAndamento.map((item) => (
                    <article
                      key={item.id}
                      className="grid gap-4 px-5 py-4 sm:grid-cols-[1fr_auto] sm:items-start"
                    >
                      <div className="min-w-0">
                        <h3 className="min-w-0 break-words font-semibold [overflow-wrap:anywhere]">
                          {item.objetivo || item.descricao || "Serviço de manutenção"}
                        </h3>
                        {item.descricao && item.objetivo && (
                          <p className="mt-1 min-w-0 break-words text-sm text-muted-foreground [overflow-wrap:anywhere]">
                            {item.descricao}
                          </p>
                        )}
                        <p className="mt-2 min-w-0 break-words text-xs text-muted-foreground [overflow-wrap:anywhere]">
                          {item.numero ? `Registro ${item.numero} · ` : ""}
                          {item.tipo_manutencao}
                        </p>
                      </div>
                      <div className="text-sm text-muted-foreground sm:text-right">
                        <p>
                          Entrada:{" "}
                          <span className="font-medium text-foreground">
                            {formatData(item.data_entrada)}
                          </span>
                        </p>
                        {item.horas_celula_entrada != null && (
                          <p className="mt-1">
                            Horímetro na entrada:{" "}
                            <span className="font-medium text-foreground">
                              {horas(item.horas_celula_entrada)} h
                            </span>
                          </p>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}

            {aeronave && atual != null && restantes != null && (
              <PrevisaoRevisao
                aeronaveId={aeronave.aeronave_id}
                horasAtual={atual}
                horasRestantes={restantes}
                vencida={vencida}
              />
            )}

            <section className="manutencao-historico panel overflow-hidden">
              <div className="flex flex-col items-start gap-1 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <CalendarDays className="size-4 shrink-0 text-primary" />
                  <h2 className="min-w-0 break-words text-sm font-semibold [overflow-wrap:anywhere]">
                    Histórico de revisões concluídas
                  </h2>
                </div>
                <span className="min-w-0 break-words text-xs text-muted-foreground [overflow-wrap:anywhere]">
                  {concluidas.length} registro(s)
                </span>
              </div>
              {historico.length === 0 ? (
                <Empty
                  icon={CheckCircle2}
                  title="Ainda não há revisões concluídas"
                  text="Quando uma revisão for finalizada, ela aparecerá aqui agrupada por mês e ano."
                />
              ) : (
                <div className="divide-y divide-border">
                  {historico.map((grupo) => (
                    <div key={`${grupo.ano}-${grupo.mes}`}>
                      <h3 className="bg-surface/60 px-5 py-3 text-xs font-semibold capitalize text-muted-foreground">
                        {tituloMes(grupo.ano, grupo.mes)}
                      </h3>
                      <div className="divide-y divide-border">
                        {grupo.itens.map((item) => (
                          <article
                            key={item.id}
                            className="grid gap-3 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <CheckCircle2 className="size-4 shrink-0 text-success" />
                                <h4 className="min-w-0 break-words font-medium [overflow-wrap:anywhere]">
                                  {item.objetivo || item.descricao || "Revisão concluída"}
                                </h4>
                                {item.numero && (
                                  <span className="min-w-0 break-words text-xs text-muted-foreground [overflow-wrap:anywhere]">
                                    · {item.numero}
                                  </span>
                                )}
                              </div>
                              {item.descricao && item.objetivo && (
                                <p className="mt-1 min-w-0 break-words pl-6 text-sm text-muted-foreground [overflow-wrap:anywhere]">
                                  {item.descricao}
                                </p>
                              )}
                              <p className="mt-1 min-w-0 break-words pl-6 text-xs capitalize text-muted-foreground [overflow-wrap:anywhere]">
                                {item.tipo_manutencao}
                                {item.matricula_registro ? ` · ${item.matricula_registro}` : ""}
                              </p>
                            </div>
                            <div className="text-xs text-muted-foreground sm:text-right">
                              <p>
                                {formatData(item.data_entrada)}
                                {item.data_saida ? ` — ${formatData(item.data_saida)}` : ""}
                              </p>
                              {item.horas_celula_entrada != null && (
                                <p className="mt-1">
                                  Horímetro: {horas(item.horas_celula_entrada)} h
                                  {item.horas_celula_saida != null
                                    ? ` → ${horas(item.horas_celula_saida)} h`
                                    : ""}
                                </p>
                              )}
                            </div>
                          </article>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
