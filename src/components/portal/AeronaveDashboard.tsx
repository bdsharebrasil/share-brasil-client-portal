/**
 * Share Brasil — painel da aeronave.
 * Substitua o conteúdo do arquivo que hoje exporta AeronaveDashboard por este.
 * Mantém o export nomeado, a rota _portal.aeronave e os imports @/lib existentes.
 * Dependências já usadas no original: React, Recharts e lucide-react.
 * Se o portal tiver um cabeçalho fixo, defina --sb-sticky-top no contêiner pai.
 * Tema: segue o sistema; respeita .dark, .light ou data-theme no contêiner pai.
 * Seleção de aeronave é local; tab e ano continuam na busca da rota.
 * Se a participação não trouxer matrícula, o seletor usa "Aeronave 1", etc.
 */
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowDownRight, ArrowUpRight, Check, ChevronLeft, ChevronRight, Download, Gauge, Info, MapPin, Minus, Plane, PlaneLanding, Plus, RotateCcw, Timer, Wallet, X } from "lucide-react";
import { hojeBrasilia, TIME_ZONE, usePortalClock } from "@/lib/clock";
import { ApiError, mensagemErro } from "@/lib/api";
import { centavos, data as formatData, horas } from "@/lib/format";
import { useAeronaveDashboard, useAeronaveRastreio, useContexto } from "@/lib/queries";
import type { AeronaveDashboard as DashboardData } from "@/lib/portal-types";
import { Route } from "@/routes/_portal.aeronave";

// Substitui o componente original. Reutiliza os hooks, tipos e rota existentes.
// Não exige Framer Motion, alteração de endpoint nem nova biblioteca.
type Tab = "panorama" | "projecao";
type Icon = typeof Gauge;
const MIN_HOURS = 1;
const MAX_HOURS = 45;
const currentYear = () => Number(hojeBrasilia().slice(0, 4));
const number = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
const compact = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });
const safe = (value: number | null | undefined) => typeof value === "number" && Number.isFinite(value) ? value : 0;
const clamp = (value: number) => Math.max(MIN_HOURS, Math.min(MAX_HOURS, Math.round(safe(value))));
const money = (value: number) => centavos(Math.round(safe(value)));
const pct = (value: number) => `${number.format(safe(value))}%`;
const monthLabel = (key: string, full = false) => {
  if (!/^\d{4}-\d{2}$/.test(key)) return key;
  return new Date(`${key}-15T12:00:00Z`).toLocaleDateString("pt-BR", { month: full ? "long" : "short", timeZone: TIME_ZONE }).replace(".", "");
};
function aircraftLabel(item: unknown, index: number): string {
  if (!item || typeof item !== "object") return `Aeronave ${index + 1}`;
  const object = item as Record<string, unknown>;
  for (const key of ["matricula_registro", "aeronave_matricula", "matricula"]) {
    if (typeof object[key] === "string" && object[key]) return object[key] as string;
  }
  if (object.aeronave && typeof object.aeronave === "object") return aircraftLabel(object.aeronave, index);
  return `Aeronave ${index + 1}`;
}

