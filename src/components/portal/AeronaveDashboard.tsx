import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Gauge,
  Info,
  Minus,
  Plane,
  PlaneLanding,
  Plus,
  RotateCcw,
  Timer,
  Wallet,
  X,
} from "lucide-react";
import { hojeBrasilia, TIME_ZONE, usePortalClock } from "@/lib/clock";
import { ApiError, mensagemErro } from "@/lib/api";
import { centavos, data as formatData, horas } from "@/lib/format";
import { useAeronaveSelecionada } from "@/lib/aeronave-selecionada";
import { useAeronaveDashboard, useContexto, useDiario } from "@/lib/queries";
import type { AeronaveDashboard as DashboardData, VooDiario } from "@/lib/portal-types";
import { CuriosidadesVooCotista } from "@/components/portal/CuriosidadesVooCotista";
import { PeriodPicker } from "@/components/portal/PeriodPicker";
import { Route } from "@/routes/_portal.aeronave";
import { PageHeader, Skeleton as SkeletonBlock } from "@/components/portal/ui";

type Tab = "panorama" | "projecao" | "diario" | "curiosidades";

const ABAS = [
  { value: "panorama", label: "Panorama", icon: Gauge },
  { value: "projecao", label: "Simular custos", icon: Wallet },
  { value: "diario", label: "Diário de bordo", icon: Plane },
  { value: "curiosidades", label: "Seu período de voo", icon: Timer },
] as const;
type Icon = typeof Gauge;
const MIN_HOURS = 1;
const MAX_HOURS = 45;
const currentYear = () => Number(hojeBrasilia().slice(0, 4));
const number = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
const compact = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });
const safe = (value: number | null | undefined) =>
  typeof value === "number" && Number.isFinite(value) ? value : 0;
const clamp = (value: number) => Math.max(MIN_HOURS, Math.min(MAX_HOURS, Math.round(safe(value))));
const money = (value: number) => centavos(Math.round(safe(value)));
const pct = (value: number) => `${number.format(safe(value))}%`;
const monthLabel = (key: string, full = false) => {
  if (!/^\d{4}-\d{2}$/.test(key)) return key;
  return new Date(`${key}-15T12:00:00Z`)
    .toLocaleDateString("pt-BR", { month: full ? "long" : "short", timeZone: TIME_ZONE })
    .replace(".", "");
};
function aircraftLabel(item: unknown, index: number): string {
  if (!item || typeof item !== "object") return `Aeronave ${index + 1}`;
  const object = item as Record<string, unknown>;
  for (const key of ["matricula_registro", "aeronave_matricula", "matricula"]) {
    if (typeof object[key] === "string" && object[key]) return object[key] as string;
  }
  if (object["aeronave"] && typeof object["aeronave"] === "object")
    return aircraftLabel(object["aeronave"], index);
  return `Aeronave ${index + 1}`;
}

const iconButton =
  "grid shrink-0 place-items-center rounded-xl border border-border bg-surface transition-colors hover:bg-surface-2 disabled:cursor-default disabled:opacity-30";
const alertClass =
  "panel-inset flex items-start gap-3 p-4 text-xs leading-relaxed text-muted-foreground";
const trackClass = "min-w-0 overflow-hidden rounded-full bg-surface-2";
const fillClass = "block h-full rounded-[inherit] bg-primary";
const sliderClass =
  "h-11 w-full cursor-pointer appearance-none bg-transparent outline-none [&::-moz-range-progress]:h-1.5 [&::-moz-range-progress]:rounded-full [&::-moz-range-progress]:bg-primary [&::-moz-range-thumb]:size-7 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border [&::-moz-range-thumb]:border-border [&::-moz-range-thumb]:bg-foreground [&::-moz-range-track]:h-1.5 [&::-moz-range-track]:rounded-full [&::-moz-range-track]:bg-surface-2 [&::-webkit-slider-runnable-track]:h-1.5 [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-runnable-track]:bg-[linear-gradient(to_right,var(--primary)_var(--progress),var(--surface-2)_var(--progress))] [&::-webkit-slider-thumb]:mt-[-11px] [&::-webkit-slider-thumb]:size-7 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border [&::-webkit-slider-thumb]:border-border [&::-webkit-slider-thumb]:bg-foreground [&::-webkit-slider-thumb]:shadow";

