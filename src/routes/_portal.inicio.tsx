import { estaPago } from "@/lib/financeiro";
import { usePortalClock } from "@/lib/clock";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  Bell,
  Calculator,
  CalendarPlus,
  ChevronRight,
  FileText,
  Plane,
  PlaneTakeoff,
  Wrench,
} from "lucide-react";
import { AircraftImage, Empty, Skeleton, StatusBadge } from "@/components/portal/ui";
import { centavos, data, diasAte, hora, horas, mesAtual, saudacao } from "@/lib/format";
import {
  nomeCliente,
  useContexto,
  useFinanceiro,
  useManutencao,
  useOverview,
  usePortalMe,
} from "@/lib/queries";
import { useAeronaveSelecionada } from "@/lib/aeronave-selecionada";

export const Route = createFileRoute("/_portal/inicio")({
  head: () => ({
    meta: [
      { title: "Início · Portal Cliente Share Brasil" },
      {
        name: "description",
        content: "Resumo da sua cota: próximos voos, pendências financeiras e sua aeronave.",
      },
      { property: "og:title", content: "Início · Portal Cliente Share Brasil" },
      {
        property: "og:description",
        content: "Resumo da sua cota: próximos voos, pendências financeiras e sua aeronave.",
      },
    ],
  }),
  component: Inicio,
});