export function AeronaveDashboard() {
  usePortalClock();
  const search = Route.useSearch();
  const tab: Tab = search.tab === "projecao" ? "projecao" : "panorama";
  const year = Number.isInteger(search.ano) && Number(search.ano) >= 1900 && Number(search.ano) <= currentYear() ? Number(search.ano) : currentYear();
  const navigate = Route.useNavigate();
  const context = useContexto();
  const participations = context.data?.participacoes ?? [];
  const aircraft = Array.from(new Map(participations.map((item, index) => [item.aeronave_id, { id: item.aeronave_id, label: aircraftLabel(item, index) }])).values());
  const [chosenAircraft, setChosenAircraft] = useState("");
  const aircraftId = aircraft.some(item => item.id === chosenAircraft) ? chosenAircraft : aircraft[0]?.id ?? "";
  const dashboard = useAeronaveDashboard(aircraftId, year);
  const id = useId();
  const tabs = useRef<HTMLDivElement>(null);
  const [notice, setNotice] = useState("");
  useEffect(() => { if (!notice) return; const timer = window.setTimeout(() => setNotice(""), 4000); return () => window.clearTimeout(timer); }, [notice]);
  const setTab = (value: Tab) => void navigate({ search: previous => ({ ...previous, tab: value }), replace: true });
  const setYear = (value: number) => void navigate({ search: previous => ({ ...previous, ano: value }), replace: true });
  const loading = context.isLoading || dashboard.isLoading;
  const refresh = async () => {
    try {
      const results = await Promise.all([context.refetch(), dashboard.refetch()]);
      setNotice(results.some(result => result.error) ? "Não foi possível atualizar todos os dados. Tente novamente." : "Dados atualizados.");
    } catch { setNotice("Não foi possível atualizar. Tente novamente."); }
  };
  return (
    <div className="sb-air">
      <style>{STYLES}</style>
      <header className="sb-header">
        <div className="sb-title"><span className="sb-eyebrow">PORTAL DO COTISTA</span><h1>Minha aeronave<span>.</span></h1><p>Operação e custos, em perspectiva.</p></div>
        <div className="sb-toolbar">
          {aircraft.length > 1 ? <label className="sb-aircraft"><Plane size={17} aria-hidden="true" /><span className="sb-sr">Selecionar aeronave</span><select value={aircraftId} onChange={event => setChosenAircraft(event.target.value)}>{aircraft.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label> : <span className="sb-aircraft"><Plane size={17} aria-hidden="true" />{aircraft[0]?.label ?? "Aeronave"}</span>}
          <div className="sb-year" role="group" aria-label="Ano de referência">
            <button type="button" aria-label="Ano anterior" disabled={year <= 1900} onClick={() => setYear(year - 1)}><ChevronLeft size={17} /></button>
            <span aria-live="polite">{year}</span>
            <button type="button" aria-label="Próximo ano" disabled={year >= currentYear()} onClick={() => setYear(year + 1)}><ChevronRight size={17} /></button>
          </div>
          <button type="button" className="sb-icon-button" aria-label="Atualizar dados" disabled={loading || context.isFetching || dashboard.isFetching} onClick={() => void refresh()}><RotateCcw size={17} className={context.isFetching || dashboard.isFetching ? "sb-spin" : ""} /></button>
        </div>
      </header>
      <div className="sb-navigation">
        <div className="sb-segment" role="tablist" aria-label="Visão da aeronave" ref={tabs} onKeyDown={event => {
          if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
          event.preventDefault();
          const next = event.key === "Home" ? "panorama" : event.key === "End" ? "projecao" : tab === "panorama" ? "projecao" : "panorama";
          setTab(next); tabs.current?.querySelector<HTMLButtonElement>(`[data-tab="${next}"]`)?.focus();
        }}>
          <span className="sb-segment-thumb" style={{ transform: `translateX(${tab === "projecao" ? "100%" : "0"})` }} />
          {([{ value: "panorama", label: "Panorama", icon: Gauge }, { value: "projecao", label: "Simular custos", icon: Wallet }] as const).map(item => <button key={item.value} type="button" role="tab" data-tab={item.value} id={`${id}-${item.value}`} aria-selected={tab === item.value} aria-controls={`${id}-panel`} tabIndex={tab === item.value ? 0 : -1} onClick={() => setTab(item.value)}><item.icon size={16} aria-hidden="true" />{item.label}</button>)}
        </div>
        <span className="sb-period">Referência · {year}</span>
      </div>
      <main id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-${tab}`} aria-busy={loading}>
        {context.isLoading && !context.data ? <Skeleton /> : context.isError && !context.data ? <State title="Não foi possível carregar seu perfil" text={mensagemErro(context.error)} retry={() => void context.refetch()} /> : !aircraftId ? <State title="Sua aeronave aparecerá aqui" text="Nenhuma aeronave está vinculada à sua conta." /> : dashboard.error && !dashboard.data ? <State title="Indicadores indisponíveis" text={dashboard.error instanceof ApiError && dashboard.error.status === 404 ? "Aeronave não vinculada ao seu acesso." : mensagemErro(dashboard.error)} retry={() => void dashboard.refetch()} /> : !dashboard.data ? <Skeleton /> : <>
          {(dashboard.error || context.isError) && <div className="sb-alert" role="status"><Info size={17} />A atualização falhou. Os últimos dados disponíveis continuam na tela.<button type="button" onClick={() => void refresh()}>Tentar novamente</button></div>}
          <div key={`${aircraftId}-${year}-${tab}`} className="sb-enter">{tab === "panorama" ? <Panorama data={dashboard.data} year={year} onExport={() => setNotice("Arquivo CSV exportado.")} /> : <Projection data={dashboard.data} />}</div>
        </>}
      </main>
      {notice && <div className="sb-toast" role="status"><Check size={17} /><span>{notice}</span><button type="button" aria-label="Fechar aviso" onClick={() => setNotice("")}><X size={16} /></button></div>}
    </div>
  );
}

function Panel({ title, subtitle, action, children, className = "" }: { title: string; subtitle?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return <section className={`sb-panel ${className}`}><div className="sb-panel-heading"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{action}</div>{children}</section>;
}
function Metric({ icon: IconComponent, title, value, detail }: { icon: Icon; title: string; value: string; detail: string }) {
  return <article className="sb-metric"><div><IconComponent size={18} aria-hidden="true" /><span>{title}</span></div><strong title={value} data-money={value.startsWith("R$")} style={{ "--sb-value-length": Math.max(1, value.length) } as CSSProperties}>{value}</strong><small>{detail}</small></article>;
}
function Panorama({ data, year, onExport }: { data: DashboardData; year: number; onExport: () => void }) {
  const stats = data.estatisticas;
  const costPerFlight = stats.etapasRegistradas > 0 ? stats.custoTotalCentavos / stats.etapasRegistradas : 0;
  const categories = useMemo(() => [...data.categorias].sort((a, b) => b.valorCentavos - a.valorCentavos), [data.categorias]);
  const total = categories.reduce((sum, item) => sum + Math.max(0, safe(item.valorCentavos)), 0);
  const destinations = [...data.destinosMaisVisitados].sort((a, b) => b.quantidade - a.quantidade).slice(0, 5);
  const destinationMax = Math.max(1, ...destinations.map(item => item.quantidade));
  const [showAll, setShowAll] = useState(false);
  const flight = stats.vooMaisLongo;
  return <div className="sb-stack">
    <div className="sb-metrics">
      <Metric icon={Timer} title="Tempo em voo" value={horas(safe(stats.tempoVooHoras))} detail={`${horas(safe(stats.horas))} registradas no total`} />
      <Metric icon={Plane} title="Etapas" value={number.format(safe(stats.etapasRegistradas))} detail={`${number.format(safe(stats.voos))} voos registrados`} />
      <Metric icon={PlaneLanding} title="Pousos" value={number.format(safe(stats.pousos))} detail={`Acumulado de ${year}`} />
      <Metric icon={Wallet} title="Custo por etapa" value={stats.etapasRegistradas > 0 ? money(costPerFlight) : "—"} detail="Custo total ÷ etapas registradas" />
    </div>
    <RastreioAeronave aeronaveId={data.aeronave.id} />
    <div className="sb-overview-grid"><MonthlyChart data={data} year={year} onExport={onExport} /><Usage usage={data.usoCota} /></div>
    <div className="sb-detail-grid">
      <Panel title="Composição dos custos" subtitle="Valores registrados no período" action={<span className="sb-tag">{categories.length} categorias</span>}>
        {categories.length ? <><div className="sb-cost-total"><span>Total por categoria</span><strong>{money(categories.reduce((sum, item) => sum + safe(item.valorCentavos), 0))}</strong></div><div className="sb-list">{(showAll ? categories : categories.slice(0, 5)).map((item, index) => <div className="sb-category" key={`${item.categoria}-${index}`}><div className="sb-row"><span>{item.categoria || "Sem categoria"}</span><strong>{money(item.valorCentavos)}</strong></div><div className="sb-row sb-secondary"><div className="sb-track"><i style={{ width: `${total ? Math.min(100, Math.max(0, item.valorCentavos) / total * 100) : 0}%` }} /></div><span>{total ? pct(Math.max(0, item.valorCentavos) / total * 100) : "—"}</span></div></div>)}</div>{categories.length > 5 && <button type="button" className="sb-text-button" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>{showAll ? "Mostrar menos" : `Ver todas as ${categories.length} categorias`}</button>}</> : <Empty text="Nenhum custo registrado neste ano." />}
      </Panel>
      <div className="sb-stack">
        <Panel title="Destinos frequentes" subtitle="Os mais visitados no ano">
          {destinations.length ? <div className="sb-list">{destinations.map((item, index) => <div className="sb-destination" key={`${item.destino}-${index}`}><span className="sb-rank">{String(index + 1).padStart(2, "0")}</span><div><div className="sb-row"><strong>{item.destino || "Não informado"}</strong><span>{number.format(item.quantidade)} etapas</span></div><div className="sb-track"><i style={{ width: `${Math.max(0, item.quantidade) / destinationMax * 100}%` }} /></div></div></div>)}</div> : <Empty text="Os destinos aparecerão após os primeiros voos." />}
        </Panel>
        {flight && <Panel title="Voo mais longo"><div className="sb-flight"><div><span>{flight.origem || "—"}</span><div className="sb-flight-line"><Plane size={19} /></div><span>{flight.destino || "—"}</span></div><footer><span>{formatData(flight.data)}</span><strong>{horas(safe(flight.horas))} de voo</strong></footer></div></Panel>}
      </div>
    </div>
  </div>;
}

function RastreioAeronave({ aeronaveId }: { aeronaveId: string }) {
  const rastreio = useAeronaveRastreio(aeronaveId);
  const posicao = rastreio.data?.posicao;
  const mapa = posicao ? `https://www.google.com/maps?q=${posicao.lat},${posicao.lon}` : null;
  return (
    <Panel
      title="Rastreio ao vivo"
      subtitle="Posição ADS-B protegida pelo Worker"
      action={
        <span className="sb-tag">
          {rastreio.data?.status === "em_voo"
            ? "Em voo"
            : rastreio.isLoading
              ? "Consultando"
              : "No solo"}
        </span>
      }
    >
      {rastreio.isError ? (
        <div className="sb-empty">
          <p>Não foi possível consultar o rastreio agora.</p>
          <button type="button" className="sb-text-button" onClick={() => void rastreio.refetch()}>
            Tentar novamente
          </button>
        </div>
      ) : rastreio.isLoading ? (
        <div className="sb-empty" aria-live="polite">
          Consultando sinal ADS-B…
        </div>
      ) : rastreio.data?.status !== "em_voo" ? (
        <div className="sb-empty">A aeronave não está em voo neste momento.</div>
      ) : posicao ? (
        <div className="sb-flight">
          <div className="sb-row">
            <div>
              <strong>Posição recebida</strong>
              <p className="sb-secondary">
                Atualizada há {Math.max(0, Math.round(posicao.atualizado_ha_s))} s
              </p>
            </div>
            {mapa && (
              <a
                className="sb-icon-button"
                href={mapa}
                target="_blank"
                rel="noreferrer"
                aria-label="Abrir posição no mapa"
              >
                <MapPin size={17} />
              </a>
            )}
          </div>
          <footer>
            <span>
              {posicao.altitude_ft == null
                ? "Altitude indisponível"
                : `${number.format(posicao.altitude_ft)} ft`}
            </span>
            <strong>
              {posicao.velocidade_kt == null
                ? "Velocidade indisponível"
                : `${number.format(posicao.velocidade_kt)} kt`}
              {posicao.rumo_graus == null ? "" : ` · rumo ${number.format(posicao.rumo_graus)}°`}
            </strong>
          </footer>
        </div>
      ) : (
        <div className="sb-empty">
          A aeronave está em voo. A posição detalhada só é exibida ao cotista responsável pelo voo e
          quando há sinal ADS-B recente.
        </div>
      )}
    </Panel>
  );
}

function MonthlyChart({ data, year, onExport }: { data: DashboardData; year: number; onExport: () => void }) {
  const gradientId = useId().replace(/:/g, "");
  const series = useMemo(() => Array.from({ length: 12 }, (_, index) => {
    const mes = `${year}-${String(index + 1).padStart(2, "0")}`;
    const record = data.mensal.find(item => item.mes === mes);
    const future = year === currentYear() && index + 1 > Number(hojeBrasilia().slice(5, 7));
    return { mes, label: monthLabel(mes), value: !future && record && Number.isFinite(record.custoHoraCentavos) ? record.custoHoraCentavos : null };
  }), [data.mensal, year]);
  const available = series.filter(item => item.value !== null);
  const [selectedMonth, setSelectedMonth] = useState("");
  const selected = series.find(item => item.mes === selectedMonth) ?? available[available.length - 1];
  const index = selected ? series.findIndex(item => item.mes === selected.mes) : -1;
  const previous = index > 0 ? series[index - 1] : undefined;
  const change = selected?.value != null && previous?.value != null && previous.value > 0 ? (selected.value - previous.value) / previous.value * 100 : null;
  function exportCSV() {
    const rows = ["Mês;Custo por hora (R$)", ...series.map(item => `${item.mes};${item.value === null ? "" : (item.value / 100).toFixed(2).replace(".", ",")}`)];
    const url = URL.createObjectURL(new Blob(["\uFEFF", rows.join("\r\n")], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = `custo-hora-${year}.csv`; document.body.append(anchor); anchor.click(); anchor.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 1000); onExport();
  }
  return <Panel title="Custo por hora" subtitle="Evolução mensal" className="sb-chart-panel" action={<button type="button" className="sb-icon-button" disabled={!available.length} aria-label="Exportar custo mensal em CSV" onClick={exportCSV}><Download size={17} /></button>}>
    <div className="sb-chart-summary"><div><strong>{selected?.value != null ? money(selected.value) : "—"}<small>/ h</small></strong><span>{selected ? `${monthLabel(selected.mes, true)} de ${year}` : `Sem registros em ${year}`}</span></div>{change !== null && <span className={`sb-change ${change > 0 ? "sb-warn" : "sb-good"}`}>{change > 0 ? <ArrowUpRight size={15} /> : <ArrowDownRight size={15} />}{pct(Math.abs(change))}<span>vs. mês anterior</span></span>}</div>
    {available.length ? <><div className="sb-chart" role="img" aria-label={`Evolução mensal do custo por hora em ${year}. Valores disponíveis no seletor abaixo.`}><ResponsiveContainer width="100%" height="100%"><AreaChart data={series} margin={{ top: 12, right: 8, left: 0, bottom: 0 }}><defs><linearGradient id={`cost-${gradientId}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--sb-accent)" stopOpacity={0.2} /><stop offset="100%" stopColor="var(--sb-accent)" stopOpacity={0} /></linearGradient></defs><CartesianGrid vertical={false} stroke="var(--sb-border)" strokeDasharray="3 5" /><XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "var(--sb-muted)", fontSize: 11 }} minTickGap={18} dy={9} /><YAxis width={46} axisLine={false} tickLine={false} tick={{ fill: "var(--sb-muted)", fontSize: 10 }} tickFormatter={value => compact.format(Number(value) / 100)} /><Tooltip content={<ChartTooltip />} cursor={{ stroke: "var(--sb-muted)", strokeDasharray: "3 4" }} /><Area type="monotone" dataKey="value" stroke="var(--sb-accent)" fill={`url(#cost-${gradientId})`} strokeWidth={2.5} connectNulls={false} dot={{ r: 3, strokeWidth: 0, fill: "var(--sb-accent)" }} activeDot={{ r: 5 }} isAnimationActive={false} /></AreaChart></ResponsiveContainer></div><div className="sb-months" role="group" aria-label="Consultar mês">{series.map(item => <button type="button" key={item.mes} disabled={item.value === null} aria-pressed={selected?.mes === item.mes} aria-label={`${monthLabel(item.mes, true)}${item.value === null ? ": sem dados" : `: ${money(item.value)} por hora`}`} onClick={() => setSelectedMonth(item.mes)}>{item.label}</button>)}</div></> : <Empty text="O gráfico estará disponível quando houver custos por hora registrados." />}
  </Panel>;
}
function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: ReadonlyArray<{ value?: unknown }>; label?: ReactNode }) {
  const value = payload?.[0]?.value;
  if (!active || typeof value !== "number") return null;
  return <div className="sb-tooltip"><span>{label}</span><strong>{money(value)} / h</strong></div>;
}
function Usage({ usage }: { usage: DashboardData["usoCota"] }) {
  const difference = safe(usage.diferencaPontos);
  const status = difference > 1 ? "Uso acima da participação" : difference < -1 ? "Uso abaixo da participação" : "Uso equilibrado";
  return <Panel title="Uso da cota" subtitle="Participação × utilização"><div className="sb-usage-value"><strong>{pct(usage.percentualUso)}</strong><span>de utilização registrada</span></div><div className="sb-usage-bars">{[{ label: "Sua participação", value: usage.percentualSociedade }, { label: "Uso registrado", value: usage.percentualUso }].map(item => <div key={item.label}><div className="sb-row"><span>{item.label}</span><strong>{pct(item.value)}</strong></div><div className="sb-track"><i style={{ width: `${Math.max(0, Math.min(100, safe(item.value)))}%` }} /></div></div>)}</div><div className={`sb-usage-status ${difference > 1 ? "sb-warn" : "sb-good"}`}><span>{status}</span><strong>{difference > 0 ? "+" : ""}{number.format(difference)} p.p.</strong></div><p className="sb-footnote">Diferença entre o percentual de uso e a participação societária. Não representa saldo financeiro.</p></Panel>;
}

// Todos os valores monetários permanecem em centavos até a formatação.
export function buildProjection(data: DashboardData) {
  const months = data.ano === currentYear() ? Math.max(1, Number(hojeBrasilia().slice(5, 7))) : 12;
  const costs = data.projecaoCustos;
  const fixedMonthly = safe(costs.fixoCentavos) / months;
  const flownHours = Math.max(0, safe(data.estatisticas.horas));
  const variableTotal = safe(costs.variavelPorVooCentavos) + safe(costs.variavelPorHoraCentavos);
  const extraTotal = safe(costs.extraCentavos);
  const variableHourly = flownHours > 0 ? variableTotal / flownHours : 0;
  const extraHourly = flownHours > 0 ? extraTotal / flownHours : 0;
  const fuelHourly = flownHours > 0 ? safe(costs.combustivelCentavos) / flownHours : 0;
  const rows = Array.from({ length: MAX_HOURS }, (_, index) => {
    const hours = index + 1;
    const fixedPerHour = fixedMonthly / hours;
    const hourlyCost = fixedPerHour + variableHourly + extraHourly;
    return { hours, fixedPerHour, variableHourly, extraHourly, fuelHourly, hourlyCost, totalCost: fixedMonthly + (variableHourly + extraHourly) * hours };
  });
  return { months, fixedMonthly, flownHours, variableHourly, extraHourly, fuelHourly, rows,
    noCosts: [costs.fixoCentavos, costs.variavelPorVooCentavos, costs.variavelPorHoraCentavos, costs.extraCentavos].every(value => safe(value) === 0),
    insufficientHours: flownHours === 0,
  };
}
function Projection({ data }: { data: DashboardData }) {
  const projection = useMemo(() => buildProjection(data), [data]);
  const [target, setTarget] = useState(6);
  const [compare, setCompare] = useState(12);
  const [compareEnabled, setCompareEnabled] = useState(false);
  const [draft, setDraft] = useState("6");
  const [expanded, setExpanded] = useState(false);
  const selected = projection.rows[target - 1]!;
  const comparison = projection.rows[compare - 1]!;
  const saving = selected.hourlyCost > 0 ? (selected.hourlyCost - comparison.hourlyCost) / selected.hourlyCost * 100 : 0;
  const sliderId = useId();
  const hasCost = !projection.noCosts;
  const update = (value: number) => { const next = clamp(value); setTarget(next); setDraft(String(next)); };
  return <div className="sb-stack">
    {projection.noCosts && <div className="sb-alert"><Info size={18} /><span>Sem custos registrados neste período. A simulação ficará disponível quando houver uma base de cálculo.</span></div>}
    {projection.insufficientHours && hasCost && <div className="sb-alert"><Info size={18} /><span>Sem horas registradas. A simulação considera apenas o custo fixo; não é possível estimar variáveis e extras por hora.</span></div>}
    <div className="sb-projection-grid">
      <Panel title="Planeje sua utilização" subtitle="Ajuste as horas e acompanhe o custo estimado." className="sb-simulator">
        <div className="sb-hours-control"><button type="button" className="sb-icon-button" aria-label="Diminuir uma hora" disabled={target <= MIN_HOURS} onClick={() => update(target - 1)}><Minus size={20} /></button><label><input aria-label="Horas mensais projetadas" type="number" inputMode="numeric" min={MIN_HOURS} max={MAX_HOURS} step={1} value={draft} onChange={event => { const value = event.target.value; setDraft(value); if (value !== "" && Number.isInteger(Number(value)) && Number(value) >= MIN_HOURS && Number(value) <= MAX_HOURS) setTarget(Number(value)); }} onBlur={() => update(draft.trim() === "" ? target : Number(draft))} onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }} /><span>horas por mês</span></label><button type="button" className="sb-icon-button" aria-label="Adicionar uma hora" disabled={target >= MAX_HOURS} onClick={() => update(target + 1)}><Plus size={20} /></button></div>
        <label className="sb-sr" htmlFor={sliderId}>Horas por mês</label><input id={sliderId} className="sb-slider" type="range" min={MIN_HOURS} max={MAX_HOURS} step={1} value={target} aria-valuetext={`${target} horas por mês`} onChange={event => update(Number(event.target.value))} style={{ "--sb-progress": `${(target - 1) / (MAX_HOURS - 1) * 100}%` } as CSSProperties} />
        <div className="sb-range-labels"><span>1 h</span><span>45 h</span></div>
        <div className="sb-presets" role="group" aria-label="Cenários de horas mensais">{[3, 6, 12, 20, 30, 45].map(hours => <button key={hours} type="button" aria-pressed={target === hours} onClick={() => update(hours)}>{hours} h</button>)}</div>
        <div className="sb-comparison-toggle"><div><strong>Comparar cenários</strong><span>Veja o efeito de voar mais ou menos.</span></div><button type="button" role="switch" aria-checked={compareEnabled} aria-label="Comparar cenários" onClick={() => setCompareEnabled(!compareEnabled)} className="sb-switch"><span /></button></div>
        {compareEnabled && <div className="sb-comparison sb-enter"><label htmlFor={`${sliderId}-compare`}>Comparar com</label><select id={`${sliderId}-compare`} value={compare} onChange={event => setCompare(Number(event.target.value))}>{projection.rows.map(row => <option key={row.hours} value={row.hours}>{row.hours} h / mês</option>)}</select><div><span>{hasCost ? money(comparison.hourlyCost) : "—"} / h</span><p>{hasCost ? `${number.format(Math.abs(saving))}% ${saving >= 0 ? "menor" : "maior"} por hora que o cenário de ${target} h.` : "Sem base de custos para comparar."}</p></div></div>}
      </Panel>
      <section className="sb-projection-result" aria-label="Resultado da simulação"><div className="sb-result-caption"><span className="sb-tag">ESTIMATIVA · {data.ano}</span><Gauge size={23} /></div><p>Custo estimado por hora</p><strong className="sb-result-value">{hasCost ? money(selected.hourlyCost) : "—"}<small>/ h</small></strong><span className="sb-result-detail">Para uma utilização de {target} h por mês</span><div className="sb-result-total"><span>Total mensal estimado</span><strong>{hasCost ? money(selected.totalCost) : "—"}</strong></div><div className="sb-result-lines"><div><span>Fixo diluído por hora</span><strong>{hasCost ? money(selected.fixedPerHour) : "—"}</strong></div><div><span>Variável por hora</span><strong>{projection.insufficientHours ? "—" : money(selected.variableHourly)}</strong></div><div><span>Extra por hora</span><strong>{projection.insufficientHours ? "—" : money(selected.extraHourly)}</strong></div></div><p className="sb-result-note">{projection.insufficientHours ? "Estimativa parcial: apenas custos fixos." : "Estimativa baseada no histórico do período selecionado."} Não representa cobrança.</p></section>
    </div>
    <Panel title="Curva de custo" subtitle="O custo fixo por hora diminui conforme a utilização aumenta.">
      {hasCost ? <div className="sb-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={projection.rows} margin={{ top: 15, right: 15, bottom: 0, left: 0 }}><CartesianGrid vertical={false} stroke="var(--sb-border)" strokeDasharray="3 5" /><XAxis dataKey="hours" type="number" domain={[1, 45]} ticks={[1, 6, 12, 20, 30, 45]} tickFormatter={value => `${value}h`} axisLine={false} tickLine={false} tick={{ fill: "var(--sb-muted)", fontSize: 11 }} /><YAxis width={50} tickFormatter={value => compact.format(Number(value) / 100)} axisLine={false} tickLine={false} tick={{ fill: "var(--sb-muted)", fontSize: 11 }} /><Tooltip content={<ProjectionTooltip />} /><ReferenceLine x={target} stroke="var(--sb-accent)" strokeDasharray="4 4" />{compareEnabled && <ReferenceLine x={compare} stroke="var(--sb-muted)" strokeDasharray="4 4" />}<Area type="monotone" dataKey="hourlyCost" stroke="var(--sb-accent)" fill="var(--sb-tint)" strokeWidth={2.5} isAnimationActive={false} /></AreaChart></ResponsiveContainer></div> : <Empty text="Sem base de custos para desenhar a curva." />}
    </Panel>
    <Panel title="Base de cálculo" subtitle={`Dados de ${data.ano} · ${projection.months} ${projection.months === 1 ? "mês considerado" : "meses considerados"}`}>
      <div className="sb-calculation-grid"><div><span>Fixo médio mensal</span><strong>{money(projection.fixedMonthly)}</strong><small>Fixo acumulado ÷ {projection.months} meses</small></div><div><span>Variável por hora</span><strong>{projection.insufficientHours ? "—" : money(projection.variableHourly)}</strong><small>Variáveis por voo e hora ÷ horas</small></div><div><span>Extras por hora</span><strong>{projection.insufficientHours ? "—" : money(projection.extraHourly)}</strong><small>Extras acumulados ÷ horas</small></div><div><span>Combustível / hora</span><strong>{projection.insufficientHours ? "—" : money(projection.fuelHourly)}</strong><small>Referência; não somada novamente</small></div></div>
      <details className="sb-method"><summary>Como a estimativa é calculada?</summary><p>Custo por hora = fixo médio mensal ÷ horas simuladas + variável por hora + extras por hora. Total mensal = fixo médio mensal + (variável por hora + extras por hora) × horas simuladas.</p><p>No ano atual, o fixo é dividido pelos meses decorridos, incluindo o mês em andamento; nos anos anteriores, por 12. As taxas variáveis usam {horas(projection.flownHours)} registradas no período. O combustível é apresentado como referência, mantendo a regra do componente original; sua inclusão nos grupos de custos depende da classificação recebida do backend.</p><p>O escopo dos valores é o mesmo retornado pelo painel. Este componente não aplica um novo rateio por participação societária.</p></details>
      <button type="button" className="sb-text-button" aria-expanded={expanded} aria-controls={`${sliderId}-table`} onClick={() => setExpanded(!expanded)}>{expanded ? "Ocultar cenários detalhados" : "Consultar todos os cenários"}<ChevronRight size={15} style={{ transform: expanded ? "rotate(90deg)" : undefined }} /></button>
      {expanded && <div id={`${sliderId}-table`} className="sb-table-wrap"><table><caption>Cenários mensais de 1 a 45 horas</caption><thead><tr><th scope="col">Horas / mês</th><th scope="col">Fixo / hora</th><th scope="col">Custo / hora</th><th scope="col">Total mensal</th></tr></thead><tbody>{projection.rows.map(row => <tr key={row.hours} className={row.hours === target ? "sb-selected-row" : ""}><th scope="row"><button type="button" aria-label={`Simular ${row.hours} horas por mês`} onClick={() => update(row.hours)}>{row.hours} h{row.hours === target && <Check size={13} />}</button></th><td>{hasCost ? money(row.fixedPerHour) : "—"}</td><td>{hasCost ? money(row.hourlyCost) : "—"}</td><td>{hasCost ? money(row.totalCost) : "—"}</td></tr>)}</tbody></table></div>}
    </Panel>
  </div>;
}
function ProjectionTooltip({ active, payload, label }: { active?: boolean; payload?: ReadonlyArray<{ value?: unknown }>; label?: ReactNode }) {
  const value = payload?.[0]?.value;
  return active && typeof value === "number" ? <div className="sb-tooltip"><span>{label} horas / mês</span><strong>{money(value)} / h</strong></div> : null;
}
function Empty({ text }: { text: string }) { return <p className="sb-empty">{text}</p>; }
function State({ title, text, retry }: { title: string; text: string; retry?: () => void }) { return <section className="sb-state"><Plane size={32} /><h2>{title}</h2><p>{text}</p>{retry && <button type="button" className="sb-primary" onClick={retry}>Tentar novamente</button>}</section>; }
function Skeleton() { return <div className="sb-stack" role="status"><span className="sb-sr">Carregando indicadores da aeronave</span><div className="sb-metrics">{[0, 1, 2, 3].map(item => <div className="sb-skeleton sb-skeleton-metric" key={item} />)}</div><div className="sb-overview-grid"><div className="sb-skeleton sb-skeleton-chart" /><div className="sb-skeleton sb-skeleton-chart" /></div></div>; }

const STYLES = `
.sb-air{box-sizing:border-box;--sb-bg:#f5f6f8;--sb-panel:#fff;--sb-text:#18232d;--sb-muted:#69757f;--sb-border:#e6e9ed;--sb-accent:#246c86;--sb-tint:#eaf3f6;--sb-good:#20765c;--sb-warn:#9d602a;--sb-shadow:0 2px 8px #18314003;--sb-control:#eef0f3;color-scheme:light;color:var(--sb-text);background:#050c11;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Display","Segoe UI",sans-serif;-webkit-font-smoothing:antialiased;font-size:14px;line-height:1.5;max-width:1480px;width:100%;min-width:0;margin:0 auto;padding:32px clamp(16px,3vw,40px) max(36px,env(safe-area-inset-bottom));font-variant-numeric:tabular-nums;border:1px solid #000;border-radius:23px;overflow:hidden}
.sb-air *,.sb-air *:before,.sb-air *:after{box-sizing:border-box}.sb-air :where(h1,h2,h3,p){margin:0}.sb-air button,.sb-air input,.sb-air select{font:inherit}.sb-air button{cursor:pointer;color:inherit}.sb-air button,.sb-air select,.sb-air input{ -webkit-tap-highlight-color:transparent}.sb-air button{touch-action:manipulation}.sb-air button:disabled{opacity:.35;cursor:default}.sb-air button:focus-visible,.sb-air input:focus-visible,.sb-air select:focus-visible,.sb-air summary:focus-visible{outline:3px solid var(--sb-accent);outline-offset:4px}.sb-air button{transition:background .18s,transform .18s,box-shadow .18s}.sb-air button:active:not(:disabled){transform:scale(.96)}.sb-air svg{flex-shrink:0}.sb-air select{color:var(--sb-text);color-scheme:inherit;background:var(--sb-panel);max-width:100%;border:0;border-radius:8px;min-height:44px;padding:0 8px;cursor:pointer}.sb-air select option{background:var(--sb-panel);color:var(--sb-text)}
.sb-header{display:flex;align-items:center;justify-content:space-between;gap:24px;margin-bottom:28px}.sb-title h1{font-size:clamp(28px,3vw,37px);font-weight:650;letter-spacing:-1.4px;line-height:1.15;margin:5px 0 8px}.sb-title h1>span{color:var(--sb-accent)}.sb-title p{color:var(--sb-muted);font-size:13px}.sb-eyebrow{font-size:10px;letter-spacing:1.9px;color:var(--sb-muted);font-weight:650}.sb-toolbar{display:flex;align-items:center;gap:10px;flex-shrink:0}.sb-aircraft{display:flex;align-items:center;gap:8px;min-height:44px;padding:0 12px;border:1px solid var(--sb-border);border-radius:12px;background:var(--sb-panel);font-weight:600;font-size:13px}.sb-aircraft svg{color:var(--sb-accent)}.sb-aircraft select{padding:0;max-width:170px}.sb-year{display:flex;align-items:center;background:var(--sb-panel);border:1px solid var(--sb-border);border-radius:12px}.sb-year button{display:grid;place-items:center;width:40px;height:44px;border:0;background:none}.sb-year>span{font-size:13px;min-width:40px;text-align:center;font-weight:600}.sb-icon-button{display:inline-grid;place-items:center;border:1px solid var(--sb-border);border-radius:12px;background:var(--sb-panel);width:44px;height:44px;flex-shrink:0}.sb-navigation{display:flex;align-items:center;justify-content:space-between;margin-bottom:24px}.sb-period{color:var(--sb-muted);font-size:12px}.sb-segment{position:relative;isolation:isolate;display:grid;grid-template-columns:1fr 1fr;padding:4px;background:var(--sb-control);border-radius:13px;width:330px}.sb-segment-thumb{position:absolute;z-index:-1;left:4px;top:4px;bottom:4px;width:calc((100% - 8px)/2);border-radius:10px;background:var(--sb-panel);box-shadow:0 1px 5px #0000000c;transition:transform .32s cubic-bezier(.22,1,.36,1)}.sb-segment button{display:flex;align-items:center;justify-content:center;gap:8px;height:40px;border:0;background:transparent;color:var(--sb-muted);font-size:13px;font-weight:550;border-radius:10px}.sb-segment button[aria-selected=true]{color:var(--sb-text)}
.sb-stack{display:flex;flex-direction:column;gap:20px;min-width:0}.sb-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}.sb-metric{container-type:inline-size;background:var(--sb-panel);border:1px solid var(--sb-border);border-radius:18px;padding:20px;box-shadow:var(--sb-shadow);min-width:0}.sb-metric>div{display:flex;align-items:center;gap:9px;color:var(--sb-muted);font-size:12px}.sb-metric svg{color:var(--sb-accent)}.sb-metric>strong{display:block;font-weight:620;font-size:clamp(21px,2vw,29px);letter-spacing:-1px;line-height:1.25;margin:15px 0 5px;overflow-wrap:anywhere}.sb-metric>strong[data-money=true]{font-size:17px;font-size:clamp(12px,calc(160cqw / var(--sb-value-length)),29px);white-space:nowrap}.sb-metric small{color:var(--sb-muted);font-size:11px}.sb-overview-grid{display:grid;grid-template-columns:minmax(0,1.8fr) minmax(280px,1fr);gap:20px}.sb-detail-grid{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:20px;align-items:start}.sb-panel{padding:24px;background:var(--sb-panel);border:1px solid var(--sb-border);border-radius:20px;box-shadow:var(--sb-shadow);min-width:0}.sb-panel-heading{display:flex;align-items:center;justify-content:space-between;gap:14px;margin-bottom:22px}.sb-panel-heading h2{font-size:15px;font-weight:620;letter-spacing:-.3px}.sb-panel-heading p{color:var(--sb-muted);font-size:12px;margin-top:4px}.sb-panel-heading>.sb-icon-button{border:0;background:var(--sb-bg)}.sb-tag{display:inline-flex;align-items:center;background:var(--sb-control);border-radius:7px;color:var(--sb-muted);padding:5px 8px;font-size:10px;font-weight:550;white-space:nowrap}.sb-chart-summary{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:10px}.sb-chart-summary>div>strong{white-space:nowrap;display:block;font-size:32px;font-weight:600;letter-spacing:-1.3px;line-height:1.2}.sb-chart-summary small{font-size:14px;font-weight:400;letter-spacing:0;color:var(--sb-muted);margin-left:5px}.sb-chart-summary>div>span{display:block;margin-top:5px;color:var(--sb-muted);font-size:12px;text-transform:capitalize}.sb-change{display:flex;align-items:center;flex-wrap:wrap;justify-content:flex-end;gap:3px;font-size:12px}.sb-change>span{width:100%;font-size:10px;text-align:right;color:var(--sb-muted)}.sb-good{color:var(--sb-good)}.sb-warn{color:var(--sb-warn)}.sb-chart{height:230px;width:100%;min-width:0}.sb-tooltip{display:flex;flex-direction:column;gap:4px;background:var(--sb-panel);border:1px solid var(--sb-border);border-radius:12px;padding:12px 15px;box-shadow:0 8px 28px #00000018;font-size:12px;color:var(--sb-text)}.sb-tooltip>span{color:var(--sb-muted);text-transform:capitalize}.sb-months{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:2px;margin-top:16px}.sb-months button{padding:0;min-height:36px;border:0;background:transparent;border-radius:8px;font-size:10px;color:var(--sb-muted);text-transform:capitalize}.sb-months button[aria-pressed=true]{background:var(--sb-tint);color:var(--sb-accent);font-weight:700}.sb-usage-value{margin:15px 0 29px}.sb-usage-value strong{display:block;font-size:47px;line-height:1.15;letter-spacing:-2.4px;font-weight:600}.sb-usage-value>span{color:var(--sb-muted);font-size:12px}.sb-usage-bars{display:flex;flex-direction:column;gap:21px}.sb-row{display:flex;align-items:center;justify-content:space-between;gap:16px;min-width:0}.sb-row>span:first-child{overflow-wrap:anywhere}.sb-row strong{font-weight:550;flex-shrink:0}.sb-usage-bars .sb-row{font-size:12px;margin-bottom:9px}.sb-track{height:5px;background:var(--sb-control);border-radius:8px;overflow:hidden;min-width:0}.sb-track>i{display:block;height:100%;border-radius:inherit;background:var(--sb-accent);transition:width .4s}.sb-usage-bars>div:first-child .sb-track>i{opacity:.35}.sb-usage-status{display:flex;justify-content:space-between;gap:12px;font-size:11px;margin-top:27px;padding:15px 0;border-top:1px solid var(--sb-border);border-bottom:1px solid var(--sb-border)}.sb-usage-status strong{white-space:nowrap}.sb-footnote{font-size:10px;color:var(--sb-muted);line-height:1.6;margin-top:13px}.sb-cost-total{display:flex;align-items:center;justify-content:space-between;gap:14px;padding-bottom:20px;border-bottom:1px solid var(--sb-border);margin-bottom:3px}.sb-cost-total>span{color:var(--sb-muted);font-size:12px}.sb-cost-total>strong{font-size:22px;font-weight:600;letter-spacing:-.7px}.sb-category{padding:17px 0;border-bottom:1px solid var(--sb-border)}.sb-category:last-child{border:0}.sb-category>.sb-row{font-size:12px}.sb-category .sb-secondary{margin-top:9px;font-size:10px;color:var(--sb-muted);gap:14px}.sb-secondary .sb-track{flex:1}.sb-secondary>span{width:42px;text-align:right}.sb-destination{display:flex;align-items:center;gap:15px;padding:14px 0;border-bottom:1px solid var(--sb-border)}.sb-destination:last-child{border:0}.sb-rank{font-size:11px;color:var(--sb-muted)}.sb-destination>div{flex:1;min-width:0}.sb-destination .sb-row{font-size:12px;margin-bottom:8px}.sb-destination .sb-row>span{color:var(--sb-muted);font-size:11px;white-space:nowrap}.sb-destination .sb-track{height:3px}.sb-destination .sb-track>i{opacity:.65}.sb-flight>div{display:flex;align-items:center;gap:20px}.sb-flight>div>span{font-size:22px;letter-spacing:-.7px;font-weight:600;overflow-wrap:anywhere;min-width:0}.sb-flight-line{height:1px;background:var(--sb-border);position:relative;flex:1;min-width:30px;text-align:center}.sb-flight-line svg{position:absolute;left:50%;top:0;transform:translate(-50%,-50%) rotate(90deg);background:var(--sb-panel);color:var(--sb-accent)}.sb-flight footer{display:flex;align-items:center;justify-content:space-between;gap:12px;color:var(--sb-muted);font-size:11px;margin-top:23px}.sb-flight footer strong{font-weight:500;color:var(--sb-text)}
.sb-projection-grid{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:20px;align-items:start}.sb-simulator{padding:28px}.sb-hours-control{display:flex;justify-content:center;align-items:center;gap:24px;margin:34px 0 24px}.sb-hours-control>.sb-icon-button{border:0;background:var(--sb-control);border-radius:50%;width:44px;height:44px}.sb-hours-control>label{text-align:center;min-width:130px}.sb-hours-control input{display:block;border:0;width:130px;text-align:center;font-size:66px;letter-spacing:-4px;font-weight:550;line-height:1.1;padding:0;background:transparent;color:var(--sb-text);appearance:textfield;-moz-appearance:textfield;border-radius:12px}.sb-hours-control input::-webkit-inner-spin-button,.sb-hours-control input::-webkit-outer-spin-button{-webkit-appearance:none;margin:0}.sb-hours-control label>span{color:var(--sb-muted);font-size:12px;display:block;margin-top:6px}.sb-slider{-webkit-appearance:none;appearance:none;background:transparent;height:44px;width:100%;cursor:pointer;margin:0;touch-action:pan-y}.sb-slider::-webkit-slider-runnable-track{height:6px;border-radius:10px;background:linear-gradient(to right,var(--sb-accent) var(--sb-progress),var(--sb-control) var(--sb-progress))}.sb-slider::-moz-range-track{height:6px;border-radius:10px;background:var(--sb-control)}.sb-slider::-moz-range-progress{height:6px;border-radius:10px;background:var(--sb-accent)}.sb-slider::-webkit-slider-thumb{-webkit-appearance:none;width:28px;height:28px;border-radius:50%;background:#fff;border:1px solid #d9dfe4;box-shadow:0 2px 7px #0002;margin-top:-11px}.sb-slider::-moz-range-thumb{width:28px;height:28px;border-radius:50%;background:#fff;border:1px solid #d9dfe4;box-shadow:0 2px 7px #0002}.sb-range-labels{display:flex;justify-content:space-between;font-size:11px;color:var(--sb-muted)}.sb-presets{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px;margin:20px 0 28px}.sb-presets button{height:40px;border:1px solid var(--sb-border);border-radius:10px;background:transparent;font-size:12px}.sb-presets button[aria-pressed=true]{background:var(--sb-tint);border-color:var(--sb-accent);color:var(--sb-accent)}.sb-comparison-toggle{display:flex;align-items:center;justify-content:space-between;gap:15px;border-top:1px solid var(--sb-border);padding-top:23px}.sb-comparison-toggle strong{font-size:13px;font-weight:550;display:block}.sb-comparison-toggle>div>span{font-size:11px;color:var(--sb-muted);display:block;margin-top:3px}.sb-switch{width:51px;height:31px;border:0;border-radius:30px;background:var(--sb-control);padding:3px;flex-shrink:0;position:relative}.sb-switch:before{content:"";position:absolute;inset:-7px 0}.sb-switch>span{display:block;width:25px;height:25px;border-radius:50%;background:#fff;box-shadow:0 1px 4px #0002;transition:transform .25s cubic-bezier(.22,1,.36,1)}.sb-switch[aria-checked=true]{background:var(--sb-good)}.sb-switch[aria-checked=true]>span{transform:translateX(20px)}.sb-comparison{display:grid;grid-template-columns:1fr auto;gap:14px;align-items:center;margin-top:20px;padding:15px;background:var(--sb-bg);border-radius:12px;font-size:12px}.sb-comparison select{border:1px solid var(--sb-border)}.sb-comparison>div{grid-column:1/-1}.sb-comparison>div>span{font-size:19px;font-weight:600}.sb-comparison p{font-size:11px;color:var(--sb-muted);margin-top:4px}.sb-projection-result{background:#183944;color:#f6fafb;border:1px solid #ffffff08;border-radius:20px;padding:30px;min-width:0}.sb-result-caption{display:flex;align-items:center;justify-content:space-between;margin-bottom:32px}.sb-result-caption .sb-tag{background:#ffffff12;color:#d5e5e9;font-size:9px;letter-spacing:1px}.sb-result-caption>svg{color:#a6c7d1}.sb-projection-result>p:not(.sb-result-note){font-size:12px;color:#bfd0d6;margin-bottom:9px}.sb-result-value{display:block;font-size:clamp(30px,3vw,46px);line-height:1.15;letter-spacing:-1.8px;font-weight:550;overflow-wrap:anywhere}.sb-result-value small{font-size:15px;letter-spacing:0;font-weight:400;color:#bfd0d6;margin-left:6px}.sb-result-detail{display:block;font-size:11px;color:#bfd0d6;margin-top:12px}.sb-result-total{display:flex;align-items:center;justify-content:space-between;gap:15px;padding:23px 0;border-block:1px solid #ffffff1a;margin:28px 0 20px}.sb-result-total>span{font-size:12px;color:#bfd0d6}.sb-result-total strong{font-size:21px;letter-spacing:-.5px;font-weight:550}.sb-result-lines{display:flex;flex-direction:column;gap:12px}.sb-result-lines>div{display:flex;justify-content:space-between;gap:16px;font-size:12px}.sb-result-lines span{color:#bfd0d6}.sb-result-lines strong{font-weight:500}.sb-result-note{color:#adc4cc;font-size:10px;line-height:1.7;margin-top:27px}.sb-calculation-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:20px}.sb-calculation-grid>div>span{color:var(--sb-muted);font-size:11px;display:block}.sb-calculation-grid strong{display:block;font-size:20px;font-weight:600;letter-spacing:-.6px;margin-top:6px}.sb-calculation-grid small{color:var(--sb-muted);font-size:10px;display:block;margin-top:6px}.sb-method{border-top:1px solid var(--sb-border);margin-top:24px;padding-top:14px;font-size:12px;color:var(--sb-muted)}.sb-method summary{cursor:pointer;min-height:44px;align-content:center;color:var(--sb-text)}.sb-method p{font-size:12px;line-height:1.8;margin-top:12px;max-width:900px}.sb-text-button{display:flex;align-items:center;justify-content:center;gap:8px;color:var(--sb-accent)!important;border:0;background:none;min-height:44px;padding:8px 0;font-size:12px;margin-top:10px;width:100%}.sb-table-wrap{overflow-x:auto;max-height:440px;overscroll-behavior:contain;border:1px solid var(--sb-border);border-radius:12px;margin-top:15px}.sb-table-wrap table{width:100%;border-collapse:collapse;font-size:12px;white-space:nowrap}.sb-table-wrap caption{padding:12px;text-align:left;font-size:11px;color:var(--sb-muted)}.sb-table-wrap th,.sb-table-wrap td{text-align:right;padding:10px 15px;border-bottom:1px solid var(--sb-border);font-weight:400}.sb-table-wrap thead th{position:sticky;top:0;background:var(--sb-panel);font-size:10px;color:var(--sb-muted);z-index:1}.sb-table-wrap th:first-child{text-align:left}.sb-table-wrap th button{border:0;background:none;min-height:44px;min-width:44px;display:flex;align-items:center;gap:8px;padding:0}.sb-selected-row{background:var(--sb-tint);color:var(--sb-accent)}
.sb-alert{display:flex;align-items:center;gap:12px;border:1px solid var(--sb-border);border-radius:12px;padding:14px 16px;font-size:12px;color:var(--sb-muted);margin-bottom:18px;background:var(--sb-panel)}.sb-alert button{border:0;background:none;text-decoration:underline;margin-left:auto;min-height:44px}.sb-empty{min-height:120px;display:grid;place-items:center;text-align:center;max-width:360px;margin:0 auto;padding:25px 12px;color:var(--sb-muted);font-size:12px;line-height:1.8}.sb-state{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;min-height:350px;padding:32px;gap:15px}.sb-state>svg{color:var(--sb-accent)}.sb-state h2{font-size:20px;font-weight:600;letter-spacing:-.5px}.sb-state p{font-size:13px;color:var(--sb-muted);max-width:380px}.sb-primary{background:var(--sb-accent);color:#fff!important;border:0;border-radius:12px;min-height:44px;padding:10px 18px}.sb-toast{position:fixed;bottom:max(24px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:12px;max-width:calc(100vw - 32px);width:max-content;padding:12px 16px;border:1px solid var(--sb-border);border-radius:16px;background:var(--sb-panel);color:var(--sb-text);box-shadow:0 8px 40px #0002;z-index:60;font-size:12px}.sb-toast>svg{color:var(--sb-accent)}.sb-toast button{display:grid;place-items:center;width:32px;height:32px;background:transparent;border:0}.sb-skeleton{background:var(--sb-control);border-radius:20px;animation:sb-pulse 1.5s ease-in-out infinite}.sb-skeleton-metric{height:145px}.sb-skeleton-chart{height:380px}.sb-sr{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap}.sb-enter{animation:sb-enter .35s cubic-bezier(.22,1,.36,1) both}.sb-spin{animation:sb-spin 1.2s linear infinite}@keyframes sb-enter{from{opacity:0;transform:translateY(7px)}to{opacity:1;transform:translateY(0)}}@keyframes sb-spin{to{transform:rotate(360deg)}}@keyframes sb-pulse{50%{opacity:.45}}
@media(hover:hover){.sb-icon-button:hover:not(:disabled),.sb-year button:hover:not(:disabled){background:var(--sb-control)}.sb-presets button:hover{border-color:var(--sb-accent)}.sb-months button:hover:not(:disabled){background:var(--sb-tint)}}
@media(min-width:1400px){.sb-chart{height:260px}.sb-panel{padding:28px}.sb-metric{padding:24px}}
@media(max-width:1000px){.sb-header{align-items:flex-start}.sb-toolbar{gap:6px}.sb-air{padding:24px 20px}.sb-overview-grid{grid-template-columns:minmax(0,1.4fr) minmax(240px,1fr)}.sb-panel{padding:20px}.sb-metrics{gap:12px}.sb-metric{padding:17px}.sb-projection-result{padding:25px}.sb-calculation-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:760px){.sb-header{flex-direction:column;gap:20px;margin-bottom:20px}.sb-toolbar{width:100%;gap:10px}.sb-aircraft{margin-right:auto}.sb-overview-grid,.sb-detail-grid,.sb-projection-grid{grid-template-columns:minmax(0,1fr)}.sb-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}.sb-metric>strong{font-size:27px}.sb-period{display:none}.sb-segment{width:100%}.sb-navigation{position:sticky;top:var(--sb-sticky-top,0px);z-index:15;background:var(--sb-bg);padding:10px 0;margin-top:-10px;margin-bottom:10px}.sb-chart{height:240px}.sb-usage-value{margin:0 0 24px}.sb-usage-bars{gap:16px}.sb-panel-heading{margin-bottom:20px}.sb-detail-grid{gap:16px}.sb-projection-result{padding:26px}.sb-result-value{font-size:42px}.sb-result-caption{margin-bottom:24px}.sb-result-total{margin-top:24px}.sb-metric{min-height:135px}.sb-stack{gap:16px}}
@media(max-width:480px){.sb-chart-summary{flex-direction:column}.sb-change{justify-content:flex-start}.sb-change>span{width:auto;text-align:left;margin-left:5px}.sb-air{padding:22px 14px max(24px,env(safe-area-inset-bottom));border-radius:23px}.sb-title h1{font-size:30px;letter-spacing:-1.2px}.sb-eyebrow{font-size:9px}.sb-title p{font-size:12px}.sb-toolbar{gap:8px}.sb-aircraft{padding:0 10px;font-size:12px;min-width:0}.sb-aircraft select{font-size:16px;max-width:135px}.sb-year button{width:32px}.sb-year>span{min-width:36px;font-size:12px}.sb-metrics{gap:10px}.sb-metric{padding:16px 13px;border-radius:16px}.sb-metric>div{font-size:11px;gap:7px}.sb-metric>div svg{width:16px;height:16px}.sb-metric>strong{font-size:24px;margin-top:16px;letter-spacing:-.9px}.sb-metric small{font-size:10px;line-height:1.5;display:block}.sb-panel{padding:20px 16px;border-radius:18px}.sb-panel-heading h2{font-size:14px}.sb-panel-heading p{font-size:11px}.sb-chart-summary>div>strong{font-size:29px}.sb-chart{height:215px}.sb-months{grid-template-columns:repeat(6,minmax(0,1fr));gap:4px}.sb-months button{min-height:44px;font-size:11px}.sb-usage-value strong{font-size:43px}.sb-category>.sb-row{gap:10px;font-size:11px}.sb-category .sb-row>strong{max-width:48%;overflow-wrap:anywhere;text-align:right}.sb-cost-total>strong{font-size:20px}.sb-cost-total>span{font-size:11px}.sb-presets{gap:5px}.sb-presets button{min-height:44px;font-size:11px}.sb-hours-control{gap:18px;margin-top:26px}.sb-result-value{font-size:36px}.sb-result-total strong{font-size:20px}.sb-calculation-grid{gap:22px 14px}.sb-calculation-grid strong{font-size:18px}.sb-comparison select{font-size:16px}.sb-alert{align-items:flex-start;font-size:11px}.sb-alert button{margin-top:-8px}.sb-table-wrap th,.sb-table-wrap td{padding:8px 12px}.sb-table-wrap{margin-inline:-2px}.sb-flight>div>span{font-size:20px}}
@media(max-width:350px){.sb-air{padding-inline:10px}.sb-toolbar{gap:5px}.sb-aircraft{padding-inline:7px;gap:5px}.sb-aircraft select{max-width:100px}.sb-toolbar>.sb-icon-button{width:40px}.sb-metric>strong{font-size:21px}.sb-chart-summary{flex-direction:column}.sb-change{justify-content:flex-start}.sb-change>span{width:auto;text-align:left;margin-left:5px}.sb-hours-control{gap:12px}.sb-result-value{font-size:32px}}
@media(prefers-color-scheme:dark){.sb-air{box-sizing:border-box;--sb-bg:#10171d;--sb-panel:#182129;--sb-text:#edf1f5;--sb-muted:#99a8b5;--sb-border:#ffffff0e;--sb-accent:#85bdce;--sb-tint:#213943;--sb-control:#232f39;--sb-good:#89c9ad;--sb-warn:#e4b386;--sb-shadow:none;color-scheme:dark}}
:where(.dark,[data-theme="dark"]) .sb-air,.sb-air[data-theme="dark"]{--sb-bg:#10171d;--sb-panel:#182129;--sb-text:#edf1f5;--sb-muted:#99a8b5;--sb-border:#ffffff0e;--sb-accent:#85bdce;--sb-tint:#213943;--sb-control:#232f39;--sb-good:#89c9ad;--sb-warn:#e4b386;--sb-shadow:none;color-scheme:dark}
:where(.light,[data-theme="light"]) .sb-air,.sb-air[data-theme="light"]{--sb-bg:#f5f6f8;--sb-panel:#fff;--sb-text:#18232d;--sb-muted:#69757f;--sb-border:#e6e9ed;--sb-accent:#246c86;--sb-tint:#eaf3f6;--sb-good:#20765c;--sb-warn:#9d602a;--sb-control:#eef0f3;--sb-shadow:0 2px 8px #18314003;color-scheme:light}
@media(prefers-reduced-motion:reduce){.sb-air *,.sb-air *:before,.sb-air *:after{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
`;