export function AeronaveDashboard({ diarioContent }: { diarioContent: ReactNode }) {
  usePortalClock();
  const search = Route.useSearch();
  const tab: Tab =
    search.tab === "projecao" || search.tab === "diario" || search.tab === "curiosidades"
      ? search.tab
      : "panorama";
  const year =
    Number.isInteger(search.ano) &&
    Number(search.ano) >= 1900 &&
    Number(search.ano) <= currentYear()
      ? Number(search.ano)
      : currentYear();
  const navigate = Route.useNavigate();
  const context = useContexto();
  const { aeronave, aeronaveId: aircraftId } = useAeronaveSelecionada();
  const [selectedMonths, setSelectedMonths] = useState<number[]>([]);
  const dashboard = useAeronaveDashboard(aircraftId, year, selectedMonths);
  const id = useId();
  const tabs = useRef<HTMLDivElement>(null);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  const setTab = (value: Tab) =>
    void navigate({ search: (previous) => ({ ...previous, tab: value }), replace: true });
  const setYear = (value: number) => {
    setSelectedMonths([]);
    void navigate({ search: (previous) => ({ ...previous, ano: value }), replace: true });
  };
  const monthsAvailable = year === currentYear() ? Number(hojeBrasilia().slice(5, 7)) : 12;
  const monthKeys = Array.from(
    { length: monthsAvailable },
    (_, index) => `${year}-${String(index + 1).padStart(2, "0")}`,
  );
  const setMonthKeys = (keys: string[]) =>
    setSelectedMonths(keys.map((key) => Number(key.slice(5))).sort((a, b) => a - b));
  const monthsInScope = selectedMonths.length || monthsAvailable;
  const loading = context.isLoading || dashboard.isLoading;
  const refresh = async () => {
    try {
      const results = await Promise.all([context.refetch(), dashboard.refetch()]);
      setNotice(
        results.some((result) => result.error)
          ? "Não foi possível atualizar todos os dados. Tente novamente."
          : "Dados atualizados.",
      );
    } catch {
      setNotice("Não foi possível atualizar. Tente novamente.");
    }
  };
  return (
    <div className="animate-rise aircraft-motion-page">
      <PageHeader
        eyebrow="PORTAL DO COTISTA"
        title="Minha aeronave"
        description="Operação e custos, em perspectiva."
        action={
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-surface px-3 text-sm font-medium">
              <Plane size={17} aria-hidden="true" className="text-primary" />
              {aeronave ? aircraftLabel(aeronave, 0) : "Aeronave"}
            </span>
            <div
              role="group"
              aria-label="Ano de referência"
              className="flex items-center rounded-xl border border-border bg-surface"
            >
              <button
                type="button"
                aria-label="Ano anterior"
                disabled={year <= 1900}
                onClick={() => setYear(year - 1)}
                className="grid h-11 w-10 place-items-center transition-colors hover:bg-surface-2 disabled:cursor-default disabled:opacity-30"
              >
                <ChevronLeft size={17} />
              </button>
              <span aria-live="polite" className="min-w-10 text-center text-sm font-medium num">
                {year}
              </span>
              <button
                type="button"
                aria-label="Próximo ano"
                disabled={year >= currentYear()}
                onClick={() => setYear(year + 1)}
                className="grid h-11 w-10 place-items-center transition-colors hover:bg-surface-2 disabled:cursor-default disabled:opacity-30"
              >
                <ChevronRight size={17} />
              </button>
            </div>
            <button
              type="button"
              aria-label="Atualizar dados"
              disabled={loading || context.isFetching || dashboard.isFetching}
              onClick={() => void refresh()}
              className={`${iconButton} size-11`}
            >
              <RotateCcw
                size={17}
                className={context.isFetching || dashboard.isFetching ? "animate-spin" : ""}
              />
            </button>
          </div>
        }
      />
      <div className="space-y-4 px-4 pb-8 sm:px-8">
        <div className="flex items-center justify-center gap-4">
          <div
            role="tablist"
            aria-label="Visão da aeronave"
            ref={tabs}
            className="grid w-full max-w-[40rem] grid-cols-2 gap-1 rounded-2xl border border-border bg-surface p-1 md:inline-flex md:w-auto md:max-w-none"
            onKeyDown={(event) => {
              if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
              event.preventDefault();
              const atual = ABAS.findIndex((item) => item.value === tab);
              const indice =
                event.key === "Home"
                  ? 0
                  : event.key === "End"
                    ? ABAS.length - 1
                    : event.key === "ArrowRight"
                      ? (atual + 1) % ABAS.length
                      : (atual - 1 + ABAS.length) % ABAS.length;
              const next = ABAS[indice]!.value;
              setTab(next);
              tabs.current?.querySelector<HTMLButtonElement>(`[data-tab="${next}"]`)?.focus();
            }}
          >
            {ABAS.map((item) => (
              <button
                key={item.value}
                type="button"
                role="tab"
                data-tab={item.value}
                id={`${id}-${item.value}`}
                aria-selected={tab === item.value}
                aria-controls={`${id}-panel`}
                tabIndex={tab === item.value ? 0 : -1}
                onClick={() => setTab(item.value)}
                className={`inline-flex min-w-0 items-center justify-center gap-2 whitespace-normal rounded-xl px-2 py-2 text-center text-xs font-medium transition-colors md:whitespace-nowrap md:px-4 md:text-sm ${tab === item.value ? "bg-surface-2 text-foreground shadow-sm ring-1 ring-[#B7E963]" : "text-muted-foreground hover:text-[#B7E963]"}`}
              >
                <item.icon size={16} aria-hidden="true" />
                {item.label}
              </button>
            ))}
          </div>
          <span className="hidden text-xs text-muted-foreground sm:inline">
            Referência · {year}
          </span>
        </div>
        <section
          className="panel flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5"
          aria-label="Filtro mensal da aeronave"
        >
          <span className="text-sm font-semibold">Período</span>
          <PeriodPicker
            value={selectedMonths.map((month) => `${year}-${String(month).padStart(2, "0")}`)}
            options={monthKeys}
            atalhos={[
              { label: "Ano completo", meses: [] },
              { label: "Último mês", meses: monthKeys.slice(-1) },
              { label: "Último trimestre", meses: monthKeys.slice(-3) },
            ]}
            rotulo={
              selectedMonths.length === 1
                ? monthLabel(monthKeys[selectedMonths[0]! - 1]!, true)
                : selectedMonths.length
                  ? `${selectedMonths.length} meses selecionados`
                  : `Ano completo · ${year}`
            }
            minimo={0}
            onChange={setMonthKeys}
          />
        </section>
        <section
          id={`${id}-panel`}
          role="tabpanel"
          aria-labelledby={`${id}-${tab}`}
          aria-busy={loading}
          className="space-y-4 aircraft-motion-panel"
        >
          {context.isLoading && !context.data ? (
            <Skeleton />
          ) : context.isError && !context.data ? (
            <State
              title="Não foi possível carregar seu perfil"
              text={mensagemErro(context.error)}
              retry={() => void context.refetch()}
            />
          ) : !aircraftId ? (
            <State
              title="Sua aeronave aparecerá aqui"
              text="Nenhuma aeronave está vinculada à sua conta."
            />
          ) : dashboard.error && !dashboard.data ? (
            <State
              title="Indicadores indisponíveis"
              text={
                dashboard.error instanceof ApiError && dashboard.error.status === 404
                  ? "Aeronave não vinculada ao seu acesso."
                  : mensagemErro(dashboard.error)
              }
              retry={() => void dashboard.refetch()}
            />
          ) : !dashboard.data ? (
            <Skeleton />
          ) : (
            <>
              {(dashboard.error || context.isError) && (
                <div className={alertClass} role="status">
                  <Info size={17} className="mt-0.5 shrink-0 text-primary" />A atualização falhou.
                  Os últimos dados disponíveis continuam na tela.
                  <button
                    type="button"
                    className="ml-auto min-h-11 shrink-0 font-medium text-primary underline underline-offset-4"
                    onClick={() => void refresh()}
                  >
                    Tentar novamente
                  </button>
                </div>
              )}
              <div
                key={`${aircraftId}-${year}-${tab}-${selectedMonths.join(",")}`}
                className="animate-rise"
              >
                {tab === "panorama" ? (
                  <Panorama
                    data={dashboard.data}
                    year={year}
                    meses={selectedMonths}
                    onExport={() => setNotice("Arquivo CSV exportado.")}
                  />
                ) : tab === "projecao" ? (
                  <Projection data={dashboard.data} monthsInScope={monthsInScope} />
                ) : tab === "diario" ? (
                  diarioContent
                ) : (
                  <FlightPeriod year={year} selectedMonths={selectedMonths} />
                )}
              </div>
            </>
          )}
        </section>
      </div>
      {notice && (
        <div
          className="fixed bottom-6 left-1/2 z-[60] flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 rounded-2xl border border-border bg-popover px-4 py-3 text-xs shadow-lg"
          role="status"
        >
          <Check size={17} className="shrink-0 text-primary" />
          <span>{notice}</span>
          <button
            type="button"
            aria-label="Fechar aviso"
            onClick={() => setNotice("")}
            className="grid size-8 place-items-center rounded-lg transition-colors hover:bg-surface-2"
          >
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
}

function Switch({
  checked,
  label,
  onClick,
}: {
  checked: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onClick}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors before:absolute before:-inset-2 before:content-[''] ${checked ? "bg-primary" : "bg-surface-2"}`}
    >
      <span
        className={`block size-6 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-5" : ""}`}
      />
    </button>
  );
}

function Panel({
  title,
  subtitle,
  action,
  children,
  compact = false,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  compact?: boolean;
}) {
  return (
    <section className={`panel ${compact ? "p-4 sm:p-5" : "p-5 sm:p-6"}`}>
      <div className={`${compact ? "mb-4" : "mb-5"} flex items-center justify-between gap-3`}>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold">{title}</h2>
          {subtitle && <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
function Metric({
  icon: IconComponent,
  title,
  value,
  detail,
}: {
  icon: Icon;
  title: string;
  value: string;
  detail: string;
}) {
  return (
    <article className="aircraft-metric min-w-0 p-3 sm:p-4">
      <div className="flex min-w-0 items-center gap-2 text-[11px] text-muted-foreground sm:text-xs">
        <IconComponent size={16} aria-hidden="true" className="shrink-0 text-primary" />
        <span className="min-w-0 break-words">{title}</span>
      </div>
      <strong
        title={value}
        className={`mt-2 block min-w-0 [overflow-wrap:anywhere] font-semibold tracking-tight num ${value.startsWith("R$") ? "text-base sm:text-lg" : "text-lg sm:text-xl"}`}
      >
        {value}
      </strong>
      <small className="mt-1 block min-w-0 break-words text-[10px] text-muted-foreground sm:text-[11px]">
        {detail}
      </small>
    </article>
  );
}
function Panorama({
  data,
  year,
  meses,
  onExport,
}: {
  data: DashboardData;
  year: number;
  meses: number[];
  onExport: () => void;
}) {
  const stats = data.estatisticas;
  const costPerFlight =
    stats.etapasRegistradas > 0 ? stats.custoTotalCentavos / stats.etapasRegistradas : 0;
  const categories = useMemo(
    () => [...data.categorias].sort((a, b) => b.valorCentavos - a.valorCentavos),
    [data.categorias],
  );
  const total = categories.reduce((sum, item) => sum + Math.max(0, safe(item.valorCentavos)), 0);
  const destinations = [...data.destinosMaisVisitados]
    .sort((a, b) => b.quantidade - a.quantidade)
    .slice(0, 5);
  const destinationMax = Math.max(1, ...destinations.map((item) => item.quantidade));
  const [showAll, setShowAll] = useState(false);
  const flight = stats.vooMaisLongo;
  return (
    <div className="space-y-4">
      <section
        className="panel aircraft-cost-summary grid min-w-0 gap-0 sm:grid-cols-2"
        aria-label="Custos independentes da aeronave e da cota"
      >
        <div className="aircraft-cost-item min-w-0 px-4 py-3 sm:px-5">
          <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Custo total da aeronave
          </span>
          <strong className="mt-1 block text-lg font-semibold tracking-tight num sm:text-xl">
            {money(stats.custoTotalAeronaveCentavos)}
          </strong>
          <span className="mt-1 block text-[11px] text-muted-foreground">
            {number.format(stats.horasOperacionaisAeronave)} h operacionais AC–COR ·{" "}
            {stats.custoHoraAeronaveCentavos === null
              ? "Custo/h indisponível"
              : `${money(stats.custoHoraAeronaveCentavos)}/h`}
          </span>
        </div>
        <div className="aircraft-cost-item min-w-0 px-4 py-3 sm:px-5">
          <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Custo atribuído à sua cota
          </span>
          <strong className="mt-1 block text-lg font-semibold tracking-tight num sm:text-xl">
            {money(stats.custoCotistaCentavos)}
          </strong>
          <span className="mt-1 block text-[11px] text-muted-foreground">
            {number.format(stats.horasOperacionaisCotista)} h atribuídas AC–COR ·{" "}
            {stats.custoHoraCotistaCentavos === null
              ? "Custo/h indisponível"
              : `${money(stats.custoHoraCotistaCentavos)}/h`}
          </span>
        </div>
      </section>
      <div
        className="aircraft-metric-strip panel grid grid-cols-2 gap-0 overflow-hidden lg:grid-cols-4"
        aria-label="Indicadores do período"
      >
        <Metric
          icon={Timer}
          title="Tempo em voo"
          value={horas(safe(stats.tempoVooHoras))}
          detail={`${horas(safe(stats.horas))} registradas no total`}
        />
        <Metric
          icon={Plane}
          title="Etapas"
          value={number.format(safe(stats.etapasRegistradas))}
          detail={`${number.format(safe(stats.voos))} voos registrados`}
        />
        <Metric
          icon={PlaneLanding}
          title="Pousos"
          value={number.format(safe(stats.pousos))}
          detail={`Acumulado de ${year}`}
        />
        <Metric
          icon={Wallet}
          title="Custo por etapa"
          value={stats.etapasRegistradas > 0 ? money(costPerFlight) : "—"}
          detail="Custo total ÷ etapas registradas"
        />
      </div>
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.8fr)_minmax(260px,1fr)]">
        <MonthlyChart data={data} year={year} meses={meses} onExport={onExport} />
        <Usage usage={data.usoCota} />
      </div>
      <div className="projection-layout grid items-start gap-3 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <Panel
          title="Composição dos custos da sua cota"
          subtitle="Rateios atribuídos à sua cota no período"
          action={
            <span className="whitespace-nowrap rounded-md bg-surface-2 px-2 py-1 text-[11px] font-medium text-muted-foreground">
              {categories.length} categorias
            </span>
          }
        >
          {categories.length ? (
            <>
              <div className="flex items-center justify-between gap-3 border-b border-border pb-4">
                <span className="text-xs text-muted-foreground">Total por categoria</span>
                <strong className="text-xl font-semibold tracking-tight num">
                  {money(categories.reduce((sum, item) => sum + safe(item.valorCentavos), 0))}
                </strong>
              </div>
              <div>
                {(showAll ? categories : categories.slice(0, 5)).map((item, index) => (
                  <div
                    className="border-b border-border py-4 last:border-0"
                    key={`${item.categoria}-${index}`}
                  >
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="min-w-0 break-words">
                        {item.categoria || "Sem categoria"}
                      </span>
                      <strong className="shrink-0 font-medium num">
                        {money(item.valorCentavos)}
                      </strong>
                    </div>
                    <div className="mt-2.5 flex items-center gap-3 text-[11px] text-muted-foreground">
                      <div className={`${trackClass} h-1.5 flex-1`}>
                        <i
                          className={fillClass}
                          style={{
                            width: `${total ? Math.min(100, (Math.max(0, item.valorCentavos) / total) * 100) : 0}%`,
                          }}
                        />
                      </div>
                      <span className="w-11 shrink-0 text-right num">
                        {total ? pct((Math.max(0, item.valorCentavos) / total) * 100) : "—"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              {categories.length > 5 && (
                <button
                  type="button"
                  className="mt-4 inline-flex min-h-11 items-center text-sm font-medium text-primary underline underline-offset-4"
                  aria-expanded={showAll}
                  onClick={() => setShowAll(!showAll)}
                >
                  {showAll ? "Mostrar menos" : `Ver todas as ${categories.length} categorias`}
                </button>
              )}
            </>
          ) : (
            <Empty text="Nenhum custo registrado neste ano." />
          )}
        </Panel>
        <div className="space-y-4">
          <Panel title="Destinos frequentes" subtitle="Os mais visitados no ano">
            {destinations.length ? (
              <div>
                {destinations.map((item, index) => (
                  <div
                    className="flex items-center gap-4 border-b border-border py-3.5 last:border-0"
                    key={`${item.destino}-${index}`}
                  >
                    <span className="w-6 shrink-0 text-[11px] text-muted-foreground num">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <strong className="min-w-0 break-words font-medium">
                          {item.destino || "Não informado"}
                        </strong>
                        <span className="shrink-0 whitespace-nowrap text-[11px] text-muted-foreground">
                          {number.format(item.quantidade)} etapas
                        </span>
                      </div>
                      <div className={`${trackClass} mt-2 h-1`}>
                        <i
                          className={`${fillClass} opacity-65`}
                          style={{
                            width: `${(Math.max(0, item.quantidade) / destinationMax) * 100}%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <Empty text="Os destinos aparecerão após os primeiros voos." />
            )}
          </Panel>
          {flight && (
            <Panel title="Voo mais longo">
              <div>
                <div className="flex items-center gap-5">
                  <span className="min-w-0 break-words text-xl font-semibold tracking-tight">
                    {flight.origem || "—"}
                  </span>
                  <div className="relative h-px min-w-8 flex-1 bg-border">
                    <Plane
                      size={19}
                      className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 rotate-90 bg-surface text-primary"
                    />
                  </div>
                  <span className="min-w-0 break-words text-right text-xl font-semibold tracking-tight">
                    {flight.destino || "—"}
                  </span>
                </div>
                <footer className="mt-6 flex items-center justify-between gap-3 text-xs text-muted-foreground">
                  <span>{formatData(flight.data)}</span>
                  <strong className="font-medium text-foreground">
                    {horas(safe(flight.horas))} de voo
                  </strong>
                </footer>
              </div>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}

function MonthlyChart({
  data,
  year,
  meses,
  onExport,
}: {
  data: DashboardData;
  year: number;
  meses: number[];
  onExport: () => void;
}) {
  const gradientId = useId().replace(/:/g, "");
  const series = useMemo(
    () =>
      Array.from({ length: 12 }, (_, index) => {
        const mes = `${year}-${String(index + 1).padStart(2, "0")}`;
        const record = data.mensal.find((item) => item.mes === mes);
        const future = year === currentYear() && index + 1 > Number(hojeBrasilia().slice(5, 7));
        const included = meses.length === 0 || meses.includes(index + 1);
        return {
          mes,
          label: monthLabel(mes),
          value:
            included &&
            !future &&
            record &&
            record.horas > 0 &&
            Number.isFinite(record.custoHoraCentavos)
              ? record.custoHoraCentavos
              : null,
        };
      }),
    [data.mensal, year, meses],
  );
  const available = series.filter((item) => item.value !== null);
  const selectedRecords = data.mensal.filter(
    (item) => meses.length === 0 || meses.includes(Number(item.mes.slice(5, 7))),
  );
  const totalCost = selectedRecords.reduce((sum, item) => sum + safe(item.valorCentavos), 0);
  const totalHours = selectedRecords.reduce((sum, item) => sum + safe(item.horas), 0);
  const costPerHour =
    totalHours > 0 && selectedRecords.every((item) => item.valorCentavos === 0 || item.horas > 0)
      ? Math.round(totalCost / totalHours)
      : null;
  const periodLabel =
    meses.length === 0
      ? `Todos os meses · ${year}`
      : meses.length === 1
        ? `${monthLabel(`${year}-${String(meses[0]).padStart(2, "0")}`, true)} · ${year}`
        : `${meses.length} meses selecionados · ${year}`;
  function exportCSV() {
    const rows = [
      "Mês;Custo por hora (R$);Custo total (R$);Horas",
      ...selectedRecords.map(
        (item) =>
          `${item.mes};${item.horas > 0 ? (item.custoHoraCentavos / 100).toFixed(2).replace(".", ",") : ""};${(item.valorCentavos / 100).toFixed(2).replace(".", ",")};${item.horas}`,
      ),
    ];
    const url = URL.createObjectURL(
      new Blob(["\uFEFF", rows.join("\r\n")], { type: "text/csv;charset=utf-8" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `custos-cotista-${year}.csv`;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onExport();
  }
  return (
    <Panel
      title="Custo por hora da sua cota"
      subtitle="Custo atribuído ÷ horas operacionais atribuídas (AC–COR)"
      action={
        <button
          type="button"
          className={`${iconButton} size-9`}
          disabled={!available.length}
          aria-label="Exportar custos do período em CSV"
          onClick={exportCSV}
        >
          <Download size={17} />
        </button>
      }
    >
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <strong className="block text-3xl font-semibold tracking-tight num">
            {costPerHour !== null ? money(costPerHour) : "—"}
            <small className="ml-1 text-sm font-normal tracking-normal text-muted-foreground">
              / h
            </small>
          </strong>
          <span className="mt-1 block text-xs capitalize text-muted-foreground">{periodLabel}</span>
        </div>
        <p className="text-xs text-muted-foreground">
          Custo total: <strong className="font-medium text-foreground">{money(totalCost)}</strong> ·
          Horas:{" "}
          <strong className="font-medium text-foreground">{number.format(totalHours)} h</strong>
        </p>
      </div>
      {available.length ? (
        <div
          className="h-[215px] w-full min-w-0 sm:h-[240px] min-[1400px]:h-[260px]"
          role="img"
          aria-label={`Custo por hora em ${periodLabel}. Meses selecionados somados no resumo.`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={series} margin={{ top: 12, right: 8, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id={`cost-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.25} />
                  <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 5" />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                minTickGap={18}
                dy={9}
              />
              <YAxis
                width={46}
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
                tickFormatter={(value) => compact.format(Number(value) / 100)}
              />
              <Tooltip
                content={<ChartTooltip />}
                cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "3 4" }}
              />
              <Area
                type="monotone"
                dataKey="value"
                stroke="var(--primary)"
                fill={`url(#cost-${gradientId})`}
                strokeWidth={2.5}
                connectNulls={false}
                dot={{ r: 3, strokeWidth: 0, fill: "var(--primary)" }}
                activeDot={{ r: 5 }}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <Empty text="O gráfico estará disponível quando houver custos por hora no período selecionado." />
      )}
    </Panel>
  );
}
function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ value?: unknown }>;
  label?: ReactNode;
}) {
  const value = payload?.[0]?.value;
  if (!active || typeof value !== "number") return null;
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-border bg-popover px-3.5 py-3 text-xs shadow-lg">
      <span className="capitalize text-muted-foreground">{label}</span>
      <strong className="font-semibold num">{money(value)} / h</strong>
    </div>
  );
}
function Usage({ usage }: { usage: DashboardData["usoCota"] }) {
  const difference = safe(usage.diferencaPontos);
  const status =
    difference > 1
      ? "Uso acima da participação"
      : difference < -1
        ? "Uso abaixo da participação"
        : "Uso equilibrado";
  return (
    <Panel title="Uso da cota" subtitle="Participação × utilização">
      <div className="mb-6">
        <strong className="block text-4xl font-semibold tracking-tight num sm:text-5xl">
          {pct(usage.percentualUso)}
        </strong>
        <span className="text-xs text-muted-foreground">de utilização registrada</span>
      </div>
      <div className="flex flex-col gap-4">
        {[
          { label: "Sua participação", value: usage.percentualSociedade },
          { label: "Uso registrado", value: usage.percentualUso },
        ].map((item, index) => (
          <div key={item.label}>
            <div className="mb-2 flex items-center justify-between gap-4 text-xs">
              <span>{item.label}</span>
              <strong className="font-medium num">{pct(item.value)}</strong>
            </div>
            <div className={`${trackClass} h-1.5`}>
              <i
                className={`${fillClass} ${index === 0 ? "opacity-40" : ""}`}
                style={{ width: `${Math.max(0, Math.min(100, safe(item.value)))}%` }}
              />
            </div>
          </div>
        ))}
      </div>
      <div
        className={`mt-6 flex justify-between gap-3 border-y border-border py-4 text-xs ${difference > 1 ? "text-warning" : "text-success"}`}
      >
        <span>{status}</span>
        <strong className="whitespace-nowrap font-medium num">
          {difference > 0 ? "+" : ""}
          {number.format(difference)} p.p.
        </strong>
      </div>
      <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
        Diferença entre o percentual de uso e a participação societária. Não representa saldo
        financeiro.
      </p>
    </Panel>
  );
}

// Todos os valores monetários permanecem em centavos até a formatação.
export function buildProjection(data: DashboardData, monthsInScope?: number) {
  const months =
    monthsInScope ??
    (data.ano === currentYear() ? Math.max(1, Number(hojeBrasilia().slice(5, 7))) : 12);
  const costs = data.projecaoCustos;
  const fixedMonthly = safe(costs.fixoCentavos) / months;
  const flownHours = Math.max(0, safe(data.estatisticas.horasOperacionaisCotista));
  const variableTotal = safe(costs.variavelPorVooCentavos) + safe(costs.variavelPorHoraCentavos);
  const extraTotal = safe(costs.extraCentavos);
  const outros = safe(costs.naoClassificadosCentavos);
  const valorRealDaCota = safe(data.estatisticas.custoCotistaCentavos);
  const metodo = outros > 0 ? "media_historica" : "natureza_custo";
  const mediaHistorica = flownHours > 0 ? valorRealDaCota / flownHours : 0;
  const variableHourly = flownHours > 0 ? variableTotal / flownHours : 0;
  const extraHourly = flownHours > 0 ? extraTotal / flownHours : 0;
  const fuelHourly = flownHours > 0 ? safe(costs.combustivelCentavos) / flownHours : 0;
  const rows = Array.from({ length: MAX_HOURS }, (_, index) => {
    const hours = index + 1;
    const fixedPerHour = metodo === "media_historica" ? 0 : fixedMonthly / hours;
    const hourlyCost =
      metodo === "media_historica" ? mediaHistorica : fixedPerHour + variableHourly + extraHourly;
    return {
      hours,
      fixedPerHour,
      variableHourly,
      extraHourly,
      fuelHourly,
      hourlyCost,
      totalCost:
        metodo === "media_historica"
          ? mediaHistorica * hours
          : fixedMonthly + (variableHourly + extraHourly) * hours,
    };
  });
  return {
    months,
    fixedMonthly,
    flownHours,
    variableHourly,
    extraHourly,
    fuelHourly,
    rows,
    metodo,
    noCosts: valorRealDaCota === 0,
    insufficientHours: flownHours === 0,
  };
}
function Projection({ data, monthsInScope }: { data: DashboardData; monthsInScope: number }) {
  const projection = useMemo(() => buildProjection(data, monthsInScope), [data, monthsInScope]);
  const [target, setTarget] = useState(6);
  const [compare, setCompare] = useState(12);
  const [compareEnabled, setCompareEnabled] = useState(false);
  const [draft, setDraft] = useState("6");
  const [expanded, setExpanded] = useState(false);
  const selected = projection.rows[target - 1]!;
  const comparison = projection.rows[compare - 1]!;
  const saving =
    selected.hourlyCost > 0
      ? ((selected.hourlyCost - comparison.hourlyCost) / selected.hourlyCost) * 100
      : 0;
  const sliderId = useId();
  const hasCost = !projection.noCosts && !projection.insufficientHours;
  const update = (value: number) => {
    const next = clamp(value);
    setTarget(next);
    setDraft(String(next));
  };
  return (
    <div className="aircraft-projection space-y-3">
      {projection.noCosts && (
        <div className={alertClass}>
          <Info size={18} className="mt-0.5 shrink-0 text-primary" />
          <span>
            Sem custos registrados neste período. A simulação ficará disponível quando houver uma
            base de cálculo.
          </span>
        </div>
      )}
      {projection.insufficientHours && hasCost && (
        <div className={alertClass}>
          <Info size={18} className="mt-0.5 shrink-0 text-primary" />
          <span>
            Sem horas operacionais AC–COR atribuídas à sua cota. Não é possível calcular uma
            projeção por hora confiável.
          </span>
        </div>
      )}
      {projection.metodo === "media_historica" && hasCost && (
        <div className={alertClass}>
          <Info size={18} className="mt-0.5 shrink-0 text-primary" />
          <span>
            Existem despesas sem natureza econômica classificada. A projeção usa a média histórica
            do custo atribuído à cota, sem presumir parcelas fixas ou variáveis.
          </span>
        </div>
      )}
      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <Panel
          title="Planeje sua utilização"
          subtitle="Ajuste as horas e acompanhe o custo estimado."
          compact
        >
          <div className="mx-auto mb-3 mt-3 flex items-center justify-center gap-3">
            <button
              type="button"
              className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-2 transition-colors hover:text-primary disabled:cursor-default disabled:opacity-30"
              aria-label="Diminuir uma hora"
              disabled={target <= MIN_HOURS}
              onClick={() => update(target - 1)}
            >
              <Minus size={17} />
            </button>
            <label className="min-w-32 text-center">
              <input
                aria-label="Horas mensais projetadas"
                type="number"
                inputMode="numeric"
                min={MIN_HOURS}
                max={MAX_HOURS}
                step={1}
                value={draft}
                className="block w-28 rounded-xl border-0 bg-transparent p-0 text-center text-4xl font-semibold tracking-tight num text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                onChange={(event) => {
                  const value = event.target.value;
                  setDraft(value);
                  if (
                    value !== "" &&
                    Number.isInteger(Number(value)) &&
                    Number(value) >= MIN_HOURS &&
                    Number(value) <= MAX_HOURS
                  )
                    setTarget(Number(value));
                }}
                onBlur={() => update(draft.trim() === "" ? target : Number(draft))}
                onKeyDown={(event) => {
                  if (event.key === "Enter") event.currentTarget.blur();
                }}
              />
              <span className="mt-1.5 block text-xs text-muted-foreground">horas por mês</span>
            </label>
            <button
              type="button"
              className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-2 transition-colors hover:text-primary disabled:cursor-default disabled:opacity-30"
              aria-label="Adicionar uma hora"
              disabled={target >= MAX_HOURS}
              onClick={() => update(target + 1)}
            >
              <Plus size={17} />
            </button>
          </div>
          <label className="sr-only" htmlFor={sliderId}>
            Horas por mês
          </label>
          <input
            id={sliderId}
            className={sliderClass}
            type="range"
            min={MIN_HOURS}
            max={MAX_HOURS}
            step={1}
            value={target}
            aria-valuetext={`${target} horas por mês`}
            onChange={(event) => update(Number(event.target.value))}
            style={{ "--progress": `${((target - 1) / (MAX_HOURS - 1)) * 100}%` } as CSSProperties}
          />
          <div className="mt-1 flex justify-between text-[11px] text-muted-foreground">
            <span>1 h</span>
            <span>45 h</span>
          </div>
          <div
            className="mb-4 mt-3 grid grid-cols-6 gap-1.5"
            role="group"
            aria-label="Cenários de horas mensais"
          >
            {[3, 6, 12, 20, 30, 45].map((hours) => (
              <button
                key={hours}
                type="button"
                aria-pressed={target === hours}
                onClick={() => update(hours)}
                className={`h-9 rounded-lg border text-[11px] font-medium transition-colors ${target === hours ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground hover:text-foreground"}`}
              >
                {hours} h
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between gap-4 border-t border-border pt-4">
            <div>
              <strong className="block text-sm font-medium">Comparar cenários</strong>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                Veja o efeito de voar mais ou menos.
              </span>
            </div>
            <Switch
              checked={compareEnabled}
              label="Comparar cenários"
              onClick={() => setCompareEnabled(!compareEnabled)}
            />
          </div>
          {compareEnabled && (
            <div className="mt-3 grid grid-cols-[1fr_auto] items-center gap-3 rounded-xl bg-surface-2 p-3 text-xs">
              <label htmlFor={`${sliderId}-compare`} className="text-muted-foreground">
                Comparar com
              </label>
              <select
                id={`${sliderId}-compare`}
                value={compare}
                onChange={(event) => setCompare(Number(event.target.value))}
                className="rounded-lg border border-border bg-surface px-2.5 py-2 text-sm text-foreground outline-none"
              >
                {projection.rows.map((row) => (
                  <option key={row.hours} value={row.hours} className="bg-surface text-foreground">
                    {row.hours} h / mês
                  </option>
                ))}
              </select>
              <div className="col-span-2">
                <span className="text-lg font-semibold num">
                  {hasCost ? money(comparison.hourlyCost) : "—"} / h
                </span>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {hasCost
                    ? `${number.format(Math.abs(saving))}% ${saving >= 0 ? "menor" : "maior"} por hora que o cenário de ${target} h.`
                    : "Sem base de custos para comparar."}
                </p>
              </div>
            </div>
          )}
        </Panel>
        <section
          className="aircraft-projection-result panel flex flex-col p-3 text-accent-foreground sm:p-4"
          aria-label="Resultado da simulação"
        >
          <div className="mb-3 flex items-center justify-between">
            <span className="rounded-md bg-white/10 px-2 py-1 text-[10px] font-medium tracking-wider">
              ESTIMATIVA · {data.ano}
            </span>
            <Gauge size={20} className="text-primary" />
          </div>
          <p className="text-xs text-accent-foreground/70">Custo estimado por hora</p>
          <strong className="mt-1.5 block break-words text-3xl font-semibold tracking-tight num sm:text-4xl">
            {hasCost ? money(selected.hourlyCost) : "—"}
            <small className="ml-1.5 text-base font-normal tracking-normal text-accent-foreground/70">
              / h
            </small>
          </strong>
          <span className="mt-3 block text-xs text-accent-foreground/70">
            Para uma utilização de {target} h por mês
          </span>
          <div className="my-3 flex items-center justify-between gap-4 border-y border-white/10 py-3">
            <span className="text-xs text-accent-foreground/70">Total mensal estimado</span>
            <strong className="text-xl font-semibold tracking-tight num">
              {hasCost ? money(selected.totalCost) : "—"}
            </strong>
          </div>
          <div className="flex flex-col gap-2.5 text-xs">
            <div className="flex justify-between gap-4">
              <span className="text-accent-foreground/70">Fixo diluído por hora</span>
              <strong className="font-medium num">
                {hasCost ? money(selected.fixedPerHour) : "—"}
              </strong>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-accent-foreground/70">Variável por hora</span>
              <strong className="font-medium num">
                {projection.insufficientHours ? "—" : money(selected.variableHourly)}
              </strong>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-accent-foreground/70">Extra por hora</span>
              <strong className="font-medium num">
                {projection.insufficientHours ? "—" : money(selected.extraHourly)}
              </strong>
            </div>
          </div>
          <p className="mt-auto pt-4 text-[10px] leading-relaxed text-accent-foreground/60">
            {projection.insufficientHours
              ? "Estimativa parcial: apenas custos fixos."
              : "Estimativa baseada no histórico do período selecionado."}{" "}
            Não representa cobrança.
          </p>
        </section>
      </div>
      <Panel
        title="Curva de custo"
        subtitle="O custo fixo por hora diminui conforme a utilização aumenta."
        compact
      >
        {hasCost ? (
          <div className="h-[180px] w-full min-w-0 sm:h-[200px] min-[1400px]:h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={projection.rows} margin={{ top: 15, right: 15, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 5" />
                <XAxis
                  dataKey="hours"
                  type="number"
                  domain={[1, 45]}
                  ticks={[1, 6, 12, 20, 30, 45]}
                  tickFormatter={(value) => `${value}h`}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                />
                <YAxis
                  width={50}
                  tickFormatter={(value) => compact.format(Number(value) / 100)}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                />
                <Tooltip content={<ProjectionTooltip />} />
                <ReferenceLine x={target} stroke="var(--primary)" strokeDasharray="4 4" />
                {compareEnabled && (
                  <ReferenceLine
                    x={compare}
                    stroke="var(--muted-foreground)"
                    strokeDasharray="4 4"
                  />
                )}
                <Area
                  type="monotone"
                  dataKey="hourlyCost"
                  stroke="var(--primary)"
                  fill="var(--primary)"
                  fillOpacity={0.12}
                  strokeWidth={2.5}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <Empty text="Sem base de custos para desenhar a curva." />
        )}
      </Panel>
      <Panel
        title="Base de cálculo"
        subtitle={`Dados de ${data.ano} · ${projection.months} ${projection.months === 1 ? "mês considerado" : "meses considerados"}`}
        compact
      >
        <div className="grid grid-cols-2 gap-x-4 gap-y-4 lg:grid-cols-4">
          <div className="min-w-0">
            <span className="block text-xs text-muted-foreground">Fixo médio mensal</span>
            <strong className="mt-1 block min-w-0 [overflow-wrap:anywhere] text-base font-semibold tracking-tight num sm:text-lg">
              {money(projection.fixedMonthly)}
            </strong>
            <small className="mt-1.5 block text-[10px] text-muted-foreground">
              Fixo acumulado ÷ {projection.months} meses
            </small>
          </div>
          <div className="min-w-0">
            <span className="block text-xs text-muted-foreground">Variável por hora</span>
            <strong className="mt-1 block min-w-0 [overflow-wrap:anywhere] text-base font-semibold tracking-tight num sm:text-lg">
              {projection.insufficientHours ? "—" : money(projection.variableHourly)}
            </strong>
            <small className="mt-1.5 block text-[10px] text-muted-foreground">
              Variáveis por voo e hora ÷ horas
            </small>
          </div>
          <div className="min-w-0">
            <span className="block text-xs text-muted-foreground">Extras por hora</span>
            <strong className="mt-1 block min-w-0 [overflow-wrap:anywhere] text-base font-semibold tracking-tight num sm:text-lg">
              {projection.insufficientHours ? "—" : money(projection.extraHourly)}
            </strong>
            <small className="mt-1.5 block text-[10px] text-muted-foreground">
              Extras acumulados ÷ horas
            </small>
          </div>
          <div className="min-w-0">
            <span className="block text-xs text-muted-foreground">Combustível / hora</span>
            <strong className="mt-1 block min-w-0 [overflow-wrap:anywhere] text-base font-semibold tracking-tight num sm:text-lg">
              {projection.insufficientHours ? "—" : money(projection.fuelHourly)}
            </strong>
            <small className="mt-1.5 block text-[10px] text-muted-foreground">
              Referência; não somada novamente
            </small>
          </div>
        </div>
        <details className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">
          <summary className="flex min-h-11 cursor-pointer items-center text-foreground">
            Como a estimativa é calculada?
          </summary>
          <p className="mt-3 max-w-3xl leading-relaxed">
            Custo por hora = fixo médio mensal ÷ horas simuladas + variável por hora + extras por
            hora. Total mensal = fixo médio mensal + (variável por hora + extras por hora) × horas
            simuladas.
          </p>
          <p className="mt-3 max-w-3xl leading-relaxed">
            No ano atual, o fixo é dividido pelos meses decorridos, incluindo o mês em andamento;
            nos anos anteriores, por 12. As taxas variáveis usam {horas(projection.flownHours)}{" "}
            registradas no período. O combustível é apresentado como referência, mantendo a regra do
            componente original; sua inclusão nos grupos de custos depende da classificação recebida
            do backend.
          </p>
          <p className="mt-3 max-w-3xl leading-relaxed">
            O escopo dos valores é o mesmo retornado pelo painel. Este componente não aplica um novo
            rateio por participação societária.
          </p>
        </details>
        <button
          type="button"
          className="mt-3 inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-primary underline underline-offset-4"
          aria-expanded={expanded}
          aria-controls={`${sliderId}-table`}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? "Ocultar cenários detalhados" : "Consultar todos os cenários"}
          <ChevronRight
            size={15}
            className={`transition-transform ${expanded ? "rotate-90" : ""}`}
          />
        </button>
        {expanded && (
          <div
            id={`${sliderId}-table`}
            className="mt-4 max-h-[440px] overflow-auto overscroll-contain rounded-xl border border-border"
          >
            <table className="w-full whitespace-nowrap border-collapse text-xs">
              <caption className="p-3 text-left text-[11px] text-muted-foreground">
                Cenários mensais de 1 a 45 horas
              </caption>
              <thead>
                <tr>
                  <th
                    scope="col"
                    className="sticky top-0 z-10 bg-surface px-4 py-2.5 text-left text-[10px] font-medium text-muted-foreground"
                  >
                    Horas / mês
                  </th>
                  <th
                    scope="col"
                    className="sticky top-0 z-10 bg-surface px-4 py-2.5 text-right text-[10px] font-medium text-muted-foreground"
                  >
                    Fixo / hora
                  </th>
                  <th
                    scope="col"
                    className="sticky top-0 z-10 bg-surface px-4 py-2.5 text-right text-[10px] font-medium text-muted-foreground"
                  >
                    Custo / hora
                  </th>
                  <th
                    scope="col"
                    className="sticky top-0 z-10 bg-surface px-4 py-2.5 text-right text-[10px] font-medium text-muted-foreground"
                  >
                    Total mensal
                  </th>
                </tr>
              </thead>
              <tbody>
                {projection.rows.map((row) => (
                  <tr
                    key={row.hours}
                    className={row.hours === target ? "bg-primary/10 text-primary" : ""}
                  >
                    <th
                      scope="row"
                      className="border-b border-border px-4 py-1 text-left font-normal"
                    >
                      <button
                        type="button"
                        aria-label={`Simular ${row.hours} horas por mês`}
                        onClick={() => update(row.hours)}
                        className="flex min-h-11 min-w-11 items-center gap-2 font-medium"
                      >
                        {row.hours} h{row.hours === target && <Check size={13} />}
                      </button>
                    </th>
                    <td className="border-b border-border px-4 py-2.5 text-right font-normal num">
                      {hasCost ? money(row.fixedPerHour) : "—"}
                    </td>
                    <td className="border-b border-border px-4 py-2.5 text-right font-normal num">
                      {hasCost ? money(row.hourlyCost) : "—"}
                    </td>
                    <td className="border-b border-border px-4 py-2.5 text-right font-normal num">
                      {hasCost ? money(row.totalCost) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}

function ProjectionTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ value?: unknown }>;
  label?: ReactNode;
}) {
  const value = payload?.[0]?.value;
  return active && typeof value === "number" ? (
    <div className="flex flex-col gap-1 rounded-xl border border-border bg-popover px-3.5 py-3 text-xs shadow-lg">
      <span className="capitalize text-muted-foreground">{label} horas / mês</span>
      <strong className="font-semibold num">{money(value)} / h</strong>
    </div>
  ) : null;
}
function Empty({ text }: { text: string }) {
  return (
    <p className="mx-auto flex min-h-28 max-w-sm items-center justify-center px-3 py-6 text-center text-xs leading-relaxed text-muted-foreground">
      {text}
    </p>
  );
}
function State({ title, text, retry }: { title: string; text: string; retry?: () => void }) {
  return (
    <section className="panel flex min-h-80 flex-col items-center justify-center gap-3 p-8 text-center">
      <Plane size={32} className="text-primary" />
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="max-w-sm text-sm text-muted-foreground">{text}</p>
      {retry && (
        <button
          type="button"
          onClick={retry}
          className="mt-1 min-h-11 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
        >
          Tentar novamente
        </button>
      )}
    </section>
  );
}
function Skeleton() {
  return (
    <div className="space-y-5" role="status">
      <span className="sr-only">Carregando indicadores da aeronave</span>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <SkeletonBlock key={item} className="h-32" />
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.8fr)_minmax(280px,1fr)]">
        <SkeletonBlock className="h-80" />
        <SkeletonBlock className="h-80" />
      </div>
    </div>
  );
}

const VARIAVEIS_CURIOSIDADES = {
  "--bcp-card": "#141e22",
  "--bcp-border": "#ffffff1f",
  "--bcp-fg": "#edf1f5",
  "--bcp-muted": "#99a8b5",
  "--bcp-soft": "#ffffff0d",
  "--bcp-accent": "#c9f23b",
  "--bcp-heading": "#c9f23b",
} as CSSProperties;

function FlightPeriod({ year, selectedMonths }: { year: number; selectedMonths: number[] }) {
  const { aeronave, aeronaveId } = useAeronaveSelecionada();
  const diary = useDiario(
    aeronaveId,
    year,
    selectedMonths.length === 1 ? selectedMonths[0]! : null,
  );
  const meses = selectedMonths.map((month) => `${year}-${String(month).padStart(2, "0")}`);
  const voos = (diary.data?.voos ?? []).filter(
    (voo: VooDiario) =>
      (voo.aeronave_id
        ? voo.aeronave_id === aeronaveId
        : voo.matricula_registro === aeronave?.matricula_registro) &&
      (meses.length
        ? meses.includes(voo.data_registro.slice(0, 7))
        : voo.data_registro.startsWith(`${year}-`)),
  );
  const periodo = meses.length
    ? meses.map((mes) => monthLabel(mes, true)).join(" · ")
    : `Ano completo · ${year}`;
  return (
    <div className="bcp" style={VARIAVEIS_CURIOSIDADES}>
      <CuriosidadesVooCotista voos={voos} horas={null} periodo={periodo} />
    </div>
  );
}
