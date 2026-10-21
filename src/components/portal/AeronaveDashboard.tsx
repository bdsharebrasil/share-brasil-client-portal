import { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  Clock3,
  Compass,
  Fuel,
  Gauge,
  Layers3,
  MapPin,
  Plane,
  PlaneLanding,
  Sparkles,
  Timer,
  TrendingUp,
  Trophy,
  Wallet,
} from "lucide-react";
import { Empty, PageHeader, Skeleton, Tabs, AircraftImage } from "@/components/portal/ui";
import { ApiError, mensagemErro } from "@/lib/api";
import { centavos, data as formatData, horas } from "@/lib/format";
import { useAeronaveDashboard, useContexto } from "@/lib/queries";
import type { AeronaveDashboard, Participacao } from "@/lib/portal-types";
import { Route } from "@/routes/_portal.aeronave";

type Tab = "panorama" | "projecao";
const anoAtual = new Date().getFullYear();
const anos = Array.from({ length: 6 }, (_, index) => anoAtual - index);
const numero = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
const percentual = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

export function AeronaveDashboard() {
  const { tab = "panorama", ano = anoAtual } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: contexto, isLoading: contextoLoading } = useContexto();
  const participacoes = contexto?.participacoes ?? [];
  const [aeronaveSelecionada, setAeronaveSelecionada] = useState("");
  const aeronaveId =
    participacoes.find((item) => item.aeronave_id === aeronaveSelecionada)?.aeronave_id ??
    participacoes[0]?.aeronave_id ??
    "";
  const aeronave = participacoes.find((item) => item.aeronave_id === aeronaveId);
  const { data, isLoading, error, refetch } = useAeronaveDashboard(aeronaveId, ano);
  const setTab = (value: Tab) =>
    void navigate({ search: (previous) => ({ ...previous, tab: value }), replace: true });
  const setAno = (value: number) =>
    void navigate({ search: (previous) => ({ ...previous, ano: value }), replace: true });

  if (contextoLoading && !contexto) return <DashboardLoading />;
  if (!participacoes.length) {
    return (
      <div className="animate-rise">
        <PageHeader
          eyebrow="Operação aérea"
          title="Sua Aeronave"
          description="Sua experiência de voo, em uma leitura clara e pessoal."
        />
        <div className="px-4 pb-6 sm:px-8">
          <section className="panel">
            <Empty
              icon={Plane}
              title="Nenhuma aeronave vinculada"
              text="Não encontramos uma aeronave ativa vinculada à sua participação."
            />
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-rise pb-2">
      <PageHeader
        eyebrow="Operação aérea"
        title="Sua Aeronave"
        description="Uma visão viva da sua operação, da sua cota e do que vem pela frente."
        action={
          <div className="flex flex-wrap gap-2">
            {participacoes.length > 1 && (
              <label className="sr-only" htmlFor="aeronave-select">
                Selecionar aeronave
              </label>
            )}
            {participacoes.length > 1 && (
              <select
                id="aeronave-select"
                value={aeronaveId}
                onChange={(event) => setAeronaveSelecionada(event.target.value)}
                className="h-10 min-w-44 rounded-xl border border-border bg-surface px-3 text-sm font-medium outline-none transition focus:border-primary"
              >
                {participacoes.map((item) => (
                  <option key={item.aeronave_id} value={item.aeronave_id}>
                    {item.matricula_registro || item.modelo || "Aeronave"}
                  </option>
                ))}
              </select>
            )}
            <label className="sr-only" htmlFor="ano-select">
              Selecionar ano
            </label>
            <select
              id="ano-select"
              value={ano}
              onChange={(event) => setAno(Number(event.target.value))}
              className="h-10 rounded-xl border border-border bg-surface px-3 text-sm font-medium outline-none transition focus:border-primary"
            >
              {anos.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>
        }
      />
      <div className="px-4 sm:px-8">
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { value: "panorama", label: "Panorama da operação" },
            { value: "projecao", label: "Projeção de custo" },
          ]}
        />
      </div>
      {error ? (
        <div className="px-4 py-5 sm:px-8 sm:py-6">
          <section className="panel flex flex-col items-center gap-3 p-8 text-center">
            <div className="grid size-12 place-items-center rounded-2xl bg-warning/10 text-warning">
              <Gauge className="size-5" />
            </div>
            <h2 className="font-display text-lg font-semibold">
              Não foi possível carregar os indicadores
            </h2>
            <p className="max-w-md text-sm text-muted-foreground">
              {error instanceof ApiError && error.status === 404
                ? "Esta aeronave não está vinculada ao seu acesso."
                : mensagemErro(error)}
            </p>
            <button
              onClick={() => void refetch()}
              className="rounded-xl border border-border px-4 py-2 text-sm font-semibold transition hover:bg-surface-2"
            >
              Tentar novamente
            </button>
          </section>
        </div>
      ) : isLoading || !data ? (
        <div className="px-4 py-5 sm:px-8 sm:py-6">
          <DashboardLoading />
        </div>
      ) : (
        <div className="space-y-5 px-4 py-5 sm:px-8 sm:py-6">
          <AircraftBanner aircraft={aeronave} data={data} year={ano} />
          {tab === "panorama" ? (
            <Panorama data={data} year={ano} />
          ) : (
            <CostProjection data={data} />
          )}
        </div>
      )}
    </div>
  );
}

