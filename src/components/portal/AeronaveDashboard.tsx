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
import type {
  AeronaveDashboard as DashboardData,
  Participacao,
} from "@/lib/portal-types";
import { Route } from "@/routes/_portal.aeronave";

type Tab = "panorama" | "projecao";
type IconType = typeof Gauge;
const anoAtual = new Date().getFullYear();
const anos = Array.from({ length: 6 }, (_, index) => anoAtual - index);
const numero = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
const percentual = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
const MIN_HOURS = 1;
const MAX_HOURS = 45;
const clampHours = (value: number) =>
  Math.max(MIN_HOURS, Math.min(MAX_HOURS, Math.round(value)));

export function AeronaveDashboard() {
  const { tab = "panorama", ano = anoAtual } = Route.useSearch();
  const navigate = Route.useNavigate();
  const contextoQuery = useContexto();
  const participacoes = contextoQuery.data?.participacoes ?? [];
  const [aeronaveSelecionada, setAeronaveSelecionada] = useState("");
  const aeronaveId =
    participacoes.find((item) => item.aeronave_id === aeronaveSelecionada)
      ?.aeronave_id ??
    participacoes[0]?.aeronave_id ??
    "";
  const aeronave = participacoes.find(
    (item) => item.aeronave_id === aeronaveId,
  );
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
    <div className="ad-root">
      <style>{DASHBOARD_STYLES}</style>
      <div className="ad-shell">
        <header className="ad-header">
          <div className="ad-brand">
            <span className="ad-brand-icon">
              <Plane size={20} aria-hidden="true" />
            </span>
            <div>
              SHARE BRASIL<span>Operação aérea</span>
            </div>
          </div>
          <span className="ad-edition">
            <span />
            Flight experience
          </span>
        </header>
        <div className="ad-page-heading">
          <div>
            <p className="ad-eyebrow">Uma visão da sua operação</p>
            <h1>
              Sua aeronave.
              <br />
              <span>Cada detalhe, em foco.</span>
            </h1>
            <p className="ad-description">
              Acompanhe seus voos, sua cota e o próximo cenário.
            </p>
          </div>
          <div className="ad-filters">
            {participacoes.length > 1 && (
              <label className="ad-select-label">
                <span>Aeronave</span>
                <span className="ad-select-wrap">
                  <Plane size={16} aria-hidden="true" />
                  <select
                    aria-label="Selecionar aeronave"
                    value={aeronaveId}
                    onChange={(event) =>
                      setAeronaveSelecionada(event.target.value)
                    }
                  >
                    {participacoes.map((item) => (
                      <option key={item.aeronave_id} value={item.aeronave_id}>
                        {item.matricula_registro || item.modelo || "Aeronave"}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={15} aria-hidden="true" />
                </span>
              </label>
            )}
            <label className="ad-select-label">
              <span>Período</span>
              <span className="ad-select-wrap">
                <CalendarDays size={16} aria-hidden="true" />
                <select
                  aria-label="Selecionar ano"
                  value={ano}
                  onChange={(event) => setAno(Number(event.target.value))}
                >
                  {yearOptions.map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
                <ChevronDown size={15} aria-hidden="true" />
              </span>
            </label>
          </div>
        </div>

        <div
          className="ad-segments"
          role="tablist"
          aria-label="Visões da aeronave"
        >
          {(
            [
              { value: "panorama", label: "Panorama", icon: Gauge },
              {
                value: "projecao",
                label: "Projeção de custo",
                icon: TrendingUp,
              },
            ] as const
          ).map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              id={`${panelId}-${value}`}
              type="button"
              role="tab"
              aria-selected={tab === value}
              aria-controls={`${panelId}-panel`}
              tabIndex={tab === value ? 0 : -1}
              onClick={() => setTab(value)}
              onKeyDown={(event) => {
                if (
                  ["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)
                ) {
                  event.preventDefault();
                  const next =
                    event.key === "Home"
                      ? "panorama"
                      : event.key === "End"
                        ? "projecao"
                        : value === "panorama"
                          ? "projecao"
                          : "panorama";
                  setTab(next);
                  document.getElementById(`${panelId}-${next}`)?.focus();
                }
              }}
            >
              <Icon size={16} aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>

        <div
          id={`${panelId}-panel`}
          role="tabpanel"
          aria-labelledby={`${panelId}-${tab}`}
          className="ad-content"
        >
          {contextoQuery.isLoading && !contextoQuery.data ? (
            <DashboardLoading />
          ) : contextoQuery.isError ? (
            <DashboardState
              icon={Gauge}
              title="Vamos tentar novamente?"
              text="Não foi possível carregar seu perfil."
              retry={() => {
                void contextoQuery.refetch();
              }}
            />
          ) : !participacoes.length ? (
            <DashboardState
              icon={Plane}
              title="Sua próxima experiência começa aqui."
              text="Nenhuma aeronave está vinculada ao seu perfil neste momento."
            />
          ) : dashboard.error ? (
            <DashboardState
              icon={Gauge}
              title="Não foi possível carregar os indicadores."
              text={
                dashboard.error instanceof ApiError &&
                dashboard.error.status === 404
                  ? "Esta aeronave não está vinculada ao seu acesso."
                  : mensagemErro(dashboard.error)
              }
              retry={() => {
                void dashboard.refetch();
              }}
            />
          ) : dashboard.isLoading || !dashboard.data ? (
            <DashboardLoading />
          ) : (
            <div className="ad-stack ad-enter" key={`${aeronaveId}-${ano}`}>
              <AircraftBanner
                aircraft={aeronave}
                data={dashboard.data}
                year={ano}
              />
              {tab === "panorama" ? (
                <Panorama data={dashboard.data} year={ano} />
              ) : (
                <CostProjection data={dashboard.data} />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function SectionHeading({
  icon: Icon,
  title,
  subtitle,
  action,
}: {
  icon: IconType;
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="ad-section-heading">
      <div className="ad-section-heading-copy">
        <span className="ad-section-icon">
          <Icon size={18} aria-hidden="true" />
        </span>
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

function DashboardState({
  icon: Icon,
  title,
  text,
  retry,
}: {
  icon: IconType;
  title: string;
  text: string;
  retry?: () => void;
}) {
  return (
    <section className="ad-card ad-state" role={retry ? "alert" : "status"}>
      <span className="ad-state-icon">
        <Icon size={30} aria-hidden="true" />
      </span>
      <h2>{title}</h2>
      <p>{text}</p>
      {retry && (
        <button type="button" className="ad-button" onClick={retry}>
          <RotateCcw size={15} aria-hidden="true" />
          Tentar novamente
        </button>
      )}
    </section>
  );
}

function AircraftBanner({
  aircraft,
  data,
  year,
}: {
  aircraft: Participacao | undefined;
  data: DashboardData;
  year: number;
}) {
  const image = data.aeronave.url_imagem || aircraft?.url_imagem;
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const title =
    [data.aeronave.fabricante, data.aeronave.modelo]
      .filter(Boolean)
      .join(" ") ||
    [aircraft?.fabricante, aircraft?.modelo].filter(Boolean).join(" ") ||
    "Aeronave Share Brasil";
  return (
    <section className="ad-aircraft-banner" aria-label="Sua aeronave">
      {image && failedImage !== image ? (
        <img
          src={image}
          alt=""
          className="ad-aircraft-image"
          onError={() => setFailedImage(image)}
        />
      ) : (
        <Plane
          className="ad-aircraft-watermark"
          size={240}
          aria-hidden="true"
        />
      )}
      <div className="ad-banner-shade" />
      <div className="ad-banner-content">
        <div className="ad-badges">
          <span className="ad-pill ad-pill--blue">
            <Plane size={13} aria-hidden="true" />
            Sua aeronave
          </span>
          {data.aeronave.tipo_aeronave && (
            <span className="ad-pill">
              {data.aeronave.tipo_aeronave.replaceAll("_", " ")}
            </span>
          )}
        </div>
        <div className="ad-banner-bottom">
          <div>
            <p className="ad-registration">
              {data.aeronave.matricula_registro ||
                aircraft?.matricula_registro ||
                "—"}
            </p>
            <p className="ad-aircraft-name">
              {title}
              {data.aeronave.ano ? ` · ${data.aeronave.ano}` : ""}
            </p>
          </div>
          <dl className="ad-hero-facts">
            <div>
              <dt>
                <MapPin size={13} aria-hidden="true" />
                Base
              </dt>
              <dd>{data.aeronave.base || "Não informada"}</dd>
            </div>
            <div>
              <dt>
                <CalendarDays size={13} aria-hidden="true" />
                Ano analisado
              </dt>
              <dd>{year}</dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  );
}

function Panorama({ data, year }: { data: DashboardData; year: number }) {
  const stats = data.estatisticas;
  const costPerFlight =
    stats.etapasRegistradas > 0
      ? Math.round(stats.custoTotalCentavos / stats.etapasRegistradas)
      : 0;
  const showForecast = year === anoAtual;
  const elapsedDays = Math.max(
    1,
    Math.ceil((Date.now() - new Date(year, 0, 1).getTime()) / 86_400_000) + 1,
  );
  const totalDays = new Date(year, 2, 0).getDate() === 29 ? 366 : 365;
  const factor = showForecast
    ? totalDays / Math.min(elapsedDays, totalDays)
    : 1;
  const forecastFlights = stats.etapasRegistradas * factor;
  const forecastCost =
    forecastFlights > 0
      ? Math.round((stats.custoTotalCentavos * factor) / forecastFlights)
      : 0;
  const destinationMax = Math.max(
    1,
    ...data.destinosMaisVisitados.map((item) => item.quantidade),
  );
  const categoryMax = Math.max(
    1,
    ...data.categorias.map((item) => item.valorCentavos),
  );

  return (
    <div className="ad-stack">
      <div className="ad-metric-grid">
        <MetricCard
          icon={Timer}
          label="Tempo em voo"
          value={horas(stats.tempoVooHoras)}
          hint={`${horas(stats.horas)} de tempo total registrado`}
          accent="blue"
          index={0}
        />
        <MetricCard
          icon={Layers3}
          label="Etapas registradas"
          value={numero.format(stats.etapasRegistradas)}
          hint={`${numero.format(stats.voos)} trechos no diário`}
          accent="mint"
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
          value={centavos(costPerFlight)}
          hint="Sua participação no período"
          accent="purple"
          index={3}
        />
      </div>

      {showForecast && (
        <section className="ad-card ad-forecast">
          <SectionHeading
            icon={Sparkles}
            title={`No ritmo atual, ${year} deve fechar com…`}
            subtitle="Projeção anual a partir dos registros acumulados até hoje."
            action={<span className="ad-pill ad-pill--mint">Estimativa</span>}
          />
          <div className="ad-forecast-grid">
            <ForecastValue
              icon={Clock3}
              label="Horas operadas"
              value={`${numero.format(stats.horas * factor)} h`}
            />
            <ForecastValue
              icon={PlaneLanding}
              label="Pousos"
              value={numero.format(stats.pousos * factor)}
            />
            <ForecastValue
              icon={Timer}
              label="Tempo no ar"
              value={horas(stats.tempoVooHoras * factor)}
            />
            <ForecastValue
              icon={Wallet}
              label="Custo médio por voo"
              value={centavos(forecastCost)}
            />
          </div>
        </section>
      )}

      <div className="ad-two-columns">
        <MonthlyCostChart data={data} year={year} />
        <UsageBalance usage={data.usoCota} />
      </div>

      <div className="ad-two-columns">
        <section className="ad-card">
          <SectionHeading
            icon={Compass}
            title="Destinos mais visitados"
            subtitle="Destinos fora da base da aeronave."
            action={
              <span className="ad-pill">
                TOP {Math.min(5, data.destinosMaisVisitados.length)}
              </span>
            }
          />
          {data.destinosMaisVisitados.length ? (
            <ol className="ad-destinations">
              {data.destinosMaisVisitados.slice(0, 5).map((item, index) => (
                <li key={item.destino}>
                  <span
                    className={`ad-rank ${index === 0 ? "ad-rank--first" : ""}`}
                  >
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <div className="ad-destination-label">
                      <strong>{item.destino}</strong>
                      <span>
                        {item.quantidade}{" "}
                        {item.quantidade === 1 ? "etapa" : "etapas"}
                      </span>
                    </div>
                    <div className="ad-track">
                      <span
                        style={{
                          width: `${Math.max(0, Math.min(100, (item.quantidade / destinationMax) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <InlineEmpty
              icon={MapPin}
              title="Ainda sem destinos fora da base."
              text="Os próximos destinos registrados aparecerão aqui."
            />
          )}
        </section>
        <LongestFlight flight={stats.vooMaisLongo} />
      </div>

      {data.categorias.length > 0 && (
        <section className="ad-card">
          <SectionHeading
            icon={Wallet}
            title="Onde sua cota investiu"
            subtitle={`Distribuição dos custos no ano de ${year}.`}
          />
          <div className="ad-category-grid">
            {data.categorias.map((item, index) => (
              <div
                key={item.categoria}
                className={`ad-category ad-accent-${["blue", "mint", "gold", "purple"][index % 4]}`}
              >
                <p>{item.categoria}</p>
                <strong>{centavos(item.valorCentavos)}</strong>
                <div className="ad-track">
                  <span
                    style={{
                      width: `${Math.max(0, Math.min(100, (item.valorCentavos / categoryMax) * 100))}%`,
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

function MonthlyCostChart({
  data,
  year,
}: {
  data: DashboardData;
  year: number;
}) {
  const gradientId = `ad-cost-${useId().replace(/:/g, "")}`;
  const series = useMemo(
    () =>
      data.mensal.map((item) => ({
        ...item,
        rotulo: new Date(`${item.mes}-15T12:00:00`)
          .toLocaleDateString("pt-BR", { month: "short" })
          .replace(".", ""),
      })),
    [data.mensal],
  );
  const [selectedMonth, setSelectedMonth] = useState(
    () =>
      data.mensal.filter((item) => item.custoHoraCentavos > 0).at(-1)?.mes ??
      data.mensal[0]?.mes ??
      "",
  );
  const selected =
    series.find((item) => item.mes === selectedMonth) ?? series.at(-1);
  const hasCosts = series.some((item) => item.custoHoraCentavos > 0);
  return (
    <section className="ad-card ad-chart-card">
      <SectionHeading
        icon={TrendingUp}
        title="Evolução do custo por hora"
        subtitle="Rateios da sua cota divididos pelas horas operadas."
        action={<span className="ad-pill">{year}</span>}
      />
      {hasCosts ? (
        <>
          <div className="ad-chart-summary">
            <output aria-live="polite">
              <span>Custo por hora · {selected?.rotulo || "—"}</span>
              <strong>
                {selected ? centavos(selected.custoHoraCentavos) : "—"}
              </strong>
            </output>
            <label className="ad-select-wrap ad-month-select">
              <select
                aria-label="Mês do custo por hora"
                value={selected?.mes ?? ""}
                onChange={(event) => setSelectedMonth(event.target.value)}
              >
                {series.map((item) => (
                  <option key={item.mes} value={item.mes}>
                    {item.rotulo.toLocaleUpperCase("pt-BR")}
                  </option>
                ))}
              </select>
              <ChevronDown size={14} aria-hidden="true" />
            </label>
          </div>
          <div className="ad-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={series}
                margin={{ top: 12, right: 6, bottom: 0, left: -14 }}
              >
                <defs>
                  <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#79b8ff" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#79b8ff" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  stroke="#26354a"
                  strokeDasharray="3 5"
                  vertical={false}
                />
                <XAxis
                  dataKey="rotulo"
                  tick={{ fill: "#91a3bb", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={18}
                />
                <YAxis
                  tick={{ fill: "#91a3bb", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  width={73}
                  tickFormatter={(value: number) =>
                    centavos(value).replace(",00", "")
                  }
                />
                <Tooltip
                  contentStyle={{
                    background: "#142136",
                    border: "1px solid #314660",
                    borderRadius: 16,
                    color: "#e8eef8",
                    fontSize: 12,
                  }}
                  itemStyle={{ color: "#b3d7ff" }}
                  cursor={{ stroke: "#91bfff", strokeDasharray: "4 4" }}
                  formatter={(value) => [
                    centavos(Number(value)),
                    "Custo / hora",
                  ]}
                  labelFormatter={(label) =>
                    String(label).toLocaleUpperCase("pt-BR")
                  }
                />
                <Area
                  type="monotone"
                  dataKey="custoHoraCentavos"
                  stroke="#79b8ff"
                  strokeWidth={2.5}
                  fill={`url(#${gradientId})`}
                  activeDot={{ r: 5, stroke: "#d2e8ff", strokeWidth: 2 }}
                  connectNulls
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <p className="ad-footnote">
            Toque no gráfico ou selecione um mês para consultar os valores.
          </p>
        </>
      ) : (
        <InlineEmpty
          icon={TrendingUp}
          title="Ainda sem custos por hora."
          text="A evolução aparecerá quando houver horas e rateios no período."
        />
      )}
    </section>
  );
}

function UsageBalance({ usage }: { usage: DashboardData["usoCota"] }) {
  const exceeded = usage.diferencaPontos > 1;
  const below = usage.diferencaPontos < -1;
  const status = exceeded
    ? "Uso acima da cota"
    : below
      ? "Uso abaixo da cota"
      : "Uso equilibrado";
  return (
    <section className="ad-card">
      <SectionHeading
        icon={Gauge}
        title="Balanço da sua cota"
        subtitle="Sua participação comparada ao uso registrado."
      />
      <div
        className={`ad-balance-badge ${exceeded ? "ad-tone-gold" : below ? "ad-tone-mint" : "ad-tone-blue"}`}
      >
        {exceeded ? (
          <ArrowUpRight size={15} aria-hidden="true" />
        ) : (
          <ArrowDownRight size={15} aria-hidden="true" />
        )}
        {status}
      </div>
      <div className="ad-balance-lines">
        <BalanceLine
          label="Sua participação"
          value={usage.percentualSociedade}
          detail="da aeronave"
          tone="gold"
        />
        <BalanceLine
          label="Seu uso registrado"
          value={usage.percentualUso}
          detail="das horas voadas"
          tone="blue"
        />
      </div>
      <dl className="ad-balance-footer">
        <div>
          <dt>Uso no período</dt>
          <dd>{horas(usage.horasCotista)}</dd>
          <span>{usage.etapasCotista} etapas</span>
        </div>
        <div>
          <dt>Diferença</dt>
          <dd
            className={exceeded ? "ad-tone-gold" : below ? "ad-tone-mint" : ""}
          >
            {usage.diferencaPontos > 0 ? "+" : ""}
            {percentual.format(usage.diferencaPontos)} <small>p.p.</small>
          </dd>
          <span>uso vs. participação</span>
        </div>
      </dl>
      <details className="ad-details">
        <summary>
          Como este balanço é calculado
          <ChevronDown size={14} aria-hidden="true" />
        </summary>
        <p>
          Considera o cotista identificado nos lançamentos do diário de bordo.
          Voos sem cotista identificado não são atribuídos.
        </p>
      </details>
    </section>
  );
}

function BalanceLine({
  label,
  value,
  detail,
  tone,
}: {
  label: string;
  value: number;
  detail: string;
  tone: "gold" | "blue";
}) {
  return (
    <div className={`ad-balance-line ad-accent-${tone}`}>
      <div>
        <span>{label}</span>
        <strong>
          {percentual.format(value)}%<small>{detail}</small>
        </strong>
      </div>
      <div
        className="ad-track"
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.min(100, Math.max(0, value))}
        aria-valuetext={`${percentual.format(value)}% ${detail}`}
      >
        <span style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
      </div>
    </div>
  );
}

function LongestFlight({
  flight,
}: {
  flight: DashboardData["estatisticas"]["vooMaisLongo"];
}) {
  return (
    <section className="ad-card ad-longest">
      <SectionHeading
        icon={Trophy}
        title="Seu voo mais longo"
        subtitle="Um destaque entre os registros do ano."
      />
      {flight ? (
        <>
          <div className="ad-longest-duration">
            <span>
              <Plane size={24} aria-hidden="true" />
            </span>
            <div>
              <strong>{horas(flight.horas)}</strong>
              <p>Tempo de voo · {formatData(flight.data)}</p>
            </div>
          </div>
          <div className="ad-route">
            <strong>{flight.origem || "—"}</strong>
            <span>
              <Plane size={18} aria-hidden="true" />
            </span>
            <strong>{flight.destino || "—"}</strong>
          </div>
        </>
      ) : (
        <InlineEmpty
          icon={Trophy}
          title="Seu próximo destaque está por vir."
          text="O voo mais longo será mostrado quando houver uma etapa registrada."
        />
      )}
    </section>
  );
}

function HoursStepper({
  value,
  onChange,
}: {
  value: number;
  onChange: (value: number) => void;
}) {
  const id = useId();
  // O rascunho pode ficar vazio. Somente valores válidos atualizam os cálculos.
  const [draft, setDraft] = useState(String(value));
  useEffect(() => {
    setDraft(String(value));
  }, [value]);
  const commit = () => {
    const parsed = Number(draft);
    const next =
      draft.trim() && Number.isFinite(parsed) ? clampHours(parsed) : value;
    setDraft(String(next));
    onChange(next);
  };
  const step = (delta: number) => {
    const next = clampHours(value + delta);
    setDraft(String(next));
    onChange(next);
  };
  return (
    <div className="ad-hours-control">
      <label id={`${id}-label`} htmlFor={`${id}-hours`}>
        Horas projetadas por mês
      </label>
      <div className="ad-stepper">
        <button
          type="button"
          className="ad-arrow-button"
          aria-label="Diminuir horas projetadas"
          disabled={value <= MIN_HOURS}
          onClick={() => step(-1)}
        >
          <ChevronLeft size={23} aria-hidden="true" />
        </button>
        <div>
          <input
            id={`${id}-hours`}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            role="spinbutton"
            aria-labelledby={`${id}-label`}
            aria-describedby={`${id}-hint`}
            aria-valuemin={MIN_HOURS}
            aria-valuemax={MAX_HOURS}
            aria-valuenow={draft === "" ? undefined : value}
            value={draft}
            onFocus={(event) => event.currentTarget.select()}
            onChange={(event) => {
              const raw = event.target.value;
              if (!/^\d{0,3}$/.test(raw)) return;
              setDraft(raw);
              const parsed = Number(raw);
              if (raw !== "" && parsed >= MIN_HOURS && parsed <= MAX_HOURS)
                onChange(parsed);
            }}
            onBlur={commit}
            onKeyDown={(event) => {
              if (event.key === "ArrowUp" || event.key === "ArrowDown") {
                event.preventDefault();
                step(event.key === "ArrowUp" ? 1 : -1);
              }
              if (event.key === "Enter") {
                event.preventDefault();
                commit();
                event.currentTarget.blur();
              }
              if (event.key === "Escape") {
                event.preventDefault();
                setDraft(String(value));
              }
            }}
          />
          <span>h / mês</span>
        </div>
        <button
          type="button"
          className="ad-arrow-button"
          aria-label="Aumentar horas projetadas"
          disabled={value >= MAX_HOURS}
          onClick={() => step(1)}
        >
          <ChevronRight size={23} aria-hidden="true" />
        </button>
      </div>
      <p id={`${id}-hint`}>De 1 a 45 horas. Digite ou use as setas.</p>
    </div>
  );
}

type ProjectionRow = {
  hours: number;
  fixedPerHour: number;
  variableHourly: number;
  extraHourly: number;
  hourlyCost: number;
  fuelHourly: number;
  totalCost: number;
  index: number | null;
};

function buildProjection(data: DashboardData): {
  fixedMonthly: number;
  variableHourly: number;
  extraHourly: number;
  fuelHourly: number;
  rows: ProjectionRow[];
  noCosts: boolean;
} {
  const months =
    data.ano === anoAtual ? Math.max(1, new Date().getMonth() + 1) : 12;
  const costs = data.projecaoCustos;
  const fixedMonthly = costs.fixoCentavos / months;
  const flownHours = data.estatisticas.horas;
  const variableHourly =
    flownHours > 0
      ? (costs.variavelPorVooCentavos + costs.variavelPorHoraCentavos) /
        flownHours
      : 0;
  const extraHourly = flownHours > 0 ? costs.extraCentavos / flownHours : 0;
  const fuelHourly =
    flownHours > 0 ? costs.combustivelCentavos / flownHours : 0;
  const rows = Array.from({ length: MAX_HOURS }, (_, index) => {
    const hours = index + 1;
    const fixedPerHour = fixedMonthly / hours;
    const hourlyCost = fixedPerHour + variableHourly + extraHourly;
    return {
      hours,
      fixedPerHour,
      variableHourly,
      extraHourly,
      hourlyCost,
      fuelHourly,
      totalCost: hourlyCost * hours,
      index: fuelHourly > 0 ? hourlyCost / fuelHourly : null,
    };
  });
  return {
    fixedMonthly,
    variableHourly,
    extraHourly,
    fuelHourly,
    rows,
    noCosts:
      costs.fixoCentavos +
        costs.variavelPorVooCentavos +
        costs.variavelPorHoraCentavos +
        costs.extraCentavos ===
      0,
  };
}

function CostProjection({ data }: { data: DashboardData }) {
  const [target, setTarget] = useState(6);
  const projection = useMemo(() => buildProjection(data), [data]);
  const selected = projection.rows[target - 1]!;
  const base = projection.rows[0]!;
  const savings =
    base.hourlyCost > 0
      ? Math.max(0, (1 - selected.hourlyCost / base.hourlyCost) * 100)
      : 0;
  const id = useId();
  return (
    <div className="ad-stack">
      <section className="ad-card ad-projection-intro">
        <div className="ad-projection-heading">
          <div>
            <p className="ad-eyebrow">
              <TrendingUp size={15} aria-hidden="true" />
              Simulador da sua cota
            </p>
            <h2>
              Mais horas.
              <br />
              <span>Outra perspectiva de custo.</span>
            </h2>
            <p>
              Ajuste as horas mensais e veja como o custo fixo se distribui na
              sua operação.
            </p>
          </div>
          <HoursStepper value={target} onChange={setTarget} />
        </div>
        <div className="ad-slider-row">
          <label htmlFor={`${id}-range`}>Explore seu cenário</label>
          <output htmlFor={`${id}-range`}>{target} h / mês</output>
        </div>
        <input
          id={`${id}-range`}
          aria-label="Ajustar horas projetadas"
          className="ad-range"
          type="range"
          min={MIN_HOURS}
          max={MAX_HOURS}
          step={1}
          value={target}
          onChange={(event) => setTarget(Number(event.target.value))}
          style={
            {
              "--ad-range-progress": `${((target - MIN_HOURS) / (MAX_HOURS - MIN_HOURS)) * 100}%`,
            } as CSSProperties
          }
        />
        <div className="ad-presets" aria-label="Atalhos de horas projetadas">
          {[1, 5, 10, 20, 30, 45].map((hours) => (
            <button
              key={hours}
              type="button"
              aria-pressed={target === hours}
              onClick={() => setTarget(hours)}
            >
              {hours} h
            </button>
          ))}
        </div>
        {projection.noCosts ? (
          <p className="ad-notice" role="status">
            Ainda não há custos classificados para esta cota. Os resultados
            ficarão zerados até que existam lançamentos.
          </p>
        ) : data.estatisticas.horas <= 0 ? (
          <p className="ad-notice" role="status">
            Ainda não há horas registradas para calcular as parcelas variáveis.
            A projeção mostra apenas os custos fixos disponíveis.
          </p>
        ) : (
          <dl className="ad-projection-base">
            <ProjectionSummary
              label="Fixo por mês"
              value={centavos(projection.fixedMonthly)}
            />
            <ProjectionSummary
              label="Variável por hora"
              value={centavos(projection.variableHourly)}
            />
            <ProjectionSummary
              label="Extra por hora"
              value={centavos(projection.extraHourly)}
            />
            <ProjectionSummary
              label="Combustível por hora"
              value={
                projection.fuelHourly > 0
                  ? centavos(projection.fuelHourly)
                  : "Sem referência"
              }
            />
          </dl>
        )}
      </section>

      <section
        className="ad-selected-grid"
        aria-label="Resultado da projeção"
        aria-live="polite"
        aria-atomic="true"
      >
        <SelectedMetric
          key={`hour-${target}`}
          icon={Gauge}
          label={`Custo por hora · ${target} h/mês`}
          value={centavos(selected.hourlyCost)}
          hint={
            savings > 0
              ? `${percentual.format(savings)}% menor que no cenário de 1 h/mês`
              : "Custo operacional para as horas selecionadas"
          }
          featured
        />
        <SelectedMetric
          key={`month-${target}`}
          icon={Wallet}
          label="Total mensal projetado"
          value={centavos(selected.totalCost)}
          hint={`Projeção para ${target} ${target === 1 ? "hora" : "horas"} no mês`}
        />
        <SelectedMetric
          key={`index-${target}`}
          icon={Fuel}
          label="Índice vs. combustível"
          value={
            selected.index !== null ? `${numero.format(selected.index)}×` : "—"
          }
          hint={
            selected.index !== null
              ? "Custo por hora dividido pelo combustível por hora"
              : "Sem referência de combustível no período"
          }
        />
      </section>

      <ProjectionTable
        title="Projeção de custo"
        subtitle="Compare como os componentes por hora mudam em cada cenário."
        icon={Wallet}
        columns={[
          "Horas / mês",
          "Fixo / hora",
          "Variável / hora",
          "Extra / hora",
          "Total / hora",
        ]}
        rows={projection.rows.map((row) => [
          String(row.hours),
          centavos(row.fixedPerHour),
          centavos(row.variableHourly),
          centavos(row.extraHourly),
          centavos(row.hourlyCost),
        ])}
        target={target}
        onSelect={setTarget}
      />
      <ProjectionTable
        title="Índice de custo"
        subtitle="Compare o custo operacional com o combustível médio por hora."
        icon={Fuel}
        columns={[
          "Horas / mês",
          "Combustível / hora",
          "Custo / hora",
          "Total / mês",
          "Índice",
        ]}
        rows={projection.rows.map((row) => [
          String(row.hours),
          projection.fuelHourly > 0 ? centavos(row.fuelHourly) : "—",
          centavos(row.hourlyCost),
          centavos(row.totalCost),
          row.index !== null ? `${numero.format(row.index)}×` : "—",
        ])}
        target={target}
        onSelect={setTarget}
      />
      <details className="ad-card ad-details ad-method">
        <summary>
          Entenda esta projeção
          <ChevronDown size={16} aria-hidden="true" />
        </summary>
        <p>
          Estimativa informativa, sem valor de orçamento ou cobrança. O custo
          fixo usa a média mensal dos rateios classificados como fixos. Os
          custos variáveis e extras são divididos pelas horas registradas no
          período. O índice é a razão entre o custo operacional por hora e o
          combustível médio por hora. Base de cálculo: {data.ano}.
        </p>
      </details>
    </div>
  );
}

function ProjectionSummary({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function SelectedMetric({
  icon: Icon,
  label,
  value,
  hint,
  featured = false,
}: {
  icon: IconType;
  label: string;
  value: string;
  hint: string;
  featured?: boolean;
}) {
  return (
    <article
      className={`ad-card ad-selected-card ad-enter ${featured ? "ad-selected-card--featured" : ""}`}
    >
      <span className="ad-section-icon">
        <Icon size={19} aria-hidden="true" />
      </span>
      <p className="ad-selected-label">{label}</p>
      <strong className="ad-selected-value">{value}</strong>
      <p className="ad-selected-hint">{hint}</p>
    </article>
  );
}

function ProjectionTable({
  title,
  subtitle,
  icon: Icon,
  columns,
  rows,
  target,
  onSelect,
}: {
  title: string;
  subtitle: string;
  icon: IconType;
  columns: string[];
  rows: string[][];
  target: number;
  onSelect: (hours: number) => void;
}) {
  const id = useId();
  const selected = rows[target - 1]!;
  const chipStrip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Move somente a faixa de cenários, sem deslocar a página ou a outra tabela.
    const strip = chipStrip.current;
    const chip = strip?.querySelector<HTMLElement>(`[data-hours="${target}"]`);
    if (!strip || !chip) return;
    if (
      chip.offsetLeft < strip.scrollLeft ||
      chip.offsetLeft + chip.offsetWidth > strip.scrollLeft + strip.clientWidth
    )
      strip.scrollTo({
        left: Math.max(
          0,
          chip.offsetLeft - strip.clientWidth / 2 + chip.offsetWidth / 2,
        ),
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
      });
  }, [target]);
  return (
    <section
      className="ad-card ad-projection-table"
      aria-labelledby={`${id}-title`}
    >
      <SectionHeading
        icon={Icon}
        title={title}
        subtitle={subtitle}
        action={
          <span className="ad-pill ad-pill--blue">{rows.length} cenários</span>
        }
      />
      <h3 id={`${id}-title`} className="ad-sr-only">
        {title}: comparação de cenários
      </h3>
      <div className="ad-scenario-bar">
        <div>
          <span>Cenário selecionado</span>
          <strong>
            {target} {target === 1 ? "hora" : "horas"} / mês
          </strong>
        </div>
        <div className="ad-scenario-arrows">
          <button
            type="button"
            className="ad-arrow-button"
            aria-label={`${title}: cenário anterior`}
            disabled={target <= MIN_HOURS}
            onClick={() => onSelect(target - 1)}
          >
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="ad-arrow-button"
            aria-label={`${title}: próximo cenário`}
            disabled={target >= MAX_HOURS}
            onClick={() => onSelect(target + 1)}
          >
            <ChevronRight size={20} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="ad-mobile-scenarios">
        <div
          ref={chipStrip}
          className="ad-scenario-chips"
          role="group"
          aria-label={`Selecionar cenário de ${title.toLowerCase()}`}
        >
          {rows.map((row) => (
            <button
              key={row[0]}
              type="button"
              data-hours={row[0]}
              aria-pressed={Number(row[0]) === target}
              aria-label={`${title}: selecionar ${row[0]} horas por mês`}
              onClick={() => onSelect(Number(row[0]))}
            >
              {row[0]} h
            </button>
          ))}
        </div>
        <dl className="ad-mobile-values ad-enter" key={target}>
          {selected.slice(1).map((cell, index) => (
            <div
              key={columns[index + 1]}
              className={
                index === selected.length - 2 ? "ad-mobile-value--total" : ""
              }
            >
              <dt>{columns[index + 1]}</dt>
              <dd>{cell}</dd>
            </div>
          ))}
        </dl>
        <p className="ad-footnote">
          Deslize os cenários ou use as setas para comparar.
        </p>
      </div>
      <div
        className="ad-table-scroll"
        role="region"
        aria-label={`${title}: tabela completa`}
        tabIndex={0}
      >
        <table>
          <caption className="ad-sr-only">
            {title}. Selecione as horas na primeira coluna para atualizar a
            projeção.
          </caption>
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column} scope="col">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const active = Number(row[0]) === target;
              return (
                <tr
                  key={row[0]}
                  className={active ? "ad-row--selected" : ""}
                  onClick={() => onSelect(Number(row[0]))}
                >
                  <th scope="row">
                    <button
                      type="button"
                      aria-label={`${title}: simular ${row[0]} horas por mês`}
                      aria-pressed={active}
                      onClick={() => onSelect(Number(row[0]))}
                    >
                      {active && <Check size={13} aria-hidden="true" />}
                      {row[0]} h
                    </button>
                  </th>
                  {row.slice(1).map((cell, index) => (
                    <td key={`${row[0]}-${index}`}>{cell}</td>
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
  icon: IconType;
  label: string;
  value: string;
  hint: string;
  accent: "blue" | "mint" | "gold" | "purple";
  index: number;
}) {
  return (
    <article
      className={`ad-card ad-metric ad-accent-${accent} ad-enter`}
      style={{ animationDelay: `${index * 55}ms` }}
    >
      <span className="ad-metric-icon">
        <Icon size={19} aria-hidden="true" />
      </span>
      <p>{label}</p>
      <strong>{value}</strong>
      <span className="ad-metric-hint">{hint}</span>
    </article>
  );
}

function ForecastValue({
  icon: Icon,
  label,
  value,
}: {
  icon: IconType;
  label: string;
  value: string;
}) {
  return (
    <div className="ad-forecast-value">
      <p>
        <Icon size={14} aria-hidden="true" />
        {label}
      </p>
      <strong>{value}</strong>
    </div>
  );
}

function InlineEmpty({
  icon: Icon,
  title,
  text,
}: {
  icon: IconType;
  title: string;
  text: string;
}) {
  return (
    <div className="ad-inline-empty">
      <Icon size={26} aria-hidden="true" />
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}

function DashboardLoading() {
  return (
    <div className="ad-stack" role="status" aria-label="Carregando indicadores">
      <div className="ad-skeleton ad-skeleton-banner" />
      <div className="ad-metric-grid">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="ad-skeleton ad-skeleton-metric" />
        ))}
      </div>
      <div className="ad-two-columns">
        <div className="ad-skeleton ad-skeleton-panel" />
        <div className="ad-skeleton ad-skeleton-panel" />
      </div>
      <span className="ad-sr-only">Carregando sua aeronave…</span>
    </div>
  );
}

const DASHBOARD_STYLES = `
.ad-root{--ad-bg:#080e18;--ad-card:#101b2b;--ad-inset:#152338;--ad-line:#23344a;--ad-text:#eaf0f9;--ad-muted:#94a6be;--ad-blue:#8bc1ff;--ad-mint:#83ddc1;--ad-gold:#e9c38d;--ad-purple:#c0acf1;--ad-accent:var(--ad-blue);background:radial-gradient(ellipse at 85% 0%,#14345e35,transparent 45%),var(--ad-bg);color:var(--ad-text);color-scheme:dark;min-height:100dvh;width:100%;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Display","Segoe UI",sans-serif;font-size:14px;line-height:1.5;letter-spacing:-.015em;-webkit-font-smoothing:antialiased;isolation:isolate}
.ad-root *{box-sizing:border-box;min-width:0}.ad-root p,.ad-root h1,.ad-root h2,.ad-root h3,.ad-root dl,.ad-root dd,.ad-root ol{margin:0}.ad-root button,.ad-root input,.ad-root select{font:inherit;letter-spacing:inherit}.ad-root button{cursor:pointer;border:0;touch-action:manipulation;-webkit-tap-highlight-color:transparent;transition:background .2s,border-color .2s,transform .2s,color .2s}.ad-root button:active:not(:disabled){transform:scale(.96)}.ad-root button:disabled{opacity:.3;cursor:default}.ad-root button:focus-visible,.ad-root input:focus-visible,.ad-root select:focus-visible,.ad-root summary:focus-visible,.ad-table-scroll:focus-visible{outline:2px solid #91c7ff;outline-offset:4px}.ad-root svg{flex-shrink:0}.ad-root select{appearance:none;-webkit-appearance:none}.ad-root option{background:#142136;color:#eaf0f9}.ad-root strong,.ad-root dd{font-variant-numeric:tabular-nums}.ad-shell{max-width:1440px;margin:auto;padding:22px 16px max(34px,env(safe-area-inset-bottom))}.ad-stack{display:grid;gap:18px}.ad-sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}.ad-header{display:flex;align-items:center;justify-content:space-between;gap:10px}.ad-brand{display:flex;align-items:center;gap:10px;font-size:10px;font-weight:700;letter-spacing:.15em;line-height:1.7}.ad-brand-icon{display:grid;place-items:center;width:39px;height:39px;border-radius:13px;background:#19304d;border:1px solid #2c4563;color:#b2d4ff}.ad-brand>div>span{display:block;font-weight:400;letter-spacing:.02em;font-size:10px;color:var(--ad-muted)}.ad-edition{display:flex;gap:7px;align-items:center;color:#8fa5c1;font-size:10px}.ad-edition>span{width:5px;height:5px;background:var(--ad-mint);border-radius:50%}.ad-page-heading{display:grid;gap:24px;padding:34px 0 25px}.ad-eyebrow{display:flex;align-items:center;gap:7px;font-size:10px;letter-spacing:.13em;text-transform:uppercase;font-weight:650;color:var(--ad-blue)}.ad-page-heading h1{font-size:clamp(30px,6vw,46px);line-height:1.1;letter-spacing:-.055em;font-weight:600;margin-top:11px}.ad-page-heading h1 span{color:#8497b1}.ad-description{margin-top:13px!important;color:var(--ad-muted);font-size:13px;max-width:300px;line-height:1.7}.ad-filters{display:flex;gap:10px;flex-wrap:wrap}.ad-select-label{flex:1;max-width:230px}.ad-select-label>span:first-child{font-size:10px;color:var(--ad-muted);display:block;margin:0 2px 6px}.ad-select-wrap{display:flex;align-items:center;border:1px solid var(--ad-line);border-radius:13px;min-height:46px;background:#111e30;color:#9fbde1;gap:9px;padding:0 12px;position:relative}.ad-select-wrap select{border:0;outline:none;background:transparent;color:var(--ad-text);width:100%;height:44px;cursor:pointer;font-size:14px;padding:0 17px 0 0}.ad-select-wrap>svg:last-child{position:absolute;right:12px;pointer-events:none}.ad-select-wrap:focus-within{border-color:#75a9e6;box-shadow:0 0 0 3px #89bfff12}.ad-segments{display:grid;grid-template-columns:.85fr 1.15fr;gap:4px;padding:5px;background:#0c1726;border:1px solid #203148;border-radius:17px;max-width:450px}.ad-segments button{display:flex;align-items:center;justify-content:center;gap:8px;color:#91a5c0;background:transparent;min-height:46px;border-radius:12px;font-weight:550;font-size:12px;padding:8px}.ad-segments button[aria-selected=true]{background:#203652;color:#d1e6ff;box-shadow:0 3px 8px #0002}.ad-content{margin-top:22px}.ad-card{background:linear-gradient(145deg,#121f31,#101b2b);border:1px solid var(--ad-line);border-radius:24px;padding:19px 17px;box-shadow:0 9px 30px #0000000c;min-width:0}.ad-section-heading{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:20px;flex-wrap:wrap}.ad-section-heading-copy{display:flex;align-items:flex-start;gap:10px;flex:1;min-width:150px}.ad-section-icon{display:grid;place-items:center;width:37px;height:37px;border-radius:12px;background:#1a304d;border:1px solid #2b4563;color:var(--ad-blue);flex-shrink:0}.ad-section-heading h2{font-weight:600;font-size:15px;letter-spacing:-.025em;line-height:1.35}.ad-section-heading p{font-size:11px;line-height:1.65;color:var(--ad-muted);margin-top:5px;max-width:450px}.ad-pill{display:inline-flex;align-items:center;justify-content:center;gap:6px;border:1px solid #38506a70;background:#16263caa;color:#bdcde1;border-radius:30px;padding:5px 10px;font-size:10px;line-height:1.5;white-space:nowrap;flex-shrink:0}.ad-pill--blue{background:#12345880;border-color:#365e8880;color:#acd1ff}.ad-pill--mint{background:#16403966;border-color:#36736280;color:#9be5d0}.ad-state{text-align:center;padding:45px 20px;display:flex;align-items:center;flex-direction:column;gap:13px}.ad-state-icon{height:68px;width:68px;display:grid;place-items:center;background:#18314d;border:1px solid #294a6e;border-radius:23px;color:var(--ad-blue)}.ad-state h2{font-size:20px;line-height:1.3;letter-spacing:-.03em;max-width:450px;font-weight:550}.ad-state p{color:var(--ad-muted);font-size:13px;max-width:440px;overflow-wrap:anywhere}.ad-button{display:inline-flex;justify-content:center;align-items:center;gap:8px;min-height:46px;border-radius:13px;background:#244b78;color:#dcecff;padding:11px 18px;font-size:13px;font-weight:550}.ad-button:hover{background:#2c5a8c}
.ad-aircraft-banner{position:relative;overflow:hidden;isolation:isolate;min-height:255px;border-radius:27px;border:1px solid #2c415a;background:#101d30}.ad-aircraft-image{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center;opacity:.7;z-index:-3;transition:transform 1s ease}.ad-aircraft-watermark{position:absolute;right:-25px;top:10px;transform:rotate(-20deg);color:#203856;opacity:.6;z-index:-3}.ad-banner-shade{position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,#0b1628ee,#0b162899),linear-gradient(0deg,#0b1628dd,transparent)}.ad-banner-content{padding:21px 19px;min-height:255px;display:flex;flex-direction:column;justify-content:space-between;gap:29px}.ad-badges{display:flex;flex-wrap:wrap;gap:7px}.ad-banner-bottom{display:flex;flex-direction:column;gap:19px}.ad-registration{font-size:34px;line-height:1.1;letter-spacing:-.045em;font-weight:600;color:#f0f5ff}.ad-aircraft-name{font-size:12px;color:#bbcadd;margin-top:7px!important;line-height:1.6;overflow-wrap:anywhere}.ad-hero-facts{display:grid;grid-template-columns:1fr 1fr;gap:9px;max-width:380px}.ad-hero-facts>div{background:#14263ab3;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border:1px solid #3d506566;border-radius:14px;padding:10px 12px}.ad-hero-facts dt{display:flex;gap:6px;align-items:center;color:#90a5bf;font-size:10px}.ad-hero-facts dd{color:#d9e6f7;font-size:13px;font-weight:550;margin-top:4px;overflow-wrap:anywhere}
.ad-metric-grid{display:grid;grid-template-columns:1fr;gap:12px}.ad-accent-blue{--ad-accent:var(--ad-blue)}.ad-accent-mint{--ad-accent:var(--ad-mint)}.ad-accent-gold{--ad-accent:var(--ad-gold)}.ad-accent-purple{--ad-accent:var(--ad-purple)}.ad-metric{position:relative;padding:19px 17px;display:grid;grid-template-columns:42px minmax(0,1fr);column-gap:13px;align-items:center}.ad-metric-icon{width:42px;height:42px;background:#1b2c43;border:1px solid #30435c;border-radius:14px;display:grid;place-items:center;color:var(--ad-accent);grid-row:span 3}.ad-metric>p{font-size:11px;color:#9eafc6}.ad-metric>strong{display:block;font-size:24px;font-weight:550;line-height:1.2;letter-spacing:-.035em;overflow-wrap:anywhere;margin-top:4px}.ad-metric-hint{display:block;color:#8da0bb;font-size:10px;line-height:1.6;margin-top:6px;overflow-wrap:anywhere}.ad-forecast{background:linear-gradient(120deg,#132e3488,#111e30 60%);border-color:#294747}.ad-forecast-grid{display:grid;grid-template-columns:1fr;gap:9px}.ad-forecast-value{padding:14px;border:1px solid #2d454c;background:#11273580;border-radius:16px}.ad-forecast-value p{display:flex;align-items:center;gap:7px;font-size:10px;color:#a2b9c8;line-height:1.5}.ad-forecast-value p svg{color:var(--ad-mint)}.ad-forecast-value strong{display:block;margin-top:10px;font-size:21px;line-height:1.25;letter-spacing:-.035em;font-weight:550;overflow-wrap:anywhere}.ad-two-columns{display:grid;gap:18px}.ad-chart-card{overflow:hidden}.ad-chart-summary{display:flex;justify-content:space-between;align-items:center;gap:13px;margin-bottom:15px}.ad-chart-summary output span{display:block;font-size:10px;color:var(--ad-muted)}.ad-chart-summary output strong{display:block;font-size:23px;line-height:1.2;letter-spacing:-.035em;font-weight:550;margin-top:6px;overflow-wrap:anywhere}.ad-month-select{width:85px;flex-shrink:0;padding-left:10px;min-height:44px}.ad-month-select select{font-size:11px;height:42px}.ad-chart{height:225px;width:100%;min-width:0}.ad-footnote{font-size:10px;line-height:1.7;color:#91a5bf;margin-top:12px!important;overflow-wrap:anywhere}.ad-inline-empty{min-height:190px;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:9px;text-align:center;padding:23px 10px;color:#6883a5}.ad-inline-empty h3{font-size:14px;color:#bacbe1;font-weight:500;letter-spacing:-.02em}.ad-inline-empty p{font-size:11px;color:#849bb9;max-width:340px;line-height:1.7}.ad-balance-badge{display:inline-flex;align-items:center;gap:5px;background:#192a3d;border:1px solid #30445d;font-size:10px;border-radius:30px;padding:6px 10px}.ad-tone-gold{color:var(--ad-gold)!important}.ad-tone-mint{color:var(--ad-mint)!important}.ad-tone-blue{color:var(--ad-blue)!important}.ad-balance-lines{display:grid;gap:19px;margin-top:24px}.ad-balance-line>div:first-child{display:flex;justify-content:space-between;align-items:flex-start;gap:15px;margin-bottom:9px}.ad-balance-line>div>span{color:#c0cee0;font-size:11px;padding-top:3px}.ad-balance-line strong{font-size:17px;font-weight:550;text-align:right}.ad-balance-line small{display:block;color:#8ba0bc;font-size:9px;line-height:1.6;font-weight:400}.ad-track{height:6px;overflow:hidden;border-radius:20px;background:#213249}.ad-track>span{height:100%;display:block;background:var(--ad-accent);border-radius:20px;transition:width .7s cubic-bezier(.2,.8,.2,1)}.ad-balance-footer{display:grid;grid-template-columns:1fr 1fr;gap:14px;padding-top:20px;border-top:1px solid var(--ad-line);margin-top:24px!important}.ad-balance-footer>div+div{text-align:right}.ad-balance-footer dt{font-size:10px;color:var(--ad-muted)}.ad-balance-footer dd{font-size:22px;line-height:1.25;letter-spacing:-.03em;margin-top:5px;font-weight:550;overflow-wrap:anywhere}.ad-balance-footer small{font-size:12px;font-weight:400}.ad-balance-footer span{font-size:9px;color:#8da4c2;display:block;margin-top:5px}.ad-details{margin-top:18px}.ad-details summary{display:flex;justify-content:space-between;align-items:center;gap:10px;list-style:none;cursor:pointer;color:#a4b9d4;font-size:11px;min-height:44px}.ad-details summary::-webkit-details-marker{display:none}.ad-details summary svg{transition:transform .2s}.ad-details[open] summary svg{transform:rotate(180deg)}.ad-details>p{font-size:11px;color:#94a9c5;line-height:1.8;margin-top:9px;animation:ad-in .25s ease}.ad-destinations{padding:0;list-style:none;display:grid;gap:18px}.ad-destinations li{display:flex;gap:12px;align-items:center}.ad-rank{display:grid;place-items:center;width:36px;height:36px;flex-shrink:0;border:1px solid #2a405b;background:#1b2d44;color:#829bbb;font-size:11px;font-weight:600;border-radius:12px}.ad-rank--first{color:#b9d9ff;background:#213c5f;border-color:#3a5e87}.ad-destinations li>div{flex:1}.ad-destination-label{display:flex;align-items:center;justify-content:space-between;gap:9px;margin-bottom:7px}.ad-destination-label strong{font-size:13px;font-weight:550;overflow-wrap:anywhere}.ad-destination-label span{font-size:10px;color:#91a6c2;flex-shrink:0}.ad-destinations .ad-track{height:4px}.ad-longest{background:radial-gradient(circle at 90% 10%,#214e7d33,transparent 70%),#101d2e}.ad-longest-duration{display:flex;align-items:center;gap:13px;margin-top:27px}.ad-longest-duration>span{display:grid;place-items:center;width:52px;height:52px;flex-shrink:0;border:1px solid #315274;background:#183654;color:#93c3f7;border-radius:18px}.ad-longest-duration strong{font-size:30px;line-height:1.2;font-weight:550;letter-spacing:-.045em}.ad-longest-duration p{color:#98aec9;font-size:11px;margin-top:6px}.ad-route{display:flex;align-items:center;gap:10px;margin-top:28px}.ad-route>strong{font-size:15px;letter-spacing:.03em;border:1px solid #294360;background:#192d46;padding:11px 12px;border-radius:13px;overflow-wrap:anywhere}.ad-route>span{flex:1;position:relative;display:flex;justify-content:center;align-items:center;color:#86b5ec}.ad-route>span:before{content:"";height:1px;width:100%;position:absolute;background:#335575;z-index:0}.ad-route svg{z-index:1;background:#112033;box-shadow:0 0 0 7px #112033}.ad-category-grid{display:grid;gap:10px}.ad-category{padding:15px;border-radius:16px;border:1px solid #2c3d54;background:#152338}.ad-category p{font-size:11px;line-height:1.5;color:#a5b6ce;overflow-wrap:anywhere}.ad-category strong{display:block;margin-top:8px;font-size:18px;font-weight:550;letter-spacing:-.025em;overflow-wrap:anywhere}.ad-category .ad-track{margin-top:15px;height:4px;background:#263a53}
.ad-projection-intro{position:relative;background:radial-gradient(ellipse at 95% 0%,#214d7930,transparent 60%),#111e30}.ad-projection-heading{display:grid;gap:22px}.ad-projection-heading h2{font-size:27px;line-height:1.15;letter-spacing:-.045em;font-weight:550;margin-top:13px}.ad-projection-heading h2 span{color:#849ab7}.ad-projection-heading>div>p:last-child{font-size:12px;color:#9aaec9;margin-top:13px;line-height:1.8;max-width:440px}.ad-hours-control{border:1px solid #304964;background:#14273f;border-radius:20px;padding:15px}.ad-hours-control>label{display:block;font-size:11px;color:#aac2de;margin-bottom:13px}.ad-stepper{display:grid;grid-template-columns:48px minmax(65px,1fr) 48px;gap:8px;align-items:center}.ad-arrow-button{display:grid;place-items:center;width:46px;height:46px;border-radius:14px;background:#223c59;color:#aed4ff;border:1px solid #3c5c7b!important;flex-shrink:0}.ad-arrow-button:hover:not(:disabled){background:#2c4e73}.ad-stepper>div{display:flex;align-items:baseline;justify-content:center;gap:6px}.ad-stepper input{background:transparent;border:0;color:#e3f0ff;text-align:center;font-size:38px;font-weight:550;line-height:1.2;letter-spacing:-.06em;width:2.1ch;min-width:2.1ch;padding:0}.ad-stepper>div>span{font-size:10px;color:#99b2d0;white-space:nowrap}.ad-hours-control>p{font-size:10px;color:#92abc9;margin-top:12px!important}.ad-slider-row{display:flex;justify-content:space-between;gap:12px;margin-top:27px;font-size:11px}.ad-slider-row label{color:#a3b8d3}.ad-slider-row output{color:#bedcff;font-weight:600}.ad-range{-webkit-appearance:none;appearance:none;display:block;width:100%;height:44px;background:transparent;cursor:pointer;margin:3px 0 0;padding:0;touch-action:pan-y}.ad-range::-webkit-slider-runnable-track{height:5px;border-radius:20px;background:linear-gradient(to right,#87bfff 0%,#87bfff var(--ad-range-progress),#2b425f var(--ad-range-progress),#2b425f 100%)}.ad-range::-webkit-slider-thumb{-webkit-appearance:none;height:23px;width:23px;border-radius:50%;background:#c6e1ff;box-shadow:0 0 0 5px #87bfff18,0 3px 8px #0004;margin-top:-9px;border:3px solid #7fb8f9}.ad-range::-moz-range-track{height:5px;border-radius:20px;background:#2b425f}.ad-range::-moz-range-progress{height:5px;border-radius:20px;background:#87bfff}.ad-range::-moz-range-thumb{height:19px;width:19px;border-radius:50%;background:#c6e1ff;border:3px solid #7fb8f9}.ad-presets{display:flex;gap:6px;flex-wrap:wrap}.ad-presets>button{flex:1;min-width:37px;min-height:44px;border:1px solid #2a425e!important;border-radius:12px;background:#14263c;color:#9fb6d2;font-size:11px}.ad-presets>button[aria-pressed=true]{color:#cbe4ff;background:#284d78;border-color:#5380b1!important}.ad-projection-base{display:grid;grid-template-columns:1fr 1fr;gap:10px;border-top:1px solid #2b3e56;padding-top:19px;margin-top:21px}.ad-projection-base>div{background:#14253a;border:1px solid #263c56;border-radius:15px;padding:12px}.ad-projection-base dt{color:#98aec9;font-size:10px;line-height:1.6}.ad-projection-base dd{font-size:15px;margin-top:7px;font-weight:550;letter-spacing:-.02em;overflow-wrap:anywhere}.ad-notice{padding:14px;border:1px solid #665333;background:#302b2380;color:#e0c9a4;font-size:11px;line-height:1.8;border-radius:14px;margin-top:19px!important}.ad-selected-grid{display:grid;gap:12px}.ad-selected-card{display:grid;grid-template-columns:39px minmax(0,1fr);column-gap:12px;align-items:start}.ad-selected-card>.ad-section-icon{grid-row:span 3}.ad-selected-card--featured{border-color:#41638a;background:linear-gradient(120deg,#193754,#14283f)}.ad-selected-label{color:#a7bdd7;font-size:11px;line-height:1.5}.ad-selected-value{font-size:26px;font-weight:550;letter-spacing:-.04em;line-height:1.2;margin-top:7px;display:block;overflow-wrap:anywhere}.ad-selected-hint{font-size:10px;line-height:1.7;color:#8fa9c8;margin-top:8px!important}.ad-selected-card--featured .ad-selected-hint{color:#9bd7d1}.ad-projection-table{padding-bottom:16px;overflow:hidden}.ad-projection-table .ad-section-heading{margin-bottom:17px}.ad-scenario-bar{display:flex;align-items:center;justify-content:space-between;gap:12px;border-top:1px solid #293d56;border-bottom:1px solid #293d56;padding:14px 0}.ad-scenario-bar>div>span{display:block;color:#95adc9;font-size:10px}.ad-scenario-bar strong{display:block;font-size:17px;font-weight:550;letter-spacing:-.025em;margin-top:4px}.ad-scenario-arrows{display:flex;gap:7px}.ad-scenario-arrows .ad-arrow-button{width:44px;height:44px;border-radius:13px}.ad-scenario-chips{display:flex;gap:7px;position:relative;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:thin;scrollbar-color:#3f6087 #142136;padding:15px 1px 12px;-webkit-overflow-scrolling:touch}.ad-scenario-chips button{flex:0 0 auto;min-width:50px;min-height:44px;border-radius:12px;border:1px solid #304b6b!important;background:#152940;color:#9db8d9;font-size:11px;padding:6px 11px}.ad-scenario-chips button[aria-pressed=true]{background:#294e79;border-color:#719bca!important;color:#e0eeff}.ad-mobile-values{display:grid;grid-template-columns:1fr;gap:9px;margin-top:12px!important}.ad-mobile-values>div{border:1px solid #2a405d;background:#14263b;border-radius:14px;padding:13px;display:flex;justify-content:space-between;align-items:center;gap:12px}.ad-mobile-values dt{font-size:11px;color:#a2b9d5;line-height:1.5;flex:1}.ad-mobile-values dd{font-size:15px;font-weight:550;color:#e1edfc;letter-spacing:-.02em;overflow-wrap:anywhere;text-align:right;max-width:65%}.ad-mobile-value--total{background:#1d3855!important;border-color:#416484!important}.ad-mobile-value--total dd{color:#b7d9ff;font-size:18px}.ad-table-scroll{display:none;max-height:515px;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#456585 #142136}.ad-table-scroll table{width:100%;border-collapse:separate;border-spacing:0;font-size:12px;text-align:right;font-variant-numeric:tabular-nums}.ad-table-scroll thead{position:sticky;top:0;z-index:2}.ad-table-scroll thead th{background:#162940;color:#9fb7d4;font-size:10px;font-weight:550;padding:16px 12px;line-height:1.6;border-bottom:1px solid #35506d}.ad-table-scroll thead th:first-child{text-align:left}.ad-table-scroll tbody th,.ad-table-scroll td{border-bottom:1px solid #223b56;padding:9px 12px;white-space:nowrap;transition:background .2s}.ad-table-scroll tbody th{font-weight:500;text-align:left}.ad-table-scroll td:last-child{font-weight:600;color:#c9dff8}.ad-table-scroll tbody tr{background:#111e30;cursor:pointer}.ad-table-scroll tbody tr:nth-child(even){background:#142338}.ad-table-scroll tbody tr:hover{background:#1c3350}.ad-table-scroll tr.ad-row--selected{background:#234362}.ad-table-scroll tr.ad-row--selected td{color:#d9edff}.ad-table-scroll th button{background:transparent;border-radius:10px;color:#a6c3e6;min-height:44px;min-width:75px;padding:6px 9px;display:inline-flex;justify-content:center;align-items:center;gap:6px;font-size:12px}.ad-table-scroll th button[aria-pressed=true]{background:#2c557f;color:#d4eaff}.ad-method{margin-top:0;padding-top:8px;padding-bottom:8px}.ad-method summary{font-size:12px}.ad-method>p{padding-bottom:12px}.ad-skeleton{border:1px solid #273b55;border-radius:23px;background:linear-gradient(100deg,#111e30 30%,#1c3049 50%,#111e30 70%);background-size:240% 100%;animation:ad-shimmer 1.8s ease-in-out infinite}.ad-skeleton-banner{height:255px}.ad-skeleton-metric{height:140px}.ad-skeleton-panel{height:300px}.ad-enter{animation:ad-in .45s cubic-bezier(.2,.8,.2,1) both}@keyframes ad-in{from{opacity:0;transform:translateY(9px)}to{opacity:1;transform:translateY(0)}}@keyframes ad-shimmer{from{background-position:100% 0}to{background-position:-100% 0}}
@media(min-width:380px){.ad-metric-grid{grid-template-columns:1fr 1fr}.ad-metric{display:block;padding:18px 15px}.ad-metric-icon{width:37px;height:37px;border-radius:12px}.ad-metric>p{margin-top:15px;min-height:32px;display:flex;align-items:center}.ad-metric>strong{font-size:clamp(19px,4.5vw,26px)}.ad-metric-hint{margin-top:7px}.ad-forecast-grid{grid-template-columns:1fr 1fr}.ad-forecast-value strong{font-size:20px}}
@media(min-width:560px){.ad-shell{padding:28px 25px 42px}.ad-content{margin-top:25px}.ad-stack,.ad-two-columns{gap:21px}.ad-card{padding:23px}.ad-banner-content{padding:27px}.ad-registration{font-size:40px}.ad-category-grid{grid-template-columns:1fr 1fr}.ad-mobile-values{grid-template-columns:1fr 1fr}.ad-mobile-values>div{display:block;padding:16px}.ad-mobile-values dd{text-align:left;max-width:none;margin-top:8px}.ad-page-heading{padding-top:39px}.ad-description{max-width:none}.ad-selected-card{padding:22px}.ad-projection-heading h2{font-size:32px}.ad-projection-intro{padding:26px}.ad-hours-control{max-width:370px}.ad-projection-base dd{font-size:17px}}
@media(min-width:800px){.ad-shell{padding:32px 34px 50px}.ad-page-heading{grid-template-columns:minmax(0,1fr) auto;align-items:end;gap:35px}.ad-filters{flex-wrap:nowrap;max-width:400px}.ad-select-label{min-width:130px}.ad-banner-content,.ad-aircraft-banner{min-height:260px}.ad-banner-bottom{flex-direction:row;align-items:end;justify-content:space-between}.ad-hero-facts{min-width:250px}.ad-registration{font-size:46px}.ad-aircraft-name{font-size:14px}.ad-banner-shade{background:linear-gradient(90deg,#0b1628f2,#0b1628bb 45%,#0b162866),linear-gradient(0deg,#0b1628c7,transparent)}.ad-metric-grid{grid-template-columns:repeat(4,minmax(0,1fr))}.ad-metric{padding:20px 17px}.ad-metric>strong{font-size:24px}.ad-forecast-grid{grid-template-columns:repeat(4,minmax(0,1fr))}.ad-forecast-value strong{font-size:22px}.ad-projection-heading{grid-template-columns:minmax(0,1fr) 280px;gap:30px;align-items:center}.ad-hours-control{max-width:none}.ad-projection-base{grid-template-columns:repeat(4,minmax(0,1fr))}.ad-selected-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.ad-selected-card{display:block;padding:22px}.ad-selected-label{margin-top:18px!important}.ad-selected-value{font-size:clamp(23px,2.5vw,32px)}.ad-selected-hint{min-height:34px}.ad-chart{height:250px}.ad-mobile-scenarios{display:none}.ad-table-scroll{display:block;margin:17px -23px -23px;border-radius:0 0 24px 24px;border-top:1px solid #304962}.ad-projection-table{padding-bottom:23px}.ad-scenario-bar{border-bottom:0;padding-bottom:0}.ad-edition{font-size:11px}}
@media(min-width:1100px){.ad-shell{padding-left:42px;padding-right:42px}.ad-two-columns{grid-template-columns:minmax(0,1.1fr) minmax(0,1fr)}.ad-category-grid{grid-template-columns:repeat(5,minmax(0,1fr))}.ad-category{padding:16px 13px}.ad-category strong{font-size:17px}.ad-metric{padding:24px}.ad-metric>strong{font-size:29px}.ad-page-heading h1{font-size:48px}.ad-page-heading{padding-bottom:30px}.ad-chart{height:270px}.ad-projection-heading h2{font-size:36px}.ad-projection-intro{padding:30px}}
@media(hover:hover){.ad-metric:hover{transform:translateY(-3px);border-color:#3c5b7b;box-shadow:0 14px 32px #0002}.ad-aircraft-banner:hover .ad-aircraft-image{transform:scale(1.025)}.ad-category:hover{border-color:#496787}.ad-segments button:hover:not([aria-selected=true]){color:#cbdff7;background:#16273d}}
@media(max-width:359px){.ad-shell{padding-left:12px;padding-right:12px}.ad-card{padding:17px 14px}.ad-brand{font-size:9px;gap:8px}.ad-brand-icon{width:34px;height:34px}.ad-edition{font-size:9px}.ad-stepper{grid-template-columns:44px minmax(60px,1fr) 44px;gap:4px}.ad-stepper .ad-arrow-button{width:44px}.ad-stepper input{font-size:34px}.ad-projection-base{grid-template-columns:1fr}.ad-section-heading-copy{min-width:130px}.ad-hours-control{padding:13px}.ad-projection-heading h2{font-size:25px}.ad-segments button{font-size:11px;gap:6px}.ad-mobile-values dd{font-size:14px}.ad-mobile-value--total dd{font-size:17px}}
@media(prefers-reduced-motion:reduce){.ad-root *{animation:none!important;transition:none!important;scroll-behavior:auto!important}.ad-root button:active:not(:disabled){transform:none}.ad-metric:hover{transform:none}.ad-aircraft-banner:hover .ad-aircraft-image{transform:none}}
`;
