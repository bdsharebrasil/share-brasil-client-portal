import { estaPago } from "@/lib/financeiro";
import { usePortalClock } from "@/lib/clock";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  CalendarClock,
  ChevronRight,
  Plane,
  PlaneTakeoff,
  Wallet,
} from "lucide-react";
import { AircraftImage, Empty, Skeleton, StatusBadge } from "@/components/portal/ui";
import { centavos, data, diasAte, hora, horas, mesAtual, saudacao } from "@/lib/format";
import { nomeCliente, useContexto, useFinanceiro, useOverview, usePortalMe } from "@/lib/queries";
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
  const { data: ctx } = useContexto();
  const { data: ov, isLoading: loadOv } = useOverview();
  const { data: fin, isLoading: loadFin } = useFinanceiro(podeFinanceiro);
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
  const proxima = pendentes[0];
  const dias = diasAte(proximoVoo?.data_agendada);

  return (
    <div className="animate-rise">
      {/* Hero */}
      <section className="relative overflow-hidden lg:rounded-t-3xl">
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
        <div className="relative -mb-[13px] -mt-[13px] flex min-h-[225px] flex-col justify-between overflow-hidden rounded-lg border border-[rgba(9,12,14,1)] px-4 pb-6 pt-8 sm:px-8 sm:pt-12">
          <div>
            <p className="text-base text-foreground/80 sm:text-lg">{saudacao()},</p>
            <h1 className="mt-1 max-w-xl text-3xl font-semibold leading-tight sm:text-5xl">
              {nomeCliente(ctx) || <Skeleton className="h-10 w-64" />}
            </h1>
          </div>
          {atual && (
            <div className="mt-8 flex min-w-0 flex-wrap items-end justify-between gap-4">
              <div className="min-w-0 flex-1">
                <p className="eyebrow text-foreground/70">Sua aeronave</p>
                <p className="font-display break-words text-xl font-semibold">{atual.matricula_registro}</p>
                <p className="break-words text-sm text-foreground/75">
                  {[atual.fabricante, atual.modelo].filter(Boolean).join(" ")} ·{" "}
                  {Number(atual.percentual_sociedade).toLocaleString("pt-BR")}% de participação
                </p>
              </div>
              {aeronaves.length > 1 && (
                <div role="group" aria-label="Selecionar aeronave" className="flex max-w-full flex-wrap gap-1.5">
                  {aeronaves.map((a) => (
                    <button
                      key={a.id}
                      onClick={() => setAeronaveId(a.aeronave_id)}
                      aria-pressed={a.aeronave_id === aeronaveId}
                      title={a.matricula_registro}
                      className={`max-w-full whitespace-normal break-words rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${a.aeronave_id === aeronaveId ? "bg-foreground text-background" : "bg-background/60 text-foreground hover:bg-background/80"}`}
                    >
                      {a.matricula_registro}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      <div className="space-y-4 px-4 py-5 sm:space-y-6 sm:px-8 sm:py-8">
        {/* Destaques */}
        <div className="-mt-[21px] mb-[17px] grid min-w-0 gap-4 lg:grid-cols-2">
          {podeFinanceiro && (
            <Link
              to="/financeiro"
              className="panel group flex min-w-0 flex-col gap-4 p-5 transition-colors hover:border-primary/30"
            >
              <div className="flex items-center justify-between">
                <p className="eyebrow">Atenção financeira</p>
                <ArrowUpRight className="size-4 text-muted-foreground transition group-hover:text-primary" />
              </div>
              {loadFin ? (
                <Skeleton className="h-16" />
              ) : (
                <>
                  <div className="flex min-w-0 flex-wrap items-baseline gap-3">
                    <p
                      className={`num text-3xl font-semibold ${resumoFinanceiro.abertoCentavos ? "text-warning" : "text-success"}`}
                    >
                      {centavos(resumoFinanceiro.abertoCentavos)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      em aberto · {resumoFinanceiro.abertas} lançamentos
                    </p>
                  </div>
                  {proxima ? (
                    <div className="panel-inset flex items-center gap-3 p-3">
                      <AlertCircle
                        className={`size-4 shrink-0 ${vencidas.length ? "text-destructive" : "text-warning"}`}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                          {proxima.descricao_despesa || proxima.categoria_nome}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {vencidas.length
                            ? `${vencidas.length} vencida(s)`
                            : `Vence em ${data(proxima.data_vencimento)}`}
                        </p>
                      </div>
                      <p className="num text-sm font-semibold">
                        {centavos(
                          proxima.valor_rateado_centavos - proxima.valor_pago_real_centavos,
                        )}
                      </p>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Nenhuma despesa pendente. Tudo em dia.
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    Lançado neste mês:{" "}
                    <span className="num font-medium text-foreground">
                      {centavos(resumoFinanceiro.mesCentavos)}
                    </span>
                  </p>
                </>
              )}
            </Link>
          )}

          {podeAgendamento && (
            <Link
              to="/agendamento"
              className="panel group flex min-w-0 flex-col gap-4 p-5 transition-colors hover:border-primary/30"
            >
              <div className="flex items-center justify-between">
                <p className="eyebrow">Próximo voo</p>
                <ArrowUpRight className="size-4 text-muted-foreground transition group-hover:text-primary" />
              </div>
              {loadOv ? (
                <Skeleton className="h-16" />
              ) : proximoVoo ? (
                <>
                  <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(48px,auto)_minmax(0,1fr)] items-center gap-2 sm:gap-4">
                    <span className="min-w-0 break-words font-display text-xl font-semibold sm:text-3xl">
                      {proximoVoo.origem}
                    </span>
                    <div className="flex min-w-0 items-center gap-2 text-muted-foreground">
                      <span className="h-px flex-1 bg-border" />
                      <Plane className="size-4 text-primary" />
                      <span className="h-px flex-1 bg-border" />
                    </div>
                    <span className="min-w-0 break-words text-right font-display text-xl font-semibold sm:text-3xl">
                      {proximoVoo.destino}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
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
                  <p className="text-xs text-muted-foreground">
                    {dias === 0 ? "Hoje" : dias === 1 ? "Amanhã" : `Em ${dias} dias`}
                  </p>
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
        </div>

        {/* Acesso rápido */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
          {[
            {
              to: "/agendamento",
              icon: CalendarClock,
              t: "Agendamento",
              d: "Reserve e acompanhe voos",
              feature: "agendamento" as const,
              tile: "rgba(0,0,0,0.04)",
            },
            {
              to: "/financeiro",
              icon: Wallet,
              t: "Financeiro",
              d: "Despesas, balanço e gráficos",
              feature: "financeiro" as const,
              tile: "rgba(0,0,0,0.03)",
            },
          ]
            .filter((c) => podeVer(c.feature))
            .map((c) => (
              <Link
                key={c.to}
                to={c.to}
                className="panel group relative min-w-0 p-4 transition-colors hover:border-primary/30 sm:p-5"
              >
                <span className="absolute right-3 top-3 grid size-7 place-items-center rounded-full border border-[rgba(86,138,31,0.85)] bg-neutral-900 text-white transition group-hover:bg-primary">
                  <ArrowUpRight className="size-3.5" />
                </span>
                <div
                  className="mb-4 grid size-10 place-items-center rounded-xl bg-primary/12 text-primary"
                  style={{ background: c.tile }}
                >
                  <c.icon className="size-5" />
                </div>
                <p className="break-words text-sm font-semibold">{c.t}</p>
                <p className="mt-0.5 break-words text-xs text-muted-foreground">{c.d}</p>
              </Link>
            ))}
        </div>

        {/* Voos recentes */}
        {podeAgendamento && (
          <section
            className="panel overflow-hidden"
            style={{
              borderColor: "rgba(35,56,14,0.43)",
              borderStyle: "inset",
              borderRadius: "21px",
            }}
          >
            <div className="flex items-center justify-between px-5 py-4">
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
              <div className="space-y-2 px-5 pb-5">
                <Skeleton className="h-12" />
                <Skeleton className="h-12" />
              </div>
            ) : voosRecentes.length ? (
                <ul className="divide-y divide-border border-t border-border">
                {voosRecentes.map((v) => (
                  <li
                    key={v.id}
                    className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-5 py-3.5 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,0.7fr)_minmax(0,1fr)]"
                  >
                    <p className="col-span-2 min-w-0 break-words text-sm font-medium sm:col-span-1">
                      {v.aerodromo_partida} <span className="text-muted-foreground">→</span>{" "}
                      {v.aerodromo_chegada}
                    </p>
                    <p className="min-w-0 text-xs text-muted-foreground sm:text-left sm:text-sm">
                      {data(v.data_registro)}
                    </p>
                    <p className="num min-w-0 text-right text-sm sm:text-left">
                      {horas(v.tempo_total || v.tempo_voo)}
                    </p>
                    <p className="num col-span-2 min-w-0 break-words text-xs text-muted-foreground sm:col-span-1 sm:text-right sm:text-sm">{v.matricula_registro}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty icon={PlaneTakeoff} title="Sem voos registrados" />
            )}
          </section>
        )}
      </div>
    </div>
  );
}