function AircraftBanner({
  aircraft,
  data,
  year,
}: {
  aircraft: Participacao | undefined;
  data: AeronaveDashboard;
  year: number;
}) {
  const title =
    [data.aeronave.fabricante, data.aeronave.modelo].filter(Boolean).join(" ") ||
    [aircraft?.fabricante, aircraft?.modelo].filter(Boolean).join(" ") ||
    "Aeronave Share Brasil";
  return (
    <section className="group relative isolate min-h-48 overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#101b2a] shadow-[0_24px_65px_-34px_rgba(0,0,0,.8)] sm:min-h-56">
      <div className="absolute inset-0 -z-20 opacity-65 transition duration-700 group-hover:scale-[1.025]">
        <AircraftImage
          url={data.aeronave.url_imagem || aircraft?.url_imagem}
          alt=""
          className="h-full w-full object-cover object-center"
        />
      </div>
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#0c1422] via-[#0c1422]/80 to-[#0c1422]/10" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0c1422]/75 via-transparent to-transparent" />
      <div className="flex min-h-48 flex-col justify-between gap-7 p-5 sm:min-h-56 sm:p-7">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[.14em] text-primary">
            <Plane className="size-3.5" />
            Sua aeronave
          </span>
          {data.aeronave.tipo_aeronave && (
            <span className="rounded-full border border-white/15 bg-black/20 px-3 py-1 text-[11px] font-medium text-white/80">
              {data.aeronave.tipo_aeronave.replaceAll("_", " ")}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              {data.aeronave.matricula_registro || aircraft?.matricula_registro || "—"}
            </p>
            <p className="mt-1 text-sm text-white/75 sm:text-base">
              {title}
              {data.aeronave.ano ? ` · ${data.aeronave.ano}` : ""}
            </p>
          </div>
          <div className="flex gap-2">
            <HeroFact icon={MapPin} label="Base" value={data.aeronave.base || "Não informada"} />
            <HeroFact icon={CalendarDays} label="Ano analisado" value={String(year)} />
          </div>
        </div>
      </div>
    </section>
  );
}

function HeroFact({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof MapPin;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl border border-white/15 bg-black/20 px-3 py-2 backdrop-blur-md sm:min-w-28">
      <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-white/60">
        <Icon className="size-3" />
        {label}
      </p>
      <p className="mt-1 text-sm font-semibold text-white">{value}</p>
    </div>
  );
}

function Panorama({ data, year }: { data: AeronaveDashboard; year: number }) {
  const stats = data.estatisticas;
  const custoPorVoo =
    stats.etapasRegistradas > 0
      ? Math.round(stats.custoTotalCentavos / stats.etapasRegistradas)
      : 0;
  const series = data.mensal.map((item) => ({
    ...item,
    rotulo: new Date(`${item.mes}-15T12:00:00`)
      .toLocaleDateString("pt-BR", { month: "short" })
      .replace(".", ""),
  }));
  const showForecast = year === anoAtual;
  const elapsedDays = Math.max(
    1,
    Math.ceil((Date.now() - new Date(year, 0, 1).getTime()) / 86_400_000) + 1,
  );
  const totalDays = new Date(year, 1, 0).getDate() === 29 ? 366 : 365;
  const factor = showForecast ? totalDays / Math.min(elapsedDays, totalDays) : 1;
  const forecast = {
    hours: stats.horas * factor,
    landings: stats.pousos * factor,
    airborne: stats.tempoVooHoras * factor,
    flights: stats.etapasRegistradas * factor,
  };
  const forecastCostPerFlight =
    forecast.flights > 0 ? Math.round((stats.custoTotalCentavos * factor) / forecast.flights) : 0;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <MetricCard
          icon={Timer}
          label="Tempo em voo"
          value={horas(stats.tempoVooHoras)}
          hint={`${horas(stats.horas)} de tempo total registrado`}
          accent="sky"
          index={0}
        />
        <MetricCard
          icon={Layers3}
          label="Etapas registradas"
          value={numero.format(stats.etapasRegistradas)}
          hint={`${numero.format(stats.voos)} trechos no diário`}
          accent="green"
          index={1}
        />
        <MetricCard
          icon={PlaneLanding}
          label="Pousos totais"
          value={numero.format(stats.pousos)}
          hint={`No ano de ${year}`}
          accent="gold"
          index={2}
        />
        <MetricCard
          icon={Wallet}
          label="Custo médio por voo"
          value={centavos(custoPorVoo)}
          hint="Sua participação · período selecionado"
          accent="purple"
          index={3}
        />
      </div>

      {showForecast && (
        <section className="relative overflow-hidden rounded-[1.6rem] border border-primary/20 bg-[linear-gradient(115deg,rgba(34,197,94,.12),rgba(30,41,59,.55)_52%,rgba(12,20,34,.65))] p-5 sm:p-6">
          <div className="pointer-events-none absolute -right-10 -top-16 size-56 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative mb-4 flex items-start gap-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-2xl border border-primary/20 bg-primary/10 text-primary">
              <Sparkles className="size-5" />
            </div>
            <div>
              <p className="eyebrow text-primary">Ritmo atual · projeção anual</p>
              <h2 className="mt-1 font-display text-lg font-semibold sm:text-xl">
                Se o ritmo continuar, {year} deve fechar com…
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Estimativa linear a partir dos registros acumulados até hoje.
              </p>
            </div>
          </div>
          <div className="relative grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            <ForecastValue
              label="Horas voadas"
              value={`${numero.format(forecast.hours)} h`}
              icon={Clock3}
            />
            <ForecastValue
              label="Pousos"
              value={numero.format(forecast.landings)}
              icon={PlaneLanding}
            />
            <ForecastValue label="Tempo no ar" value={horas(forecast.airborne)} icon={Timer} />
            <ForecastValue
              label="Média de custo por voo"
              value={centavos(forecastCostPerFlight)}
              icon={Wallet}
            />
          </div>
        </section>
      )}

      <div className="grid gap-4 xl:grid-cols-[1.25fr_.75fr]">
        <section className="panel min-w-0 p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <TrendingUp className="size-4 text-primary" />
                <h2 className="text-sm font-semibold">Média de custo por hora · mês</h2>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Rateios da sua cota ÷ horas operadas pela aeronave.
              </p>
            </div>
            <span className="rounded-full border border-border bg-surface-2 px-2.5 py-1 text-[11px] text-muted-foreground">
              {year}
            </span>
          </div>
          {data.mensal.some((item) => item.custoHoraCentavos > 0) ? (
            <div className="h-64 min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
                  <defs>
                    <linearGradient id="cost-hour-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="var(--chart-1)" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="var(--border)" vertical={false} />
                  <XAxis
                    dataKey="rotulo"
                    tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(value: number) => centavos(value).replace(",00", "")}
                    width={78}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "var(--surface)",
                      border: "1px solid var(--border)",
                      borderRadius: 14,
                      color: "var(--foreground)",
                    }}
                    formatter={(value) => [centavos(Number(value)), "Custo / hora"]}
                    labelFormatter={(label) => String(label).toLocaleUpperCase("pt-BR")}
                  />
                  <Area
                    type="monotone"
                    dataKey="custoHoraCentavos"
                    stroke="var(--chart-1)"
                    strokeWidth={2.5}
                    fill="url(#cost-hour-fill)"
                    activeDot={{ r: 5, strokeWidth: 0 }}
                    connectNulls
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <Empty
              icon={TrendingUp}
              title="Ainda sem custos por hora"
              text="Quando houver horas e rateios no período, a evolução mensal aparecerá aqui."
            />
          )}
        </section>

        <UsageBalance usage={data.usoCota} />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="panel overflow-hidden p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Compass className="size-4 text-sky" />
                <h2 className="text-sm font-semibold">Destinos mais visitados</h2>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                A base da aeronave não entra nesta lista.
              </p>
            </div>
            <span className="rounded-full bg-sky/10 px-2.5 py-1 text-[10px] font-semibold text-sky">
              TOP {Math.min(5, data.destinosMaisVisitados.length)}
            </span>
          </div>
          {data.destinosMaisVisitados.length ? (
            <div className="space-y-3">
              {data.destinosMaisVisitados.map((item, index) => {
                const max = data.destinosMaisVisitados[0]?.quantidade || 1;
                return (
                  <div key={item.destino} className="group flex items-center gap-3">
                    <span
                      className={`grid size-8 shrink-0 place-items-center rounded-xl text-xs font-bold ${index === 0 ? "bg-primary/15 text-primary" : "bg-surface-2 text-muted-foreground"}`}
                    >
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-medium">{item.destino}</span>
                        <span className="num text-xs text-muted-foreground">
                          {item.quantidade} {item.quantidade === 1 ? "etapa" : "etapas"}
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-surface-2">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-primary to-sky transition-all duration-700 group-hover:brightness-125"
                          style={{ width: `${Math.max(7, (item.quantidade / max) * 100)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <Empty
              icon={MapPin}
              title="Sem destinos fora da base"
              text="Os próximos destinos registrados aparecerão aqui."
            />
          )}
        </section>

        <LongestFlight flight={stats.vooMaisLongo} />
      </div>

      {data.categorias.length > 0 && (
        <section className="panel p-4 sm:p-5">
          <div className="mb-4 flex items-center gap-2">
            <Wallet className="size-4 text-gold" />
            <h2 className="text-sm font-semibold">Onde sua cota investiu</h2>
            <span className="text-xs text-muted-foreground">· {year}</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
            {data.categorias.map((item, index) => (
              <div
                key={item.categoria}
                className="rounded-2xl border border-border bg-surface-2/60 p-3 transition hover:-translate-y-0.5 hover:border-primary/25"
              >
                <p className="truncate text-[11px] font-medium text-muted-foreground">
                  {item.categoria}
                </p>
                <p className="num mt-1.5 text-base font-semibold">{centavos(item.valorCentavos)}</p>
                <div className="mt-2 h-1 overflow-hidden rounded-full bg-background">
                  <div
                    className={`h-full rounded-full ${index === 0 ? "bg-primary" : index === 1 ? "bg-sky" : index === 2 ? "bg-gold" : "bg-chart-4"}`}
                    style={{
                      width: `${Math.max(5, (item.valorCentavos / (data.categorias[0]?.valorCentavos || 1)) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function UsageBalance({ usage }: { usage: AeronaveDashboard["usoCota"] }) {
  const ownership = Math.min(100, Math.max(0, usage.percentualSociedade));
  const actual = Math.min(100, Math.max(0, usage.percentualUso));
  const exceeded = usage.diferencaPontos > 1;
  const positive = usage.diferencaPontos < -1;
  return (
    <section className="panel relative overflow-hidden p-4 sm:p-5">
      <div className="absolute -right-8 -top-10 size-32 rounded-full bg-gold/5 blur-2xl" />
      <div className="relative flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Gauge className="size-4 text-gold" />
            <h2 className="text-sm font-semibold">Balanço da sua cota</h2>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Participação societária comparada ao uso registrado.
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold ${exceeded ? "bg-warning/10 text-warning" : positive ? "bg-success/10 text-success" : "bg-surface-2 text-muted-foreground"}`}
        >
          {exceeded ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
          {exceeded ? "Uso acima da cota" : positive ? "Uso abaixo da cota" : "Uso equilibrado"}
        </span>
      </div>
      <div className="relative mt-5 space-y-4">
        <BalanceLine
          label="Sua participação"
          value={ownership}
          color="bg-gold"
          detail={`${percentual.format(usage.percentualSociedade)}% da aeronave`}
        />
        <BalanceLine
          label="Seu uso registrado"
          value={actual}
          color="bg-primary"
          detail={`${percentual.format(usage.percentualUso)}% das horas voadas`}
        />
      </div>
      <div className="relative mt-5 flex flex-wrap items-end justify-between gap-3 border-t border-border pt-4">
        <div>
          <p className="eyebrow">Uso no período</p>
          <p className="num mt-1 font-display text-xl font-semibold">
            {horas(usage.horasCotista)}{" "}
            <span className="font-sans text-xs font-normal text-muted-foreground">
              · {usage.etapasCotista} etapas
            </span>
          </p>
        </div>
        <div className="text-right">
          <p className="eyebrow">Diferença</p>
          <p
            className={`num mt-1 text-lg font-semibold ${exceeded ? "text-warning" : positive ? "text-success" : "text-foreground"}`}
          >
            {usage.diferencaPontos > 0 ? "+" : ""}
            {percentual.format(usage.diferencaPontos)} p.p.
          </p>
        </div>
      </div>
      <p className="mt-3 text-[10px] leading-relaxed text-muted-foreground">
        Baseado no cliente/sócio identificado nos lançamentos do diário de bordo. Voos sem cotista
        identificado não são atribuídos.
      </p>
    </section>
  );
}

function BalanceLine({
  label,
  value,
  color,
  detail,
}: {
  label: string;
  value: number;
  color: string;
  detail: string;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
        <span className="font-medium">{label}</span>
        <span className="num text-muted-foreground">{detail}</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-surface-2">
        <div
          className={`h-full rounded-full ${color} transition-all duration-700`}
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  );
}

function LongestFlight({ flight }: { flight: AeronaveDashboard["estatisticas"]["vooMaisLongo"] }) {
  return (
    <section className="relative isolate overflow-hidden rounded-[1.5rem] border border-sky/15 bg-[linear-gradient(145deg,rgba(56,189,248,.09),rgba(21,32,49,.86)_56%,rgba(18,26,41,.9))] p-5">
      <div className="absolute -right-5 -top-8 -z-10 size-36 rounded-full bg-sky/10 blur-3xl" />
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Trophy className="size-4 text-gold" />
          <h2 className="text-sm font-semibold">Voo mais longo</h2>
        </div>
        <span className="rounded-full border border-white/10 bg-black/10 px-2.5 py-1 text-[10px] text-muted-foreground">
          Curiosidade do ano
        </span>
      </div>
      {flight ? (
        <>
          <div className="mt-6 flex items-center gap-3">
            <div className="grid size-11 place-items-center rounded-2xl border border-sky/20 bg-sky/10 text-sky">
              <Plane className="size-5" />
            </div>
            <div>
              <p className="font-display text-3xl font-semibold tracking-tight">
                {horas(flight.horas)}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                tempo de voo · {formatData(flight.data)}
              </p>
            </div>
          </div>
          <div className="mt-5 flex items-center gap-2">
            <span className="rounded-xl bg-surface/80 px-3 py-2 text-sm font-semibold">
              {flight.origem || "—"}
            </span>
            <div className="relative flex flex-1 items-center">
              <div className="h-px w-full border-t border-dashed border-sky/40" />
              <Plane className="absolute left-1/2 size-4 -translate-x-1/2 -rotate-0 text-sky" />
            </div>
            <span className="rounded-xl bg-surface/80 px-3 py-2 text-sm font-semibold">
              {flight.destino || "—"}
            </span>
          </div>
        </>
      ) : (
        <div className="mt-5">
          <Empty
            icon={Trophy}
            title="Ainda sem voos registrados"
            text="O voo mais longo será destacado quando houver uma etapa no período."
          />
        </div>
      )}
    </section>
  );
}

function CostProjection({ data }: { data: AeronaveDashboard }) {
  const stats = data.estatisticas;
  const [target, setTarget] = useState(6);
  const mesesDecorridos = data.ano === anoAtual ? Math.max(1, new Date().getMonth() + 1) : 12;
  const fixedMonthly = data.projecaoCustos.fixoCentavos / mesesDecorridos;
  const flownHours = stats.horas;
  const variableHourly =
    flownHours > 0
      ? (data.projecaoCustos.variavelPorVooCentavos + data.projecaoCustos.variavelPorHoraCentavos) /
        flownHours
      : 0;
  const extraHourly = flownHours > 0 ? data.projecaoCustos.extraCentavos / flownHours : 0;
  const fuelHourly = flownHours > 0 ? data.projecaoCustos.combustivelCentavos / flownHours : 0;
  const table = useMemo(
    () =>
      Array.from({ length: 45 }, (_, index) => {
        const hours = index + 1;
        const fixedPerHour = fixedMonthly / hours;
        const hourlyCost = fixedPerHour + variableHourly + extraHourly;
        const totalCost = hourlyCost * hours;
        return {
          hours,
          fixedPerHour,
          variableHourly,
          extraHourly,
          hourlyCost,
          fuelHourly,
          totalCost,
          index: fuelHourly > 0 ? hourlyCost / fuelHourly : 0,
        };
      }),
    [fixedMonthly, variableHourly, extraHourly, fuelHourly],
  );
  const selected = table[Math.max(0, Math.min(44, target - 1))];
  const noCosts =
    data.projecaoCustos.fixoCentavos +
      data.projecaoCustos.variavelPorVooCentavos +
      data.projecaoCustos.variavelPorHoraCentavos +
      data.projecaoCustos.extraCentavos ===
    0;
  return (
    <div className="space-y-5">
      <section className="panel relative overflow-hidden p-4 sm:p-6">
        <div className="absolute -right-12 -top-12 size-48 rounded-full bg-primary/5 blur-3xl" />
        <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <div className="flex items-center gap-2">
              <TrendingUp className="size-4 text-primary" />
              <p className="eyebrow text-primary">Simulador da sua cota</p>
            </div>
            <h2 className="mt-2 font-display text-xl font-semibold sm:text-2xl">
              Como as horas diluem o custo fixo
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              Uma leitura baseada nos rateios da sua participação e nas horas registradas para a
              aeronave em {data.ano}.
            </p>
          </div>
          <label className="flex shrink-0 items-center gap-3 rounded-2xl border border-border bg-surface-2/70 p-3">
            <span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary">
              <Clock3 className="size-4" />
            </span>
            <span>
              <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                Horas projetadas / mês
              </span>
              <input
                aria-label="Horas projetadas por mês"
                type="number"
                min={1}
                max={45}
                value={target}
                onChange={(event) =>
                  setTarget(Math.max(1, Math.min(45, Number(event.target.value) || 1)))
                }
                className="num mt-0.5 w-20 bg-transparent text-lg font-semibold outline-none"
              />
            </span>
            <span className="text-xs text-muted-foreground">h</span>
          </label>
        </div>
        {noCosts ? (
          <div className="relative mt-4 rounded-xl border border-warning/20 bg-warning/5 px-4 py-3 text-xs text-warning">
            Ainda não há rateios classificados para montar uma projeção confiável. As tabelas abaixo
            permanecerão zeradas até que existam custos lançados para esta cota.
          </div>
        ) : (
          <div className="relative mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <ProjectionSummary label="Custo fixo / mês" value={centavos(fixedMonthly)} />
            <ProjectionSummary label="Variável / hora" value={centavos(variableHourly)} />
            <ProjectionSummary label="Extra / hora" value={centavos(extraHourly)} />
            <ProjectionSummary label="Combustível / hora" value={centavos(fuelHourly)} />
          </div>
        )}
      </section>

      {selected && (
        <section className="grid gap-3 sm:grid-cols-3">
          <SelectedMetric
            icon={Gauge}
            label={`Custo por hora · ${target} h/mês`}
            value={centavos(selected.hourlyCost)}
          />
          <SelectedMetric
            icon={Wallet}
            label="Custo mensal projetado"
            value={centavos(selected.totalCost)}
          />
          <SelectedMetric
            icon={Fuel}
            label="Índice vs. combustível"
            value={selected.index > 0 ? `${numero.format(selected.index)}×` : "—"}
          />
        </section>
      )}

      <ProjectionTable
        title="Tabela de projeção de custo"
        subtitle="Custo fixo é dividido pelas horas planejadas; componentes variáveis são expressos por hora."
        icon={Wallet}
        columns={["H. voadas", "Custo fixo", "Custo variável", "Custo extra", "Custo hora T.T."]}
        rows={table.map((row) => [
          String(row.hours),
          centavos(row.fixedPerHour),
          centavos(row.variableHourly),
          centavos(row.extraHourly),
          centavos(row.hourlyCost),
        ])}
        target={target}
      />
      <ProjectionTable
        title="Índice de custo"
        subtitle="Compara o custo operacional por hora ao combustível médio por hora e mostra o custo acumulado estimado."
        icon={Fuel}
        columns={["H. voadas", "Custo comb.", "Custo hora", "Custo total", "Índice"]}
        rows={table.map((row) => [
          String(row.hours),
          centavos(row.fuelHourly),
          centavos(row.hourlyCost),
          centavos(row.totalCost),
          row.index > 0 ? numero.format(row.index) : "—",
        ])}
        target={target}
      />
      <p className="px-1 text-[10px] leading-relaxed text-muted-foreground">
        Estimativa informativa, não é orçamento ou cobrança. Custos fixos usam a média mensal dos
        rateios classificados como fixos; custos variáveis e extras são rateados pelas horas do
        período. O índice divide o custo por hora pelo combustível médio por hora.
      </p>
    </div>
  );
}

function ProjectionSummary({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-surface/80 p-3">
      <p className="text-[10px] leading-tight text-muted-foreground">{label}</p>
      <p className="num mt-1.5 text-sm font-semibold sm:text-base">{value}</p>
    </div>
  );
}

function SelectedMetric({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Gauge;
  label: string;
  value: string;
}) {
  return (
    <div className="panel flex items-center gap-3 p-4 transition duration-300 hover:-translate-y-0.5 hover:border-primary/25">
      <div className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
        <Icon className="size-4" />
      </div>
      <div className="min-w-0">
        <p className="truncate text-[10px] uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
        <p className="num mt-0.5 text-lg font-semibold">{value}</p>
      </div>
    </div>
  );
}

function ProjectionTable({
  title,
  subtitle,
  icon: Icon,
  columns,
  rows,
  target,
}: {
  title: string;
  subtitle: string;
  icon: typeof Gauge;
  columns: string[];
  rows: string[][];
  target: number;
}) {
  return (
    <section className="panel overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 p-4 sm:p-5">
        <div className="flex items-start gap-2.5">
          <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
            <Icon className="size-4" />
          </div>
          <div>
            <h2 className="font-display text-base font-semibold">{title}</h2>
            <p className="mt-1 max-w-2xl text-xs text-muted-foreground">{subtitle}</p>
          </div>
        </div>
        <span className="rounded-full border border-primary/20 bg-primary/10 px-2.5 py-1 text-[10px] font-semibold text-primary">
          45 cenários · {target} h destacado
        </span>
      </div>
      <div className="scroll-x max-h-[31rem] border-t border-border">
        <table className="w-full min-w-[660px] border-collapse text-right text-xs tabular-nums">
          <thead className="sticky top-0 z-10 bg-surface-2 text-[10px] uppercase tracking-wider text-muted-foreground">
            <tr>
              {columns.map((column, index) => (
                <th
                  key={column}
                  className={`whitespace-nowrap px-3 py-3 font-semibold ${index === 0 ? "text-center" : ""}`}
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => {
              const active = index + 1 === target;
              return (
                <tr
                  key={row[0]}
                  className={`border-t border-border/70 transition-colors ${active ? "bg-primary/10 text-foreground" : index % 2 ? "bg-surface/40" : "bg-transparent hover:bg-surface-2/70"}`}
                >
                  <td
                    className={`px-3 py-2 text-center font-semibold ${active ? "text-primary" : "text-muted-foreground"}`}
                  >
                    {row[0]}
                    {active ? " ·" : ""}
                  </td>
                  {row.slice(1).map((cell, cellIndex) => (
                    <td
                      key={`${row[0]}-${cellIndex}`}
                      className={`whitespace-nowrap px-3 py-2 ${cellIndex === row.length - 2 ? "font-semibold" : ""}`}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function MetricCard({
  icon: Icon,
  label,
  value,
  hint,
  accent,
  index,
}: {
  icon: typeof Timer;
  label: string;
  value: string;
  hint: string;
  accent: "sky" | "green" | "gold" | "purple";
  index: number;
}) {
  const accentStyles = {
    sky: "bg-sky/10 text-sky ring-sky/15",
    green: "bg-primary/10 text-primary ring-primary/15",
    gold: "bg-gold/10 text-gold ring-gold/15",
    purple: "bg-chart-4/10 text-chart-4 ring-chart-4/15",
  }[accent];
  return (
    <article
      style={{ animationDelay: `${index * 70}ms` }}
      className="panel group animate-rise relative overflow-hidden p-3.5 transition-all duration-300 hover:-translate-y-1 hover:border-primary/25 hover:shadow-[0_18px_42px_-30px_rgba(34,197,94,.38)] sm:p-4"
    >
      <div className="absolute -right-7 -top-8 size-20 rounded-full bg-foreground/[.025] blur-xl transition group-hover:bg-primary/[.08]" />
      <div className="relative flex items-start justify-between gap-2">
        <div className={`grid size-9 place-items-center rounded-xl ring-1 ${accentStyles}`}>
          <Icon className="size-4" />
        </div>
        <span className="mt-1 size-1.5 rounded-full bg-primary/70 shadow-[0_0_12px_var(--primary)]" />
      </div>
      <p className="eyebrow relative mt-4 min-h-7 leading-relaxed">{label}</p>
      <p className="num relative truncate font-display text-xl font-semibold tracking-tight sm:text-2xl">
        {value}
      </p>
      <p className="relative mt-1 truncate text-[10px] text-muted-foreground sm:text-[11px]">
        {hint}
      </p>
    </article>
  );
}

function ForecastValue({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: typeof Clock3;
}) {
  return (
    <div className="rounded-2xl border border-border/80 bg-background/35 p-3 backdrop-blur-sm transition hover:border-primary/25">
      <div className="flex items-center gap-1.5 text-muted-foreground">
        <Icon className="size-3.5 text-primary" />
        <p className="text-[10px] leading-tight">{label}</p>
      </div>
      <p className="num mt-2 truncate text-lg font-semibold sm:text-xl">{value}</p>
    </div>
  );
}

function DashboardLoading() {
  return (
    <div className="space-y-5">
      <Skeleton className="h-48 rounded-[1.75rem] sm:h-56" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-32" />
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Skeleton className="h-72" />
        <Skeleton className="h-72" />
      </div>
    </div>
  );
}
