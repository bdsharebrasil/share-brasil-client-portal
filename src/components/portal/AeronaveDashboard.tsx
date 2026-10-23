import { hojeBrasilia, TIME_ZONE, usePortalClock } from "@/lib/clock";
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
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Compass,
  Fuel,
  Gauge,
  Layers3,
  MapPin,
  Plane,
  PlaneLanding,
  RotateCcw,
  Sparkles,
  Timer,
  TrendingUp,
  Trophy,
  Wallet,
} from "lucide-react";
import { ApiError, mensagemErro } from "@/lib/api";
import { centavos, data as formatData, horas } from "@/lib/format";
import { useAeronaveDashboard, useContexto } from "@/lib/queries";
import type { AeronaveDashboard as DashboardData } from "@/lib/portal-types";
import { Route } from "@/routes/_portal.aeronave";

type Tab = "panorama" | "projecao";
type IconType = typeof Gauge;
const anoAtual = () => Number(hojeBrasilia().slice(0, 4));

const numero = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
const percentual = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
const MIN_HOURS = 1;
const MAX_HOURS = 45;
const clampHours = (value: number) => Math.max(MIN_HOURS, Math.min(MAX_HOURS, Math.round(value)));

export function AeronaveDashboard() {
  usePortalClock();
  const anos = Array.from({ length: 6 }, (_, index) => anoAtual() - index);
  const { tab = "panorama", ano = anoAtual() } = Route.useSearch();
  const navigate = Route.useNavigate();
  const contextoQuery = useContexto();
  const participacoes = contextoQuery.data?.participacoes ?? [];
  const [aeronaveSelecionada, setAeronaveSelecionada] = useState("");
  const aeronaveId =
    participacoes.find((item) => item.aeronave_id === aeronaveSelecionada)?.aeronave_id ??
    participacoes[0]?.aeronave_id ??
    "";
  const dashboard = useAeronaveDashboard(aeronaveId, ano);
  const setTab = (value: Tab) =>
    void navigate({
      search: (previous) => ({ ...previous, tab: value }),
      replace: true,
    });
  const setAno = (value: number) =>
    void navigate({
      search: (previous) => ({ ...previous, ano: value }),
      replace: true,
    });
  const yearOptions = [...new Set([ano, ...anos])].sort((a, b) => b - a);
  const panelId = useId();

  return (
    <div className="apple-root">
      <style>{DASHBOARD_STYLES}</style>

      {/* Navigation Bar Header */}
      <header className="apple-nav-bar">
        <div className="apple-nav-content">
          <div className="apple-brand">Share Brasil</div>
          <div className="apple-nav-controls">
            {participacoes.length > 1 && (
              <label className="apple-picker">
                <select
                  aria-label="Selecionar aeronave"
                  value={aeronaveId}
                  onChange={(event) => setAeronaveSelecionada(event.target.value)}
                >
                  {participacoes.map((item) => (
                    <option key={item.aeronave_id} value={item.aeronave_id}>
                      {item.matricula_registro || item.modelo || "Aeronave"}
                    </option>
                  ))}
                </select>
                <ChevronDown size={14} />
              </label>
            )}
            <label className="apple-picker">
              <select
                aria-label="Selecionar ano"
                value={ano}
                onChange={(event) => setAno(Number(event.target.value))}
              >
                {yearOptions.map((year) => (
                  <option key={year} value={year}>{year}</option>
                ))}
              </select>
              <ChevronDown size={14} />
            </label>
          </div>
        </div>

        {/* Segmented Control */}
        <div className="apple-segmented-control-wrap">
          <div className="apple-segmented-control" role="tablist">
            {(
              [
                { value: "panorama", label: "Panorama" },
                { value: "projecao", label: "Projeção de custo" },
              ] as const
            ).map(({ value, label }) => (
              <button
                key={value}
                id={`${panelId}-${value}`}
                type="button"
                role="tab"
                aria-selected={tab === value}
                onClick={() => setTab(value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Main View Area */}
      <main className="apple-main-view">
        <div
          id={`${panelId}-panel`}
          role="tabpanel"
          aria-labelledby={`${panelId}-${tab}`}
          className="apple-tab-content"
        >
          {contextoQuery.isLoading && !contextoQuery.data ? (
            <DashboardLoading />
          ) : contextoQuery.isError ? (
            <DashboardState
              icon={Gauge}
              title="Não foi possível carregar."
              text="Houve um problema ao carregar seu perfil."
              retry={() => void contextoQuery.refetch()}
            />
          ) : !participacoes.length ? (
            <DashboardState
              icon={Plane}
              title="Nenhuma aeronave"
              text="Sua conta ainda não possui aeronaves vinculadas."
            />
          ) : dashboard.error ? (
            <DashboardState
              icon={Gauge}
              title="Erro nos indicadores"
              text={
                dashboard.error instanceof ApiError && dashboard.error.status === 404
                  ? "Aeronave não vinculada ao seu acesso."
                  : mensagemErro(dashboard.error)
              }
              retry={() => void dashboard.refetch()}
            />
          ) : dashboard.isLoading || !dashboard.data ? (
            <DashboardLoading />
          ) : (
            <div className="apple-view-transition" key={`${aeronaveId}-${ano}-${tab}`}>
              {tab === "panorama" ? (
                <Panorama data={dashboard.data} year={ano} />
              ) : (
                <CostProjection data={dashboard.data} />
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

function SectionHeading({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="apple-section-header">
      <h2>{title}</h2>
      {action && <div className="apple-section-action">{action}</div>}
    </div>
  );
}

function DashboardState({ icon: Icon, title, text, retry }: { icon: IconType; title: string; text: string; retry?: () => void }) {
  return (
    <section className="apple-empty-state">
      <div className="apple-empty-icon"><Icon size={40} /></div>
      <h3>{title}</h3>
      <p>{text}</p>
      {retry && (
        <button type="button" className="apple-btn-primary" onClick={retry}>
          Tentar novamente
        </button>
      )}
    </section>
  );
}

function Panorama({ data, year }: { data: DashboardData; year: number }) {
  const stats = data.estatisticas;
  const costPerFlight = stats.etapasRegistradas > 0 ? Math.round(stats.custoTotalCentavos / stats.etapasRegistradas) : 0;
  const showForecast = year === anoAtual();
  const elapsedDays = Math.max(1, Math.ceil((Date.parse(`${hojeBrasilia()}T00:00:00Z`) - Date.UTC(year, 0, 1)) / 86_400_000) + 1);
  const totalDays = new Date(Date.UTC(year, 2, 0, 12)).getUTCDate() === 29 ? 366 : 365;
  const factor = showForecast ? totalDays / Math.min(elapsedDays, totalDays) : 1;
  const forecastCost = stats.etapasRegistradas * factor > 0 ? Math.round((stats.custoTotalCentavos * factor) / (stats.etapasRegistradas * factor)) : 0;

  return (
    <div className="apple-layout-stack">
      {/* Gráfico principal no topo como destaque */}
      <MonthlyCostChart data={data} year={year} />

      <SectionHeading title="Estatísticas Operacionais" />
      <div className="apple-widget-grid">
        <WidgetCard icon={Timer} label="Tempo em voo" value={horas(stats.tempoVooHoras)} hint={`${horas(stats.horas)} totais`} color="blue" />
        <WidgetCard icon={Layers3} label="Etapas registradas" value={numero.format(stats.etapasRegistradas)} hint={`${numero.format(stats.voos)} voos`} color="green" />
        <WidgetCard icon={PlaneLanding} label="Pousos totais" value={numero.format(stats.pousos)} hint={`Ano ${year}`} color="orange" />
        <WidgetCard icon={Wallet} label="Custo / voo" value={centavos(costPerFlight)} hint="Sua cota" color="gray" />
      </div>

      <div className="apple-split-view">
        <div className="apple-list-group-wrapper">
          <SectionHeading title="Uso da Cota" />
          <UsageBalance usage={data.usoCota} />
        </div>
        {data.estatisticas.vooMaisLongo && (
          <div className="apple-list-group-wrapper">
            <SectionHeading title="Voo Mais Longo" />
            <LongestFlight flight={data.estatisticas.vooMaisLongo} />
          </div>
        )}
      </div>

      <div className="apple-split-view">
        {data.destinosMaisVisitados.length > 0 && (
          <div className="apple-list-group-wrapper">
            <SectionHeading title="Destinos Frequentes" action={<span className="apple-badge">Top {Math.min(5, data.destinosMaisVisitados.length)}</span>} />
            <div className="apple-list-group">
              {data.destinosMaisVisitados.slice(0, 5).map((item, index) => (
                <div key={item.destino} className="apple-list-item">
                  <div className="apple-list-content">
                    <span className="apple-list-title">{item.destino}</span>
                    <span className="apple-list-value">{item.quantidade} etapas</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {data.categorias.length > 0 && (
          <div className="apple-list-group-wrapper">
            <SectionHeading title="Distribuição de Custos" />
            <div className="apple-list-group">
              {data.categorias.map((item) => (
                <div key={item.categoria} className="apple-list-item">
                  <div className="apple-list-content">
                    <span className="apple-list-title">{item.categoria}</span>
                    <span className="apple-list-value">{centavos(item.valorCentavos)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function MonthlyCostChart({ data, year }: { data: DashboardData; year: number }) {
  const gradientId = `apple-cost-${useId().replace(/:/g, "")}`;
  const series = useMemo(() =>
    data.mensal.map((item) => ({
      ...item,
      rotulo: new Date(`${item.mes}-15T12:00:00Z`).toLocaleDateString("pt-BR", { month: "short", timeZone: TIME_ZONE }).replace(".", ""),
    })), [data.mensal]
  );
  const hasCosts = series.some((item) => item.custoHoraCentavos > 0);

  if (!hasCosts) return null;

  return (
    <section className="apple-chart-card">
      <div className="apple-chart-header">
        <div className="apple-chart-titles">
          <h3>Evolução do Custo por Hora</h3>
          <p>{year}</p>
        </div>
      </div>
      <div className="apple-chart-container">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={series} margin={{ top: 10, right: 0, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--apple-accent)" stopOpacity={0.25} />
                <stop offset="100%" stopColor="var(--apple-accent)" stopOpacity={0.0} />
              </linearGradient>
            </defs>
            <XAxis dataKey="rotulo" tick={{ fill: "var(--apple-muted)", fontSize: 12 }} axisLine={false} tickLine={false} minTickGap={20} />
            <Tooltip
              contentStyle={{ background: "var(--apple-elevated)", border: "0.5px solid var(--apple-border)", borderRadius: 12, color: "var(--apple-text)", fontSize: 13, boxShadow: "0 4px 14px rgba(0,0,0,0.2)" }}
              itemStyle={{ color: "var(--apple-text)", fontWeight: 600 }}
              cursor={{ stroke: "var(--apple-muted)", strokeDasharray: "4 4" }}
              formatter={(value) => [centavos(Number(value)), "Custo/hora"]}
              labelFormatter={(label) => String(label).toUpperCase()}
            />
            <Area type="monotone" dataKey="custoHoraCentavos" stroke="var(--apple-accent)" strokeWidth={3} fill={`url(#${gradientId})`} activeDot={{ r: 6, fill: "var(--apple-accent)", stroke: "var(--apple-bg)", strokeWidth: 2 }} connectNulls />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

function UsageBalance({ usage }: { usage: DashboardData["usoCota"] }) {
  return (
    <div className="apple-list-group">
      <div className="apple-list-item">
        <div className="apple-list-content">
          <span className="apple-list-title">Sua participação</span>
          <span className="apple-list-value">{percentual.format(usage.percentualSociedade)}%</span>
        </div>
      </div>
      <div className="apple-list-item">
        <div className="apple-list-content">
          <span className="apple-list-title">Uso registrado</span>
          <span className="apple-list-value">{percentual.format(usage.percentualUso)}%</span>
        </div>
      </div>
      <div className="apple-list-item">
        <div className="apple-list-content">
          <span className="apple-list-title">Balanço Final</span>
          <span className={`apple-list-value ${usage.diferencaPontos > 1 ? "apple-text-danger" : usage.diferencaPontos < -1 ? "apple-text-success" : ""}`}>
            {usage.diferencaPontos > 0 ? "+" : ""}{percentual.format(usage.diferencaPontos)} p.p.
          </span>
        </div>
      </div>
    </div>
  );
}

function LongestFlight({ flight }: { flight: DashboardData["estatisticas"]["vooMaisLongo"] }) {
  return (
    <div className="apple-list-group">
      <div className="apple-list-item apple-list-item-large">
        <div className="apple-list-icon-bg"><Plane size={20} /></div>
        <div className="apple-list-content-stack">
          <span className="apple-list-title">{flight.origem || "—"} para {flight.destino || "—"}</span>
          <span className="apple-list-subtitle">{formatData(flight.data)} • {horas(flight.horas)} de voo</span>
        </div>
      </div>
    </div>
  );
}

function WidgetCard({ icon: Icon, label, value, hint, color }: { icon: IconType; label: string; value: string; hint: string; color: string }) {
  return (
    <article className="apple-widget">
      <div className={`apple-widget-icon apple-color-${color}`}><Icon size={18} /></div>
      <div className="apple-widget-data">
        <p className="apple-widget-label">{label}</p>
        <strong className="apple-widget-value">{value}</strong>
        <p className="apple-widget-hint">{hint}</p>
      </div>
    </article>
  );
}

/* ---------------- PROJEÇÃO DE CUSTO (TELA 2) ---------------- */

function CostProjection({ data }: { data: DashboardData }) {
  const [target, setTarget] = useState(6);
  const projection = useMemo(() => buildProjection(data), [data]);
  const selected = projection.rows[target - 1]!;

  return (
    <div className="apple-layout-stack">
      <div className="apple-hero-section">
        <h2>Simulação de Custo</h2>
        <p>Ajuste as horas mensais projetadas para visualizar como o custo fixo se dilui na operação.</p>

        <div className="apple-slider-container">
          <div className="apple-slider-header">
            <span>{target} horas / mês</span>
          </div>
          <input
            className="apple-native-slider"
            type="range" min={MIN_HOURS} max={MAX_HOURS} step={1}
            value={target}
            onChange={(e) => setTarget(Number(e.target.value))}
            style={{ "--val": `${((target - MIN_HOURS) / (MAX_HOURS - MIN_HOURS)) * 100}%` } as CSSProperties}
          />
        </div>
      </div>

      <div className="apple-widget-grid">
        <WidgetCard icon={Gauge} label="Custo por hora simulado" value={centavos(selected.hourlyCost)} hint={`Base: ${target}h / mês`} color="blue" />
        <WidgetCard icon={Wallet} label="Total mensal projetado" value={centavos(selected.totalCost)} hint="Fixo + Variáveis" color="green" />
      </div>

      <SectionHeading title="Base de Cálculo" />
      <div className="apple-list-group">
        <div className="apple-list-item">
          <div className="apple-list-content">
            <span className="apple-list-title">Fixo Mensal</span>
            <span className="apple-list-value">{centavos(projection.fixedMonthly)}</span>
          </div>
        </div>
        <div className="apple-list-item">
          <div className="apple-list-content">
            <span className="apple-list-title">Variável por Hora</span>
            <span className="apple-list-value">{centavos(projection.variableHourly)}</span>
          </div>
        </div>
        <div className="apple-list-item">
          <div className="apple-list-content">
            <span className="apple-list-title">Combustível por Hora (Ref.)</span>
            <span className="apple-list-value">{projection.fuelHourly > 0 ? centavos(projection.fuelHourly) : "—"}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// Funções utilitárias (Mantidas intactas da sua lógica)
type ProjectionRow = { hours: number; fixedPerHour: number; variableHourly: number; extraHourly: number; hourlyCost: number; fuelHourly: number; totalCost: number; index: number | null; };
function buildProjection(data: DashboardData): { fixedMonthly: number; variableHourly: number; extraHourly: number; fuelHourly: number; rows: ProjectionRow[]; noCosts: boolean; } {
  const months = data.ano === anoAtual() ? Math.max(1, Number(hojeBrasilia().slice(5, 7))) : 12;
  const costs = data.projecaoCustos;
  const fixedMonthly = costs.fixoCentavos / months;
  const flownHours = data.estatisticas.horas;
  const variableHourly = flownHours > 0 ? (costs.variavelPorVooCentavos + costs.variavelPorHoraCentavos) / flownHours : 0;
  const extraHourly = flownHours > 0 ? costs.extraCentavos / flownHours : 0;
  const fuelHourly = flownHours > 0 ? costs.combustivelCentavos / flownHours : 0;
  const rows = Array.from({ length: MAX_HOURS }, (_, index) => {
    const hours = index + 1;
    const fixedPerHour = fixedMonthly / hours;
    const hourlyCost = fixedPerHour + variableHourly + extraHourly;
    return { hours, fixedPerHour, variableHourly, extraHourly, hourlyCost, fuelHourly, totalCost: hourlyCost * hours, index: fuelHourly > 0 ? hourlyCost / fuelHourly : null };
  });
  return { fixedMonthly, variableHourly, extraHourly, fuelHourly, rows, noCosts: costs.fixoCentavos + costs.variavelPorVooCentavos + costs.variavelPorHoraCentavos + costs.extraCentavos === 0 };
}

function DashboardLoading() {
  return (
    <div className="apple-loading-state">
      <div className="apple-spinner"></div>
    </div>
  );
}

const DASHBOARD_STYLES = `
:root {
  /* Apple System Colors - Adapts natively to light/dark */
  --apple-bg: #F2F2F7;
  --apple-elevated: #FFFFFF;
  --apple-text: #000000;
  --apple-muted: #8E8E93;
  --apple-border: rgba(60,60,67,0.18);
  --apple-accent: #007AFF;
  --apple-separator: rgba(60,60,67,0.12);
  
  --apple-blue: #007AFF;
  --apple-green: #34C759;
  --apple-orange: #FF9500;
  --apple-gray: #8E8E93;
}

@media (prefers-color-scheme: dark) {
  :root {
    --apple-bg: #000000;
    --apple-elevated: #1C1C1E;
    --apple-text: #FFFFFF;
    --apple-muted: #98989D;
    --apple-border: rgba(255,255,255,0.15);
    --apple-accent: #0A84FF;
    --apple-separator: rgba(84,84,88,0.65);
    
    --apple-blue: #0A84FF;
    --apple-green: #30D158;
    --apple-orange: #FF9F0A;
    --apple-gray: #98989D;
  }
}

.apple-root {
  background-color: var(--apple-bg);
  color: var(--apple-text);
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", sans-serif;
  min-height: 100dvh;
  font-size: 15px;
  -webkit-font-smoothing: antialiased;
}

.apple-root * { box-sizing: border-box; margin: 0; padding: 0; }
.apple-root button { border: none; background: transparent; cursor: pointer; font: inherit; }

/* Navigation & Header */
.apple-nav-bar {
  position: sticky;
  top: 0;
  background: #030810;
  backdrop-filter: saturate(180%) blur(20px);
  -webkit-backdrop-filter: saturate(180%) blur(20px);
  border-bottom: 0.5px solid var(--apple-separator);
  z-index: 100;
  padding-bottom: 12px;
}

.apple-nav-content {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: #050d17;
  padding: 16px 20px 12px;
  max-width: 900px;
  margin: 0 auto;
}

.apple-brand {
  font-size: 18px;
  font-weight: 600;
  letter-spacing: -0.02em;
}

.apple-nav-controls {
  display: flex;
  gap: 8px;
}

.apple-picker {
  background: var(--apple-separator);
  border-radius: 14px;
  padding: 6px 12px;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 500;
}
.apple-picker select {
  appearance: none; -webkit-appearance: none;
  background: transparent; border: none; color: inherit; font: inherit; outline: none;
}

/* Segmented Control iOS Style */
.apple-segmented-control-wrap {
  background: #030810;
  padding: 0 20px;
  max-width: 900px;
  margin: 0 auto;
}

.apple-segmented-control {
  display: flex;
  background: var(--apple-separator);
  border-radius: 9px;
  padding: 2px;
}

.apple-segmented-control button {
  flex: 1;
  padding: 6px 0;
  font-size: 13px;
  font-weight: 500;
  color: var(--apple-text);
  border-radius: 7px;
  transition: all 0.2s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.apple-segmented-control button[aria-selected="true"] {
  background: var(--apple-elevated);
  box-shadow: 0 3px 8px rgba(0,0,0,0.12), 0 1px 1px rgba(0,0,0,0.04);
}

/* Main Layout */
.apple-main-view {
  background: #030810;
  max-width: 900px;
  margin: 0 auto;
  padding: 24px 20px 60px;
}

.apple-layout-stack {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.apple-split-view {
  display: grid;
  grid-template-columns: 1fr;
  gap: 24px;
}
@media(min-width: 768px) {
  .apple-split-view { grid-template-columns: 1fr 1fr; }
}

.apple-view-transition {
  animation: apple-fade-in 0.3s ease-out;
}
@keyframes apple-fade-in {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}

/* Headings */
.apple-section-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  margin-bottom: 10px;
  padding-left: 16px;
}
.apple-section-header h2 {
  font-size: 18px;
  font-weight: 600;
  letter-spacing: -0.02em;
}

/* iOS Grouped List (Ajustes style) */
.apple-list-group-wrapper {
  display: flex;
  flex-direction: column;
}
.apple-list-group {
  background: var(--apple-elevated);
  border-radius: 12px;
  overflow: hidden;
}
.apple-list-item {
  display: flex;
  align-items: center;
  padding: 14px 16px;
  border-bottom: 0.5px solid var(--apple-separator);
}
.apple-list-item:last-child { border-bottom: none; }

.apple-list-content {
  display: flex;
  justify-content: space-between;
  width: 100%;
  font-size: 15px;
}
.apple-list-title { color: var(--apple-text); }
.apple-list-value { color: var(--apple-muted); }

.apple-list-item-large .apple-list-icon-bg {
  width: 32px; height: 32px;
  border-radius: 8px;
  background: var(--apple-blue);
  color: white;
  display: grid; place-items: center;
  margin-right: 14px;
}
.apple-list-content-stack { display: flex; flex-direction: column; }
.apple-list-subtitle { font-size: 13px; color: var(--apple-muted); margin-top: 2px; }

.apple-text-danger { color: var(--apple-danger); }
.apple-text-success { color: var(--apple-green); }

/* iOS Widgets Grid */
.apple-widget-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 14px;
}
@media(min-width: 600px) {
  .apple-widget-grid { grid-template-columns: repeat(4, 1fr); }
}

.apple-widget {
  background: var(--apple-elevated);
  border-radius: 20px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-height: 120px;
}
.apple-widget-icon {
  width: 28px; height: 28px;
  border-radius: 14px;
  display: grid; place-items: center;
  color: white;
  margin-bottom: auto;
}
.apple-color-blue { background: var(--apple-blue); }
.apple-color-green { background: var(--apple-green); }
.apple-color-orange { background: var(--apple-orange); }
.apple-color-gray { background: var(--apple-gray); }

.apple-widget-data { margin-top: 12px; }
.apple-widget-label { font-size: 12px; color: var(--apple-muted); font-weight: 500; }
.apple-widget-value { font-size: 20px; font-weight: 600; letter-spacing: -0.03em; margin: 2px 0; display: block; }
.apple-widget-hint { font-size: 11px; color: var(--apple-muted); }

/* Charts */
.apple-chart-card {
  background: var(--apple-elevated);
  border-radius: 20px;
  padding: 20px 20px 10px;
}
.apple-chart-header h3 { font-size: 16px; font-weight: 600; }
.apple-chart-header p { font-size: 14px; color: var(--apple-muted); margin-top: 2px; }
.apple-chart-container { height: 200px; margin-top: 20px; width: 100%; }

/* Hero Slider Section */
.apple-hero-section {
  text-align: center;
  padding: 30px 16px;
}
.apple-hero-section h2 { font-size: 28px; font-weight: 700; letter-spacing: -0.04em; }
.apple-hero-section p { color: var(--apple-muted); font-size: 15px; margin-top: 8px; max-width: 400px; margin-inline: auto; }

.apple-slider-container {
  margin-top: 30px;
  background: var(--apple-elevated);
  padding: 20px;
  border-radius: 20px;
}
.apple-slider-header { font-size: 17px; font-weight: 600; margin-bottom: 16px; }
.apple-native-slider {
  -webkit-appearance: none; appearance: none;
  width: 100%; height: 6px;
  background: linear-gradient(to right, var(--apple-accent) var(--val), var(--apple-separator) var(--val));
  border-radius: 4px; outline: none;
}
.apple-native-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 28px; height: 28px;
  border-radius: 50%;
  background: #FFFFFF;
  box-shadow: 0 2px 6px rgba(0,0,0,0.15), 0 0 1px rgba(0,0,0,0.2);
  cursor: pointer;
}

/* Empty States & Loading */
.apple-empty-state { text-align: center; padding: 60px 20px; }
.apple-empty-icon { color: var(--apple-muted); margin-bottom: 16px; }
.apple-empty-state h3 { font-size: 17px; font-weight: 600; }
.apple-empty-state p { color: var(--apple-muted); font-size: 14px; margin-top: 4px; }

.apple-loading-state { height: 400px; display: grid; place-items: center; }
.apple-spinner {
  width: 24px; height: 24px;
  border: 3px solid var(--apple-separator);
  border-top-color: var(--apple-accent);
  border-radius: 50%;
  animation: apple-spin 0.8s linear infinite;
}
@keyframes apple-spin { to { transform: rotate(360deg); } }
`;