function Inicio() {
  usePortalClock();
  const { data: identity } = usePortalMe();
  const user = identity?.user;
  const podeVer = (feature: "agendamento" | "financeiro" | "aeronave" | "manutencao") =>
    !user?.principal_id || user.permissoes == null || user.permissoes.includes(feature);
  const podeFinanceiro = podeVer("financeiro");
  const podeAgendamento = podeVer("agendamento");
  const podeAeronave = podeVer("aeronave");
  const podeManutencao = podeVer("manutencao");
  const { data: ctx } = useContexto();
  const { data: ov, isLoading: loadOv } = useOverview();
  const { data: fin, isLoading: loadFin } = useFinanceiro(podeFinanceiro);
  const manutencao = useManutencao(podeManutencao);
  const { aeronaves: todas, aeronave: atual, aeronaveId, setAeronaveId } = useAeronaveSelecionada();
  const aeronaves = podeAeronave ? todas : [];
  const matricula = atual?.matricula_registro ?? null;
  const proximoVoo =
    ov?.proximoVoo && ov.proximoVoo.matricula_registro === matricula ? ov.proximoVoo : null;
  const voosRecentes = (ov?.voosRecentes ?? []).filter((v) => v.matricula_registro === matricula);

  const despesasAtuais = useMemo(() => {
    const todas = fin?.despesas ?? [];
    return aeronaveId ? todas.filter((d) => d.aeronave_id === aeronaveId) : todas;
  }, [fin, aeronaveId]);

  const pendentes = useMemo(
    () =>
      despesasAtuais
        .filter((d) => !estaPago(d.status))
        .sort((a, b) =>
          String(a.data_vencimento || "9").localeCompare(String(b.data_vencimento || "9")),
        ),
    [despesasAtuais],
  );
  const resumoFinanceiro = useMemo(() => {
    const mes = mesAtual();
    const mesCentavos = despesasAtuais
      .filter((d) => d.data_emissao?.slice(0, 7) === mes)
      .reduce((soma, d) => soma + d.valor_rateado_centavos, 0);
    const abertoCentavos = pendentes.reduce(
      (soma, d) => soma + Math.max(0, d.valor_rateado_centavos - d.valor_pago_real_centavos),
      0,
    );
    return { abertoCentavos, abertas: pendentes.length, mesCentavos };
  }, [despesasAtuais, pendentes]);
  const vencidas = pendentes.filter((d) => (diasAte(d.data_vencimento) ?? 1) < 0);
  const valorVencidoCentavos = vencidas.reduce(
    (total, despesa) =>
      total + Math.max(0, despesa.valor_rateado_centavos - despesa.valor_pago_real_centavos),
    0,
  );
  const aeronaveManutencao = manutencao.data?.aeronaves.find(
    (item) => item.aeronave_id === aeronaveId,
  );
  const manutencaoEmAndamento = manutencao.data?.manutencoes.some(
    (item) =>
      item.aeronave_id === aeronaveId &&
      ["in_progress", "em_andamento"].includes(String(item.status).toLowerCase()),
  );
  const proxima = pendentes[0];
  const lancamentosRecentes = [...despesasAtuais]
    .sort((a, b) => String(b.data_emissao ?? "").localeCompare(String(a.data_emissao ?? "")))
    .slice(0, 5);
  const dias = diasAte(proximoVoo?.data_agendada);

  const gold = "text-primary";
  const cardCls =
    "panel group flex min-w-0 flex-col gap-3 p-4 transition-colors hover:border-primary/40 bg-gradient-to-br from-card to-background";

  return (
    <div className="animate-rise space-y-4 px-4 py-5 sm:px-8 sm:py-8 lg:px-6 lg:py-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="eyebrow text-primary/80">Portal do cliente</p>
          <h1 className="mt-1 break-words text-2xl font-semibold leading-tight sm:text-3xl">
            {saudacao()},{" "}
            {nomeCliente(ctx) || <Skeleton className="inline-block h-7 w-48 align-middle" />}
          </h1>
        </div>
        {aeronaves.length > 1 && (
          <div
            role="group"
            aria-label="Selecionar aeronave"
            className="flex max-w-full flex-wrap items-center gap-2"
          >
            {aeronaves.map((a) => (
              <button
                key={a.id}
                onClick={() => setAeronaveId(a.aeronave_id)}
                aria-pressed={a.aeronave_id === aeronaveId}
                title={a.matricula_registro ?? undefined}
                className={`max-w-full whitespace-normal break-words rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${a.aeronave_id === aeronaveId ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card/60 text-foreground hover:border-primary/40"}`}
              >
                {a.matricula_registro}
              </button>
            ))}
          </div>
        )}
      </header>

      <div className="portal-home-overview grid min-w-0 gap-3 lg:grid-cols-3">
        <section className="portal-home-aircraft-card panel relative min-w-0 overflow-hidden">
          <div className="absolute inset-0">
            <AircraftImage
              key={atual?.aeronave_id ?? "x"}
              url={atual?.url_imagem}
              alt={atual?.matricula_registro ?? "Aeronave"}
              className="h-full w-full object-[70%_50%]"
            />
            <div className="absolute inset-0" style={{ background: "var(--gradient-hero-side)" }} />
            <div className="absolute inset-0" style={{ background: "var(--gradient-hero-fade)" }} />
          </div>
          <div className="relative flex h-full min-h-[190px] flex-col justify-between gap-6 p-4">
            <p className="eyebrow text-foreground/70">Sua aeronave</p>
            {atual ? (
              <div className="min-w-0">
                <p className={`font-display break-words text-2xl font-semibold ${gold}`}>
                  {atual.matricula_registro}
                </p>
                <p className="break-words text-sm text-foreground/80">
                  {[atual.fabricante, atual.modelo].filter(Boolean).join(" ")}
                </p>
                <p className="mt-2 inline-block rounded-full border border-primary/30 bg-background/60 px-2.5 py-1 text-xs">
                  {Number(atual.percentual_sociedade).toLocaleString("pt-BR")}% de participação
                </p>
              </div>
            ) : (
              <Skeleton className="h-16" />
            )}
          </div>
        </section>

        {podeAgendamento && (
          <Link to="/agendamento" className={`${cardCls} portal-home-flight-card`}>
            <div className="flex items-center justify-between">
              <p className="eyebrow">Próximo voo</p>
              <ArrowUpRight className="size-4 text-muted-foreground transition group-hover:text-primary" />
            </div>
            {loadOv ? (
              <Skeleton className="h-16" />
            ) : proximoVoo ? (
              <>
                <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(48px,auto)_minmax(0,1fr)] items-center gap-2">
                  <span className="min-w-0 break-words font-display text-xl font-semibold">
                    {proximoVoo.origem}
                  </span>
                  <div className="flex min-w-0 items-center gap-2 text-muted-foreground">
                    <span className="h-px flex-1 bg-border" />
                    <Plane className="size-4 text-primary" />
                    <span className="h-px flex-1 bg-border" />
                  </div>
                  <span className="min-w-0 break-words text-right font-display text-xl font-semibold">
                    {proximoVoo.destino}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span>
                    {data(proximoVoo.data_agendada, {
                      weekday: "short",
                      day: "2-digit",
                      month: "short",
                    })}
                  </span>
                  <span>{hora(proximoVoo.horario_previsto_agendamento)}</span>
                  <span className="min-w-0 break-words">{proximoVoo.matricula_registro}</span>
                  <StatusBadge status={proximoVoo.status} />
                </div>
                {dias != null && (
                  <p className={`mt-auto text-xs font-medium ${gold}`}>
                    {dias === 0 ? "Hoje" : dias === 1 ? "Amanhã" : `Em ${dias} dias`}
                  </p>
                )}
              </>
            ) : (
              <div className="flex flex-1 items-center justify-between gap-4">
                <p className="text-sm text-muted-foreground">
                  Nenhum voo agendado para os próximos dias.
                </p>
                <span className="shrink-0 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground">
                  Agendar
                </span>
              </div>
            )}
          </Link>
        )}

        {podeFinanceiro && (
          <Link to="/financeiro" className={`${cardCls} portal-home-finance-card`}>
            <div className="flex items-center justify-between">
              <p className="eyebrow">Atenção financeira</p>
              <ArrowUpRight className="size-4 text-muted-foreground transition group-hover:text-primary" />
            </div>
            {loadFin ? (
              <Skeleton className="h-16" />
            ) : (
              <>
                <div className="flex min-w-0 flex-wrap items-baseline gap-x-3">
                  <p
                    className={`num text-2xl font-semibold ${resumoFinanceiro.abertoCentavos ? "text-warning" : "text-success"}`}
                  >
                    {centavos(resumoFinanceiro.abertoCentavos)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    em aberto · {resumoFinanceiro.abertas} lançamentos
                  </p>
                </div>
                {proxima ? (
                  <div className="panel-inset flex items-center gap-2 p-2">
                    <AlertCircle
                      className={`size-4 shrink-0 ${vencidas.length ? "text-destructive" : "text-warning"}`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium">
                        {proxima.descricao_despesa || proxima.categoria_nome}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {vencidas.length
                          ? `${vencidas.length} vencida(s) · ${centavos(valorVencidoCentavos)}`
                          : `Vence em ${data(proxima.data_vencimento)}`}
                      </p>
                    </div>
                    <p className="num text-xs font-semibold">
                      {centavos(proxima.valor_rateado_centavos - proxima.valor_pago_real_centavos)}
                    </p>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Nenhuma despesa pendente. Tudo em dia.
                  </p>
                )}
                <p className="mt-auto text-xs text-muted-foreground">
                  Lançado neste mês:{" "}
                  <span className="num font-medium text-foreground">
                    {centavos(resumoFinanceiro.mesCentavos)}
                  </span>
                </p>
              </>
            )}
          </Link>
        )}
      </div>

      {(podeAgendamento || podeFinanceiro) && (
        <section className="panel overflow-hidden bg-gradient-to-br from-card to-background p-3 sm:p-4">
          <p className="eyebrow px-1 pb-2">Menu rápido</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-5">
            {podeAgendamento && (
              <Link
                to="/agendamento"
                search={{ tab: "agendar" }}
                className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-3 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
              >
                <CalendarPlus className="size-4" /> Agendar voo
              </Link>
            )}
            {podeAgendamento && (
              <Link
                to="/agendamento"
                search={{ tab: "simulador" }}
                className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-surface-2 px-3 py-2.5 text-sm font-semibold text-foreground transition-colors hover:border-primary/40"
              >
                <Calculator className="size-4 text-primary" /> Simular viagem
              </Link>
            )}
            {podeFinanceiro && (
              <Link
                to="/financeiro"
                className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-surface-2 px-3 py-2.5 text-sm font-semibold text-foreground transition-colors hover:border-primary/40"
              >
                <FileText className="size-4 text-primary" /> Lançamentos
              </Link>
            )}
            {podeFinanceiro && (
              <Link
                to="/documentos"
                className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-surface-2 px-3 py-2.5 text-sm font-semibold text-foreground transition-colors hover:border-primary/40"
              >
                <FileText className="size-4 text-primary" /> Documentos
              </Link>
            )}
            {podeAgendamento && (
              <Link
                to="/solicitacoes"
                className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-surface-2 px-3 py-2.5 text-sm font-semibold text-foreground transition-colors hover:border-primary/40"
              >
                <Bell className="size-4 text-primary" /> Solicitações
              </Link>
            )}
          </div>
        </section>
      )}

      {podeManutencao && (
        <Link
          to="/manutencao"
          className="panel flex min-w-0 flex-wrap items-center justify-between gap-3 p-4 transition-colors hover:border-primary/40"
        >
          <div className="flex items-center gap-2.5">
            <Wrench className="size-4 text-primary" />
            <div>
              <h2 className="text-sm font-semibold">Situação da manutenção</h2>
              <p className="text-xs text-muted-foreground">
                {manutencaoEmAndamento ? "Há serviço em andamento" : "Consulte o CTM da aeronave"}
              </p>
            </div>
          </div>
          {manutencao.isLoading ? (
            <Skeleton className="h-8 w-32" />
          ) : aeronaveManutencao ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
              <span className="num text-muted-foreground">
                Horímetro{" "}
                {aeronaveManutencao.horas_atual == null
                  ? "—"
                  : `${aeronaveManutencao.horas_atual} h`}
              </span>
              <span
                className={
                  aeronaveManutencao.horas_restantes != null &&
                  Number(aeronaveManutencao.horas_restantes) <= 0
                    ? "font-semibold text-destructive"
                    : "text-muted-foreground"
                }
              >
                Revisão{" "}
                {aeronaveManutencao.horas_restantes == null
                  ? "sem previsão"
                  : Number(aeronaveManutencao.horas_restantes) <= 0
                    ? "vencida"
                    : `em ${aeronaveManutencao.horas_restantes} h`}
              </span>
            </div>
          ) : (
            <span className="text-xs text-muted-foreground">Sem dados disponíveis</span>
          )}
        </Link>
      )}

      <div className="grid min-w-0 gap-3 lg:grid-cols-[1.2fr_0.8fr]">
        {podeAgendamento && (
          <section className="panel min-w-0 overflow-hidden bg-gradient-to-br from-card to-background">
            <div className="flex items-center justify-between px-4 py-3">
              <div className="flex items-center gap-2.5">
                <PlaneTakeoff className="size-4 text-primary" />
                <h2 className="text-sm font-semibold">Voos recentes</h2>
              </div>
              <Link
                to="/aeronave"
                className="flex items-center gap-1 text-xs font-medium text-primary"
              >
                Ver todos <ChevronRight className="size-3.5" />
              </Link>
            </div>
            {loadOv ? (
              <div className="space-y-2 px-4 pb-4">
                <Skeleton className="h-12" />
                <Skeleton className="h-12" />
              </div>
            ) : voosRecentes.length ? (
              <ul className="divide-y divide-border border-t border-border">
                {voosRecentes.map((v) => (
                  <li
                    key={v.id}
                    className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-4 py-2.5 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,0.7fr)_minmax(0,1fr)]"
                  >
                    <p className="col-span-2 min-w-0 break-words text-sm font-medium sm:col-span-1">
                      {v.aerodromo_partida} <span className="text-primary">→</span>{" "}
                      {v.aerodromo_chegada}
                    </p>
                    <p className="min-w-0 text-xs text-muted-foreground sm:text-sm">
                      {data(v.data_registro)}
                    </p>
                    <p className="num min-w-0 text-right text-sm sm:text-left">
                      {horas(v.tempo_total || v.tempo_voo)}
                    </p>
                    <p className="num col-span-2 min-w-0 break-words text-xs text-muted-foreground sm:col-span-1 sm:text-right sm:text-sm">
                      {v.matricula_registro}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty icon={PlaneTakeoff} title="Sem voos registrados" />
            )}
          </section>
        )}

        {podeFinanceiro && (
          <section className="panel min-w-0 overflow-hidden bg-gradient-to-br from-card to-background">
            <div className="flex items-center justify-between px-4 py-3">
              <div className="flex items-center gap-2.5">
                <FileText className="size-4 text-primary" />
                <h2 className="text-sm font-semibold">Lançamentos recentes</h2>
              </div>
              <Link
                to="/financeiro"
                className="flex items-center gap-1 text-xs font-medium text-primary"
              >
                Ver todos <ChevronRight className="size-3.5" />
              </Link>
            </div>
            {loadFin ? (
              <div className="space-y-2 px-4 pb-4">
                <Skeleton className="h-12" />
                <Skeleton className="h-12" />
              </div>
            ) : lancamentosRecentes.length ? (
              <ul className="divide-y divide-border border-t border-border">
                {lancamentosRecentes.map((lancamento) => {
                  const restante = Math.max(
                    0,
                    lancamento.valor_rateado_centavos - lancamento.valor_pago_real_centavos,
                  );
                  return (
                    <li
                      key={lancamento.id}
                      className="flex min-w-0 items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {lancamento.descricao_despesa ||
                            lancamento.categoria_nome ||
                            "Lançamento"}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {data(lancamento.data_emissao)} · {lancamento.categoria_nome || "Outros"}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="num text-sm font-semibold">
                          {centavos(lancamento.valor_rateado_centavos)}
                        </p>
                        <p className={`text-xs ${restante ? "text-warning" : "text-success"}`}>
                          {restante ? `Em aberto ${centavos(restante)}` : "Pago"}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <Empty icon={FileText} title="Sem lançamentos recentes" />
            )}
          </section>
        )}
      </div>
    </div>
  );
}
