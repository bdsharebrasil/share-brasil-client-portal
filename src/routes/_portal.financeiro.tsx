// Substitui integralmente a rota financeira enviada. CSS isolado no próprio arquivo.
import { createFileRoute } from "@tanstack/react-router";
import ERP_STYLES from "./financeiro-erp.css?raw";
import MODERN_STYLES from "./financeiro-moderno.css?raw";
import { AircraftImage, PageHeader, Tabs } from "@/components/portal/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CustosBalanco } from "@/components/portal/CustosBalanco";
import { PeriodPicker } from "@/components/portal/PeriodPicker";
import GlassFolder from "@/components/ui/glass-folder-cards";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  FileText,
  Loader2,
  Plane,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { DocumentoDialog } from "@/components/portal/DocumentoDialog";
import { ComprovanteDialog, type AlvoComprovante } from "@/components/portal/ComprovanteDialog";
import { useUploadComprovante, COMPROVANTE_ACCEPT } from "@/hooks/useUploadComprovante";
import { useAeronaveSelecionada } from "@/lib/aeronave-selecionada";
import { estaPago } from "@/lib/financeiro";
import { calcularIndicadoresViagemCombustivel } from "@/lib/indicadores-despesas-cotista";
import { usePortalClock } from "@/lib/clock";
import { api, mensagemErro } from "@/lib/api";
import { duracaoCusto, percentualCusto, type CustosPortal } from "@/lib/custos-portal";
import { centavos, data, diasAte, mesAtual, mesLabel, ultimosMeses } from "@/lib/format";
import {
  useAbastecimentos,
  useAeronaveDashboard,
  useBaixas,
  useBalanco,
  useFinanceiro,
} from "@/lib/queries";
import type { Abastecimento, Despesa, LancamentoBalanco, VooDiario } from "@/lib/portal-types";

type Tab = "visao" | "balanco" | "graficos" | "abastecimentos";
type Status = "todos" | "aberto" | "atrasado" | "pago" | "enviado";
type Sort = "recente" | "vencimento" | "maior" | "menor";
const TABS = [
  { value: "visao", label: "Visão geral" },
  { value: "balanco", label: "Meu balanço" },
  { value: "graficos", label: "Análise de custos" },
  { value: "abastecimentos", label: "Abastecimentos" },
] as const;
export const Route = createFileRoute("/_portal/financeiro")({
  validateSearch: (s: Record<string, unknown>): { tab?: Tab | undefined } => ({
    tab: TABS.some((t) => t.value === s["tab"]) ? (s["tab"] as Tab) : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Financeiro · Portal Cliente Share Brasil" },
      {
        name: "description",
        content: "Despesas, rateios, documentos e abastecimentos da sua cota.",
      },
    ],
  }),
  component: Financeiro,
});

const n = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const restante = (d: { valor_rateado_centavos: number; valor_pago_real_centavos: number }) =>
  Math.max(0, n(d.valor_rateado_centavos) - n(d.valor_pago_real_centavos));
const pago = (status: unknown) =>
  estaPago(
    String(status || "")
      .trim()
      .toUpperCase(),
  );
const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
const pct = (v: number) => `${v.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
const qty = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const monthOf = (v: unknown) => String(v || "").slice(0, 7);
const dueOf = (d: Despesa | LancamentoBalanco): string | undefined =>
  "data_vencimento" in d && typeof d.data_vencimento === "string" ? d.data_vencimento : undefined;
const titleOf = (d: Despesa | LancamentoBalanco) =>
  d.descricao_despesa || d.categoria_nome || "Despesa";
const sum = <T,>(rows: T[], get: (item: T) => unknown) =>
  rows.reduce((a, item) => a + n(get(item)), 0);
function previousMonth(month: string, offset = 1) {
  const [y, m] = month.split("-").map(Number);
  const date = new Date(Date.UTC(y!, m! - 1 - offset, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}
function monthsOfYear(year: number) {
  return Array.from({ length: 12 }, (_, index) => `${year}-${String(index + 1).padStart(2, "0")}`);
}
const FOLDER_ARTS = ["aurora", "dusk", "ember", "verdant"] as const;
function periodLabel(months: string[]) {
  return months.length === 1 ? mesLabel(months[0]!, true) : `${months.length} meses selecionados`;
}
function Financeiro() {
  const queryClient = useQueryClient();
  usePortalClock();
  const { tab = "visao" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const currentMonth = mesAtual();
  const currentYear = Number(currentMonth.slice(0, 4));
  const [months, setMonths] = useState<string[]>([currentMonth]);
  const [fuelYear, setFuelYear] = useState(currentMonth.slice(0, 4));
  const [hidden, setHidden] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState<Status>("todos");
  const [sort, setSort] = useState<Sort>("recente");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selected, setSelected] = useState<Despesa | LancamentoBalanco | null>(null);
  const [target, setTarget] = useState<AlvoComprovante | null>(null);
  const [documentPath, setDocumentPath] = useState<string | null>(null);
  const [visible, setVisible] = useState(12);
  const [openFolder, setOpenFolder] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const { aeronave } = useAeronaveSelecionada();
  const financial = useFinanceiro();
  const settlements = useBaixas();
  const balance = useBalanco(months, aeronave?.aeronave_id ?? "");
  const fuelMonths = useMemo(
    () => (tab === "abastecimentos" ? monthsOfYear(Number(fuelYear)) : months),
    [fuelYear, months, tab],
  );
  const fuel = useAbastecimentos(fuelMonths);
  const costMonths = tab === "abastecimentos" ? fuelMonths : months;
  const fuelCostQuery = useQuery({
    queryKey: ["financeiro-custos", aeronave?.aeronave_id ?? "", [...costMonths].sort().join(",")],
    queryFn: () =>
      api<CustosPortal>(
        `financeiro/custos?${new URLSearchParams({ aeronave_id: aeronave?.aeronave_id ?? "", meses: [...costMonths].sort().join(",") })}`,
      ),
    enabled:
      (tab === "abastecimentos" || tab === "graficos") &&
      Boolean(aeronave?.aeronave_id && months.length),
    retry: false,
    staleTime: 30_000,
  });
  const ordenados = [...months].sort();
  const aeronaveId = aeronave?.aeronave_id ?? "";
  const primeiroDia = `${ordenados[0]}-01`;
  const ultimoMes = ordenados[ordenados.length - 1]!;
  const ultimoDia = `${ultimoMes}-${String(new Date(Date.UTC(Number(ultimoMes.slice(0, 4)), Number(ultimoMes.slice(5, 7)), 0)).getUTCDate()).padStart(2, "0")}`;
  const diarioQuery = useQuery({
    queryKey: ["financeiro-diario", aeronaveId, primeiroDia, ultimoDia],
    queryFn: () =>
      api<{ voos: VooDiario[] }>(
        `diario-bordo?${new URLSearchParams({ aeronave_id: aeronaveId, de: primeiroDia, ate: ultimoDia })}`,
      ),
    enabled: tab === "graficos" && Boolean(aeronaveId),
    retry: false,
    staleTime: 30_000,
  });
  const distanciaPorMes = useMemo(() => {
    const mapa = new Map<string, number>();
    for (const voo of diarioQuery.data?.voos ?? []) {
      const mes = monthOf(voo.data_registro);
      mapa.set(mes, (mapa.get(mes) ?? 0) + n(voo.distancia_nm));
    }
    return mapa;
  }, [diarioQuery.data]);
  const dashboardAno = Number(ordenados[0]!.slice(0, 4));
  const dashboardMeses = ordenados
    .filter((m) => m.startsWith(`${dashboardAno}-`))
    .map((m) => Number(m.slice(5, 7)));
  const dashboard = useAeronaveDashboard(aeronaveId, dashboardAno, dashboardMeses);
  const categoriasAeronave = useMemo(
    () => [...(dashboard.data?.categorias ?? [])].sort((a, b) => b.valorCentavos - a.valorCentavos),
    [dashboard.data?.categorias],
  );
  const totalCategoriasAeronave = sum(categoriasAeronave, (c) => c.valorCentavos);
  // Período anterior de igual tamanho, sem sobreposição. Meses avulsos usam a mesma
  // distância do intervalo completo; o rótulo deixa explícita a comparação.
  const previousMonths = useMemo(() => {
    const ordered = [...months].sort();
    const start = ordered[0]!;
    const end = ordered[ordered.length - 1]!;
    const [sy, sm] = start.split("-").map(Number);
    const [ey, em] = end.split("-").map(Number);
    const width = (ey! - sy!) * 12 + em! - sm! + 1;
    return months.map((m) => previousMonth(m, width));
  }, [months]);
  const historyMonths = useMemo(
    () =>
      [
        ...new Set([...ultimosMeses(12, `${currentMonth}-01`), ...months, ...previousMonths]),
      ].sort(),
    [currentMonth, months, previousMonths],
  );
  const history = useBalanco(historyMonths, aeronave?.aeronave_id ?? "");
  const requests = useMemo(() => new Set(settlements.data?.ids ?? []), [settlements.data]);
  const money = (value: unknown) => (hidden ? "••••••" : centavos(n(value)));
  const allExpenses = useMemo(() => financial.data?.despesas ?? [], [financial.data?.despesas]);
  const balanceRows = balance.data?.lancamentos ?? [];
  const fuelRows = useMemo(() => fuel.data?.abastecimentos ?? [], [fuel.data?.abastecimentos]);
  const allHistory = useMemo(() => history.data?.lancamentos ?? [], [history.data?.lancamentos]);
  const normalizedQuery = fold(query.trim());

  const aeronaveMatricula = aeronave?.matricula_registro ?? "";
  const categoryOptions = useMemo(
    () =>
      [
        ...new Set(
          [...allExpenses, ...balanceRows]
            .map((d) => d.categoria_nome)
            .filter((v): v is string => Boolean(v)),
        ),
      ].sort(),
    [allExpenses, balanceRows],
  );
  const filterCount =
    Number(Boolean(category)) + Number(status !== "todos") + Number(sort !== "recente");
  function matchesText(text: string) {
    return !normalizedQuery || fold(text).includes(normalizedQuery);
  }
  function matchesStatus(s: string | null, sent: boolean, due?: string | null) {
    const paid = pago(s);
    const days = due ? diasAte(due) : null;
    return (
      status === "todos" ||
      (status === "pago" && paid) ||
      (status === "aberto" && !paid) ||
      (status === "enviado" && !paid && sent) ||
      (status === "atrasado" && !paid && days !== null && days < 0)
    );
  }
  const periodExpenses = allExpenses.filter(
    (d) => months.includes(monthOf(d.data_emissao)) && d.matricula_registro === aeronaveMatricula,
  );
  const expenses = periodExpenses.filter(
    (d) =>
      (!category || d.categoria_nome === category) &&
      matchesText(`${titleOf(d)} ${d.categoria_nome} ${d.matricula_registro}`) &&
      matchesStatus(d.status, requests.has(d.id), dueOf(d)),
  );
  const orderedExpenses = [...expenses].sort((a, b) => {
    if (sort === "maior" || sort === "menor")
      return (
        (n(a.valor_rateado_centavos) - n(b.valor_rateado_centavos)) * (sort === "maior" ? -1 : 1)
      );
    const primary =
      sort === "vencimento"
        ? String(a.data_vencimento || "9999").localeCompare(String(b.data_vencimento || "9999"))
        : String(b.data_emissao || "").localeCompare(String(a.data_emissao || ""));
    return primary || String(a.id).localeCompare(String(b.id));
  });
  const aircraftBalanceRows = balanceRows.filter((d) => d.matricula_registro === aeronaveMatricula);
  const aircraftCotistas = (balance.data?.cotistas ?? []).filter(
    (c) => c.matricula_registro === aeronaveMatricula,
  );
  const exclusiva = n(aeronave?.percentual_sociedade) >= 100;
  const conciliacao = exclusiva ? null : (balance.data?.conciliacao ?? null);
  const selectedBalance = aircraftBalanceRows.filter(
    (d) =>
      (!category || d.categoria_nome === category) &&
      matchesText(`${titleOf(d)} ${d.fornecedor} ${d.pago_por}`) &&
      matchesStatus(d.status, requests.has(d.id), dueOf(d)),
  );
  const selectedFuel = fuelRows
    .filter((a) => a.matricula_registro === aeronaveMatricula)
    .sort(
      (a, b) =>
        String(b.data || "").localeCompare(String(a.data || "")) ||
        String(a.id).localeCompare(String(b.id)),
    );
  const fuelFolders = useMemo(() => {
    const map = new Map<string, typeof selectedFuel>();
    for (const a of selectedFuel) {
      const key = monthOf(a.data) || "sem-data";
      map.set(key, [...(map.get(key) ?? []), a]);
    }
    const byYear = new Map<string, { key: string; rows: typeof selectedFuel }[]>();
    for (const key of [...map.keys()].sort().reverse()) {
      const year = key === "sem-data" ? "Sem data" : key.slice(0, 4);
      byYear.set(year, [...(byYear.get(year) ?? []), { key, rows: map.get(key)! }]);
    }
    return [...byYear.entries()];
  }, [selectedFuel]);
  const folderRows = openFolder
    ? selectedFuel.filter((a) => (monthOf(a.data) || "sem-data") === openFolder)
    : [];
  const folderLabel = (key: string) => (key === "sem-data" ? "Sem data" : mesLabel(key, true));
  const fuelTotal = sum(selectedFuel, (a) => a.valor_total_centavos);
  const liters = sum(selectedFuel, (a) => a.litros);
  const aircraftFuelTotal = sum(
    fuelRows.filter((a) => a.matricula_registro === aeronaveMatricula),
    (a) => a.valor_total_centavos,
  );
  const analysisRows = allHistory.filter(
    (d) => months.includes(d.mes) && d.matricula_registro === aeronaveMatricula,
  );
  const indicadoresPeriodo = calcularIndicadoresViagemCombustivel(
    analysisRows.map((linha) => ({
      id: linha.id,
      categoria: linha.categoria_nome ?? "",
      suaParteCentavos: n(linha.valor_rateado_centavos),
    })),
  );
  const activeQuery =
    tab === "balanco"
      ? balance
      : tab === "graficos"
        ? history
        : tab === "abastecimentos"
          ? fuel
          : financial;
  useEffect(() => {
    setVisible(12);
  }, [tab, months, fuelYear, query, category, status, sort, openFolder]);
  useEffect(() => {
    setOpenFolder(null);
  }, [tab, months, fuelYear]);
  useEffect(() => {
    void import("motion-components/motion-stagger");
    void import("motion-components/motion-reveal");
  }, []);
  // Evita filtros invisíveis ao alternar entre conjuntos com campos diferentes.
  useEffect(() => {
    setQuery("");
    setCategory("");
    setStatus("todos");
    setSort("recente");
  }, [tab]);

  async function refresh() {
    if (refreshing) return;
    setRefreshing(true);
    try {
      const result = await Promise.all([
        financial.refetch(),
        settlements.refetch(),
        balance.refetch(),
        fuel.refetch(),
        history.refetch(),
        queryClient
          .invalidateQueries({ queryKey: ["financeiro-custos"] }, { throwOnError: true })
          .then(() => ({ isError: false })),
      ]);
      if (result.some((r) => r.isError))
        toast.error("Alguns dados não foram atualizados. Tente novamente.");
      else toast.success("Dados atualizados");
    } catch (error) {
      toast.error(mensagemErro(error));
    } finally {
      setRefreshing(false);
    }
  }
  function resetFilters() {
    setQuery("");
    setCategory("");
    setStatus("todos");
    setSort("recente");
  }
  function exportCurrent() {
    const rowCount =
      tab === "abastecimentos"
        ? folderRows.length
        : tab === "balanco"
          ? selectedBalance.length
          : tab === "graficos"
            ? analysisRows.length
            : orderedExpenses.length;
    if (!rowCount) {
      toast.info(
        tab === "abastecimentos" && !openFolder
          ? "Abra uma pasta para exportar os abastecimentos."
          : "Nenhum resultado para exportar.",
      );
      return;
    }
    // Inclui no PDF todos os resultados filtrados, não apenas a página visível.
    setVisible(rowCount);
    window.requestAnimationFrame(() => {
      window.print();
      window.setTimeout(() => setVisible(12), 250);
    });
  }
  const subtitle =
    tab === "visao"
      ? "Uma visão clara da sua cota."
      : tab === "balanco"
        ? "Cada rateio, com transparência."
        : tab === "graficos"
          ? "Entenda para onde vão os seus custos."
          : "Da pista ao seu extrato.";
  return (
    <div className="sf sf-erp sf-moderno animate-rise" data-private={hidden || undefined}>
      <style>{STYLES}</style>
      <style>{ERP_STYLES}</style>
      <style>{MODERN_STYLES}</style>
      <PageHeader
        eyebrow="Financeiro"
        title={
          tab === "balanco"
            ? "Balanço"
            : tab === "visao"
              ? "Lançamentos"
              : tab === "abastecimentos"
                ? "Abastecimentos"
                : "Análise"
        }
        description={
          aeronave?.matricula_registro ? `${aeronave.matricula_registro} · ${subtitle}` : subtitle
        }
        action={
          <div className="sf-header-actions">
            <button
              type="button"
              className="sf-icon-button"
              aria-label={hidden ? "Mostrar valores" : "Ocultar valores"}
              aria-pressed={hidden}
              onClick={() => setHidden((v) => !v)}
            >
              {hidden ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
            <button
              type="button"
              className="sf-icon-button"
              aria-label="Atualizar dados"
              disabled={refreshing}
              onClick={() => void refresh()}
            >
              <RefreshCw size={17} className={refreshing ? "sf-spin" : ""} />
            </button>
            <button
              type="button"
              className="sf-button sf-export"
              aria-label="Exportar PDF"
              disabled={activeQuery.isLoading || Boolean(activeQuery.error)}
              onClick={exportCurrent}
            >
              <FileText size={16} />
              <span>Exportar PDF</span>
            </button>
          </div>
        }
      />
      {aeronave && (
        <section className="sf-aircraft-hero" aria-label="Aeronave selecionada">
          <div className="sf-aircraft-photo">
            <AircraftImage
              url={aeronave.url_imagem}
              alt={aeronave.matricula_registro ?? "Aeronave"}
              className="sf-aircraft-hero-image"
            />
            <div className="sf-aircraft-hero-shade" />
          </div>
          <div className="sf-aircraft-hero-content">
            <div className="sf-aircraft-identity">
              <span className="sf-aircraft-hero-eyebrow">Aeronave selecionada</span>
              <h2>{aeronave.matricula_registro ?? "Sua aeronave"}</h2>
              <p>{[aeronave.fabricante, aeronave.modelo].filter(Boolean).join(" ")}</p>
            </div>
            <dl className="sf-aircraft-facts">
              <div>
                <dt>Ano</dt>
                <dd>{aeronave.ano || "—"}</dd>
              </div>
              <div>
                <dt>Base</dt>
                <dd>{aeronave.base || "—"}</dd>
              </div>
              <div>
                <dt>Tipo</dt>
                <dd>{aeronave.tipo_aeronave || aeronave.modelo_aeronave || "—"}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>{aeronave.status || "—"}</dd>
              </div>
            </dl>
            <span className="sf-aircraft-share">
              {pct(n(aeronave.percentual_sociedade))} de participação
            </span>
          </div>
        </section>
      )}
      <div className="sf-tabs-wrap w-full px-2 sm:px-8">
        <Tabs
          value={tab}
          onChange={(value) => {
            void navigate({ search: (prev) => ({ ...prev, tab: value }), replace: true });
          }}
          items={TABS.map(({ value, label }) => ({ value, label }))}
        />
      </div>
      <div className="sf-page w-full px-4 py-4 sm:px-8 sm:py-6">
        <div className="sf-period-bar">
          <span className="eyebrow">{tab === "abastecimentos" ? "Ano" : "Período"}</span>
          {tab === "abastecimentos" ? (
            <label className="sf-year-filter">
              <span className="sf-sr-only">Filtrar abastecimentos por ano</span>
              <select
                className="sf-period"
                aria-label="Filtrar abastecimentos por ano"
                value={fuelYear}
                onChange={(event) => setFuelYear(event.target.value)}
              >
                {Array.from({ length: currentYear - 2000 + 1 }, (_, index) =>
                  String(currentYear - index),
                ).map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <PeriodFilter months={months} currentMonth={currentMonth} onChange={setMonths} />
          )}
        </div>

        <section
          key={tab}
          className="sf-content"
          aria-label={TABS.find((t) => t.value === tab)?.label}
          aria-busy={activeQuery.isLoading || refreshing}
        >
          {activeQuery.error ? (
            <ErrorState error={activeQuery.error} retry={() => void activeQuery.refetch()} />
          ) : activeQuery.isLoading ? (
            <LoadingState />
          ) : (
            <>
              {tab === "visao" && (
                <div className="sf-stat-grid sf-ledger-summary" aria-label="Resumo dos lançamentos">
                  <Metric
                    label="Total rateado"
                    value={money(sum(orderedExpenses, (item) => item.valor_rateado_centavos))}
                    hint={periodLabel(months)}
                  />
                  <Metric
                    label="Total pago"
                    value={money(sum(orderedExpenses, (item) => item.valor_pago_real_centavos))}
                    hint="Pagamentos registrados"
                  />
                  <Metric
                    label="Em aberto"
                    value={money(sum(orderedExpenses, restante))}
                    hint="Saldo dos lançamentos"
                  />
                  <Metric
                    label="Lançamentos"
                    value={String(orderedExpenses.length)}
                    hint="No período selecionado"
                  />
                </div>
              )}
              {tab === "balanco" && (
                <>
                  <section className="sf-balance-position" aria-label="Posição financeira da cota">
                    <SectionTitle
                      title={conciliacao ? "Sua posição no fechamento" : "Seu rateio no período"}
                      caption={
                        conciliacao
                          ? "Conciliação pessoal preliminar do Financeiro Share Brasil"
                          : "Valores da sua cota, conforme os lançamentos do período"
                      }
                    />
                    <motion-stagger
                      className="sf-stat-grid sf-balance-stats"
                      interval="0.08"
                      y="24"
                      from="first"
                    >
                      <motion-reveal y="0" duration="0.5">
                        <Metric
                          label={conciliacao ? "Despesas devidas" : "Sua parte nas despesas"}
                          value={money(
                            conciliacao?.devidoCentavos ??
                              sum(aircraftBalanceRows, (row) => row.valor_rateado_centavos),
                          )}
                          hint="Rateios da competência selecionada"
                        />
                      </motion-reveal>
                      <motion-reveal y="0" duration="0.5">
                        <Metric
                          label={conciliacao ? "Pagamentos pessoais" : "Parcela quitada"}
                          value={money(
                            conciliacao?.pagoPessoalCentavos ??
                              sum(aircraftBalanceRows, (row) => row.valor_pago_real_centavos),
                          )}
                          hint={
                            conciliacao
                              ? "Pagamentos próprios confirmados"
                              : "Valores quitados dos lançamentos"
                          }
                        />
                      </motion-reveal>
                      <motion-reveal y="0" duration="0.5">
                        <Metric
                          label={
                            conciliacao
                              ? conciliacao.saldoPessoalCentavos < 0
                                ? "Você deve"
                                : conciliacao.saldoPessoalCentavos > 0
                                  ? "A seu favor"
                                  : "Saldo quitado"
                              : "Em aberto nos rateios"
                          }
                          value={money(
                            Math.abs(
                              conciliacao?.saldoPessoalCentavos ??
                                sum(aircraftBalanceRows, restante),
                            ),
                          )}
                          hint={
                            conciliacao
                              ? "Pagamento pessoal menos despesas devidas"
                              : "Valores ainda não quitados"
                          }
                        />
                      </motion-reveal>
                      {conciliacao?.posicaoHoldingCentavos != null && (
                        <motion-reveal y="0" duration="0.5">
                          <Metric
                            label="Posição da holding"
                            value={money(conciliacao.posicaoHoldingCentavos)}
                            hint="Inclui aportes identificados"
                          />
                        </motion-reveal>
                      )}
                    </motion-stagger>
                    {exclusiva && (
                      <p className="sf-balance-notice">
                        Aeronave de uso exclusivo: sua cota é de 100%. Não há acertos nem valores
                        devidos a outros cotistas.
                      </p>
                    )}
                    {conciliacao?.avisos.length ? (
                      <p className="sf-balance-notice">
                        Há pendências de conciliação neste período. Consulte o fechamento com a
                        Share Brasil antes de realizar acertos.
                      </p>
                    ) : null}
                    {conciliacao && (
                      <section
                        className="sf-panel sf-settlements"
                        aria-label="Acertos com outros cotistas"
                      >
                        <SectionTitle
                          title="Acertos com outros cotistas"
                          caption="Compensações identificadas que envolvem sua cota; posição preliminar."
                        />
                        {conciliacao.compensacoes?.length ? (
                          <div className="sf-settlement-list">
                            {conciliacao.compensacoes.map((item) => {
                              const souDevedor = item.deId === conciliacao?.cotistaId;
                              return (
                                <div className="sf-settlement" key={`${item.deId}:${item.paraId}`}>
                                  <span>{souDevedor ? "Você paga" : "Você recebe"}</span>
                                  <strong>{souDevedor ? item.paraNome : item.deNome}</strong>
                                  <b>{money(item.valorCentavos)}</b>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <p className="sf-muted">
                            Nenhum acerto bilateral identificado para sua cota neste período.
                          </p>
                        )}
                      </section>
                    )}
                  </section>
                  {!exclusiva && (
                    <section className="sf-panel">
                      <SectionTitle
                        title="Entre cotistas"
                        caption="Participação e pagamentos do período"
                      />
                      <div className="sf-owners">
                        {aircraftCotistas.length ? (
                          aircraftCotistas.map((c) => {
                            const percent =
                              n(c.total_centavos) > 0
                                ? Math.min(
                                    100,
                                    Math.max(0, (n(c.pago_centavos) / n(c.total_centavos)) * 100),
                                  )
                                : 0;
                            return (
                              <div className="sf-owner" key={c.cotista_id}>
                                <div className="sf-owner-heading">
                                  <div className="sf-avatar">
                                    {c.nome.trim().slice(0, 1).toUpperCase()}
                                  </div>
                                  <div>
                                    <strong>
                                      {c.nome}{" "}
                                      {Boolean(c.eu) && <span className="sf-you">Você</span>}
                                    </strong>
                                    <span>
                                      {c.percentual_sociedade == null
                                        ? "Participação não informada"
                                        : `${pct(n(c.percentual_sociedade))} de participação`}{" "}
                                      · {c.lancamentos} lançamentos
                                    </span>
                                  </div>
                                </div>
                                {Boolean(c.eu) && (
                                  <>
                                    <div className="sf-owner-values">
                                      <div>
                                        <span>Rateado</span>
                                        <strong>{money(c.total_centavos)}</strong>
                                      </div>
                                      <div>
                                        <span>Pago</span>
                                        <strong className="sf-positive">
                                          {money(c.pago_centavos)}
                                        </strong>
                                      </div>
                                    </div>
                                    <div className="sf-progress">
                                      <i style={{ width: `${percent}%` }} />
                                    </div>
                                    <div className="sf-owner-foot">
                                      <span>{pct(percent)} quitado</span>
                                      <span>
                                        Em aberto{" "}
                                        {money(
                                          Math.max(0, n(c.total_centavos) - n(c.pago_centavos)),
                                        )}
                                      </span>
                                    </div>
                                  </>
                                )}
                              </div>
                            );
                          })
                        ) : (
                          <EmptyState
                            title="Nenhum cotista neste período"
                            text="Selecione outros meses para consultar o balanço."
                          />
                        )}
                      </div>
                    </section>
                  )}
                </>
              )}

              {tab === "graficos" && (
                <>
                  <CustosBalanco
                    aeronaveId={aeronave?.aeronave_id ?? ""}
                    meses={months}
                    money={money}
                  />
                  {fuelCostQuery.data && (
                    <UtilizacaoMensal
                      rows={fuelCostQuery.data.mensal}
                      distancias={distanciaPorMes}
                      money={money}
                    />
                  )}
                  <section
                    className="sf-analysis-indicators"
                    aria-label="Indicadores financeiros de análise"
                  >
                    <SectionTitle
                      title="Despesas por categoria"
                      caption="Custos atribuídos à sua cota, sem repetir indicadores gerais."
                    />
                    <div className="sf-category-averages">
                      {(
                        [
                          ["Relatórios de viagem", indicadoresPeriodo.viagens],
                          ["Combustível", indicadoresPeriodo.combustivel],
                        ] as const
                      ).map(([label, item]) => (
                        <div className="sf-panel sf-category-average" key={label}>
                          <strong>{label}</strong>
                          <span>
                            Total no período <b>{money(item.totalCentavos)}</b>
                          </span>
                          <span>
                            Média por lançamento{" "}
                            <b>
                              {item.ticketMedioCentavos === null
                                ? "—"
                                : money(item.ticketMedioCentavos)}
                            </b>
                          </span>
                          <small>{item.quantidade} lançamento(s)</small>
                        </div>
                      ))}
                    </div>
                  </section>
                  <section
                    className="sf-panel sf-aircraft-categories"
                    aria-label="Gastos por categoria da aeronave"
                  >
                    <SectionTitle
                      title="Gastos por categoria da aeronave"
                      caption={`Custo total da aeronave em ${dashboardAno}${dashboardMeses.length ? ", nos meses selecionados" : ""}`}
                    />
                    {dashboard.error ? (
                      <p className="sf-muted">Não foi possível carregar as categorias.</p>
                    ) : dashboard.isLoading ? (
                      <p className="sf-muted">Carregando categorias…</p>
                    ) : categoriasAeronave.length ? (
                      <ul className="sf-aircraft-category-list">
                        {categoriasAeronave.map((item) => (
                          <li key={item.categoria}>
                            <div>
                              <span>{item.categoria}</span>
                              <strong>{money(item.valorCentavos)}</strong>
                            </div>
                            <div className="sf-progress">
                              <i
                                style={{
                                  width: `${percentualCusto(item.valorCentavos, totalCategoriasAeronave)}%`,
                                }}
                              />
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <EmptyState
                        title="Sem gastos por categoria"
                        text="Nenhuma despesa da aeronave neste período."
                      />
                    )}
                  </section>
                </>
              )}

              {tab === "abastecimentos" && (
                <div className="sf-stat-grid">
                  <Metric
                    label="Total abastecido"
                    value={`${qty(liters)} L`}
                    hint={`${selectedFuel.length} abastecimentos encontrados`}
                  />
                  <Metric
                    label="Valor total"
                    value={money(fuelTotal)}
                    hint="Valor integral dos abastecimentos"
                  />
                  <Metric
                    label="Preço médio por litro"
                    value={money(liters > 0 ? fuelTotal / liters : 0)}
                    hint="Média ponderada por volume"
                  />
                  <Metric
                    label="Combustível por hora de voo"
                    value={
                      fuelCostQuery.data?.resumo.aeronave.minutos_voo
                        ? money(
                            (aircraftFuelTotal * 60) /
                              fuelCostQuery.data.resumo.aeronave.minutos_voo,
                          )
                        : "—"
                    }
                    hint={
                      fuelCostQuery.data?.resumo.aeronave.minutos_voo
                        ? "Total da aeronave no período ÷ horas de voo registradas"
                        : "Sem horas de voo disponíveis no período"
                    }
                  />
                </div>
              )}

              {tab !== "graficos" && (
                <section className="sf-panel sf-ledger">
                  <SectionTitle
                    title={
                      tab === "abastecimentos"
                        ? openFolder
                          ? `Abastecimentos · ${folderLabel(openFolder)}`
                          : "Abastecimentos"
                        : tab === "balanco"
                          ? "Lançamentos do balanço"
                          : "Seus lançamentos"
                    }
                    caption={
                      openFolder
                        ? `Lançamentos da pasta · ${fuelYear}`
                        : tab === "abastecimentos"
                          ? fuelYear
                          : periodLabel(months)
                    }
                    aside={
                      <span className="sf-counter">
                        {tab === "abastecimentos"
                          ? openFolder
                            ? folderRows.length
                            : selectedFuel.length
                          : tab === "balanco"
                            ? selectedBalance.length
                            : expenses.length}
                      </span>
                    }
                  />
                  {tab !== "abastecimentos" && (
                    <>
                      <div className="sf-toolbar">
                        <label className="sf-search">
                          <Search size={17} />
                          <input
                            aria-label="Buscar lançamentos"
                            placeholder="Buscar nos lançamentos"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                          />
                          {query && (
                            <button
                              type="button"
                              aria-label="Limpar busca"
                              onClick={() => setQuery("")}
                            >
                              <X size={15} />
                            </button>
                          )}
                        </label>
                        <button
                          type="button"
                          className={`sf-button ${filterCount ? "sf-filter-active" : ""}`}
                          onClick={() => setFiltersOpen(true)}
                        >
                          <SlidersHorizontal size={16} />
                          Filtros
                          {filterCount > 0 && (
                            <span className="sf-filter-count">{filterCount}</span>
                          )}
                        </button>
                      </div>
                      {(query || filterCount > 0) && (
                        <div className="sf-active-filters">
                          <span>
                            Resultados filtrados
                            {category ? ` · ${category}` : ""}
                            {status !== "todos"
                              ? ` · ${STATUS_OPTIONS.find((s) => s.value === status)?.label}`
                              : ""}
                          </span>
                          <button type="button" className="sf-text-button" onClick={resetFilters}>
                            Limpar
                          </button>
                        </div>
                      )}
                    </>
                  )}
                  <div className="sf-orders-table-wrap mx-auto w-full max-w-5xl p-6">
                    {tab === "abastecimentos" && !openFolder ? (
                      fuelFolders.length ? (
                        <div className="flex flex-col gap-8">
                          {fuelFolders.map(([year, folders]) => (
                            <div key={year}>
                              <h3 className="mb-4 text-lg font-semibold">{year}</h3>
                              <div className="grid grid-cols-1 justify-items-center gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                {folders.map(({ key, rows }, i) => (
                                  <GlassFolder
                                    key={key}
                                    label={folderLabel(key)}
                                    badge={rows.length}
                                    meta={`${rows.length} ${rows.length === 1 ? "abastecimento" : "abastecimentos"} · ${qty(sum(rows, (a) => a.litros))} L · ${money(sum(rows, (a) => a.valor_total_centavos))}`}
                                    art={FOLDER_ARTS[i % 4]!}
                                    tone="dark"
                                    className="max-w-[230px]"
                                    appearDelay={Math.min(i, 8) * 60}
                                    onClick={() => setOpenFolder(key)}
                                  />
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <EmptyState
                          title="Nenhum abastecimento encontrado"
                          text={`Não há abastecimentos registrados em ${fuelYear}.`}
                        />
                      )
                    ) : tab === "abastecimentos" ? (
                      folderRows.length ? (
                        <>
                          <button
                            type="button"
                            className="sf-text-button mb-4 inline-flex items-center gap-1.5"
                            onClick={() => setOpenFolder(null)}
                          >
                            <ArrowLeft size={15} />
                            Voltar às pastas
                          </button>
                          <FuelTable
                            rows={folderRows.slice(0, visible)}
                            money={money}
                            onDocument={(a, type) =>
                              setDocumentPath(
                                `abastecimentos/${encodeURIComponent(a.id)}/arquivo/${encodeURIComponent(type)}`,
                              )
                            }
                            onReceipt={(a) =>
                              setTarget({
                                tipo: "abastecimento",
                                id: a.id,
                                titulo:
                                  `Abastecimento ${a.fornecedor || a.local || ""} ${data(a.data)}`.trim(),
                                valor: money(a.valor_total_centavos),
                              })
                            }
                          />
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="sf-text-button mb-4 inline-flex items-center gap-1.5"
                            onClick={() => setOpenFolder(null)}
                          >
                            <ArrowLeft size={15} />
                            Voltar às pastas
                          </button>
                          <EmptyState
                            title="Nenhum abastecimento nesta pasta"
                            text="Não há abastecimentos registrados nesta pasta."
                          />
                        </>
                      )
                    ) : (
                      <ExpenseTable
                        rows={(tab === "balanco" ? selectedBalance : orderedExpenses).slice(
                          0,
                          visible,
                        )}
                        money={money}
                        onSelect={setSelected}
                        requests={requests}
                      />
                    )}
                  </div>
                  {(tab === "abastecimentos"
                    ? folderRows.length
                    : tab === "balanco"
                      ? selectedBalance.length
                      : expenses.length) > visible && (
                    <button
                      type="button"
                      className="sf-panel-link"
                      onClick={() => setVisible((v) => v + 12)}
                    >
                      Carregar mais <ChevronDown size={16} />
                    </button>
                  )}
                  <footer className="sf-ledger-footer">
                    <CheckCircle2 size={13} />
                    {tab === "abastecimentos"
                      ? "Valores integrais de abastecimento; consulte seu rateio no balanço."
                      : "Valores correspondem à sua cota."}
                  </footer>
                </section>
              )}
            </>
          )}
        </section>
      </div>

      <Sheet
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Ajustar resultados"
        description="Os filtros alteram a lista e o PDF exportado."
      >
        <div className="sf-filter-form">
          <label>
            Status
            <select value={status} onChange={(e) => setStatus(e.target.value as Status)}>
              {STATUS_OPTIONS.filter(
                (s) =>
                  (tab !== "abastecimentos" || s.value !== "atrasado") &&
                  (tab !== "balanco" || (s.value !== "atrasado" && s.value !== "enviado")),
              ).map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          {tab !== "abastecimentos" && (
            <label>
              Categoria
              <select value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="">Todas as categorias</option>
                {categoryOptions.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            </label>
          )}
          {tab === "visao" && (
            <label>
              Ordenar por
              <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                <option value="recente">Mais recentes</option>
                <option value="vencimento">Próximo vencimento</option>
                <option value="maior">Maior valor</option>
                <option value="menor">Menor valor</option>
              </select>
            </label>
          )}
        </div>
        <div className="sf-sheet-actions">
          <button type="button" className="sf-button" onClick={resetFilters}>
            Limpar filtros
          </button>
          <button
            type="button"
            className="sf-button sf-primary"
            onClick={() => setFiltersOpen(false)}
          >
            Ver resultados
            <ChevronRight size={16} />
          </button>
        </div>
      </Sheet>
      <Sheet
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Detalhes do lançamento"
        description={selected ? titleOf(selected) : undefined}
      >
        {selected && (
          <>
            <div className="sf-detail-total">
              <span>Sua parcela</span>
              <strong>{money(selected.valor_rateado_centavos)}</strong>
              <Badge
                status={selected.status}
                due={dueOf(selected)}
                sent={tab === "visao" && !pago(selected.status) && requests.has(selected.id)}
              />
            </div>
            <dl className="sf-details">
              <Detail label="Categoria" value={selected.categoria_nome || "—"} />
              <Detail label="Emissão" value={data(selected.data_emissao)} />
              <Detail label="Vencimento" value={data(dueOf(selected))} />
              <Detail label="Pago" value={money(selected.valor_pago_real_centavos)} />
              <Detail label="Saldo deste lançamento" value={money(restante(selected))} />
              {tab !== "balanco" && "matricula_registro" in selected && (
                <Detail label="Aeronave" value={String(selected.matricula_registro || "—")} />
              )}
              {"fornecedor" in selected && (
                <Detail label="Fornecedor" value={String(selected.fornecedor || "—")} />
              )}
              {tab !== "balanco" && "pago_por" in selected && (
                <Detail
                  label="Pago por"
                  value={String(
                    selected.pago_por || (selected.pago_diretamente ? "Pagamento direto" : "—"),
                  )}
                />
              )}
              {"valor_total_centavos" in selected && (
                <Detail label="Valor integral" value={money(selected.valor_total_centavos)} />
              )}
              {"percentual_uso" in selected && (
                <Detail
                  label="Percentual de uso"
                  value={selected.percentual_uso == null ? "—" : pct(n(selected.percentual_uso))}
                />
              )}
            </dl>
            {tab === "visao" &&
              !pago(selected.status) &&
              !requests.has(selected.id) &&
              !settlements.isLoading &&
              !settlements.error && (
                <div className="sf-detail-action">
                  <UploadReceipt
                    id={selected.id}
                    title={titleOf(selected)}
                    onUploaded={() => {
                      void financial.refetch();
                      void settlements.refetch();
                      void balance.refetch();
                    }}
                  />
                  <p>Anexe o comprovante. A quitação depende da conferência da Share Brasil.</p>
                </div>
              )}
          </>
        )}
      </Sheet>
      <DocumentoDialog path={documentPath} onClose={() => setDocumentPath(null)} />
      <ComprovanteDialog alvo={target} onClose={() => setTarget(null)} />
    </div>
  );
}

function UtilizacaoMensal({
  rows,
  distancias,
  money,
}: {
  rows: CustosPortal["mensal"];
  distancias: Map<string, number>;
  money: (value: unknown) => string;
}) {
  if (!rows.length)
    return <EmptyState title="Sem utilização no período" text="Selecione outros meses." />;
  return (
    <section className="sf-panel" aria-label="Utilização e médias operacionais por mês">
      <SectionTitle
        title="Utilização e médias operacionais por mês"
        caption="Horas e custo atribuídos à sua cota; distância total da aeronave"
      />
      <div
        className="sf-erp-table-scroll"
        role="region"
        aria-label="Tabela de utilização mensal"
        tabIndex={0}
      >
        <table className="sf-erp-table sf-erp-utilizacao-table">
          <thead>
            <tr>
              <th scope="col">Mês</th>
              <th scope="col" className="sf-num">
                Etapas
              </th>
              <th scope="col" className="sf-num">
                H. voo
              </th>
              <th scope="col" className="sf-num">
                H. totais atribuídas
              </th>
              <th scope="col" className="sf-num">
                Distância
              </th>
              <th scope="col" className="sf-num">
                Custo/h
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((linha) => {
              const distancia = distancias.get(linha.mes);
              return (
                <tr key={linha.mes}>
                  <td>{mesLabel(linha.mes, true)}</td>
                  <td className="sf-num">{linha.cotista.etapas_atribuidas ?? "—"}</td>
                  <td className="sf-num">{duracaoCusto(linha.cotista.minutos_voo)}</td>
                  <td className="sf-num">
                    {duracaoCusto(linha.cotista.minutos_operacionais ?? 0)}
                  </td>
                  <td className="sf-num">
                    {distancia === undefined ? "—" : `${qty(distancia)} NM`}
                  </td>
                  <td className="sf-num">
                    {linha.cotista.custo_hora_centavos === null
                      ? "—"
                      : money(linha.cotista.custo_hora_centavos)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const STATUS_OPTIONS: { value: Status; label: string }[] = [
  { value: "todos", label: "Todos os status" },
  { value: "aberto", label: "Em aberto" },
  { value: "atrasado", label: "Vencidos" },
  { value: "pago", label: "Pagos" },
  { value: "enviado", label: "Aguardando conferência" },
];
function Metric({
  label,
  value,
  hint,
  positive,
}: {
  label: string;
  value: string;
  hint: string;
  positive?: boolean;
}) {
  return (
    <section className="sf-panel sf-stat">
      <span>{label}</span>
      <strong className={positive ? "sf-positive" : ""}>{value}</strong>
      <small>{hint}</small>
    </section>
  );
}
function SectionTitle({
  title,
  caption,
  aside,
}: {
  title: string;
  caption?: string;
  aside?: ReactNode;
}) {
  return (
    <div className="sf-section-heading">
      <div>
        <h2>{title}</h2>
        {caption && <p>{caption}</p>}
      </div>
      {aside}
    </div>
  );
}
function Detail({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
function Badge({
  status = "PENDENTE",
  due,
  sent,
}: {
  status?: unknown;
  due?: string | undefined;
  sent?: boolean;
}) {
  const isPaid = pago(status);
  const daysUntilDue = due ? diasAte(due) : null;
  const isOverdue = !isPaid && !sent && daysUntilDue !== null && daysUntilDue < 0;
  return (
    <span
      className={`sf-badge ${isPaid ? "is-paid" : isOverdue ? "is-overdue" : sent ? "is-sent" : "is-pending"}`}
    >
      {isPaid ? <Check size={11} /> : <span className="sf-dot" />}
      {isPaid ? "Pago" : isOverdue ? "Vencido" : sent ? "Em análise" : "Em aberto"}
    </span>
  );
}
function EmptyState({
  title,
  text = "Altere o período ou os filtros para consultar outros resultados.",
  clear,
}: {
  title: string;
  text?: string;
  clear?: (() => void) | undefined;
}) {
  return (
    <div className="sf-empty">
      <span className="sf-icon-tile">
        <Search size={23} />
      </span>
      <h3>{title}</h3>
      <p>{text}</p>
      {clear && (
        <button type="button" className="sf-button" onClick={clear}>
          Limpar filtros
        </button>
      )}
    </div>
  );
}
function LoadingState() {
  return (
    <div className="sf-loading" role="status" aria-label="Carregando dados financeiros">
      <div className="sf-skeleton sf-skeleton-hero" />
      <div className="sf-skeleton sf-skeleton-list" />
      <span className="sf-sr-only">Carregando dados financeiros…</span>
    </div>
  );
}
function ErrorState({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="sf-panel sf-error" role="alert">
      <RefreshCw size={25} />
      <h2>Não foi possível carregar os dados</h2>
      <p>{mensagemErro(error)}</p>
      <button type="button" className="sf-button sf-primary" onClick={retry}>
        Tentar novamente
      </button>
    </div>
  );
}

function Sheet({
  open,
  onClose,
  title,
  description,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string | undefined;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (!open) {
      if (node.open) node.close();
      return;
    }
    if (!node.open) node.showModal();
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = oldOverflow;
      if (node.open) node.close();
    };
  }, [open]);
  return (
    <dialog
      ref={ref}
      className="sf-sheet"
      aria-labelledby={`${id}-title`}
      aria-describedby={description ? `${id}-description` : undefined}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          const rect = e.currentTarget.getBoundingClientRect();
          if (
            e.clientX < rect.left ||
            e.clientX > rect.right ||
            e.clientY < rect.top ||
            e.clientY > rect.bottom
          )
            onClose();
        }
      }}
    >
      <div className="sf sf-sheet-inner">
        <div className="sf-sheet-handle" />
        <header className="sf-sheet-header">
          <div>
            <h2 id={`${id}-title`}>{title}</h2>
            {description && <p id={`${id}-description`}>{description}</p>}
          </div>
          <button
            type="button"
            className="sf-icon-button"
            aria-label="Fechar painel"
            onClick={onClose}
          >
            <X size={19} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

function PeriodFilter({
  months,
  currentMonth,
  onChange,
}: {
  months: string[];
  currentMonth: string;
  onChange: (value: string[]) => void;
}) {
  const options = [...new Set([...ultimosMeses(18, `${currentMonth}-01`), ...months])];
  const first = [...months].sort()[0]!;
  return (
    <PeriodPicker
      value={months}
      options={options}
      atalhos={[1, 3, 6, 12].map((count) => ({
        label: count === 1 ? "Este mês" : `${count} meses`,
        meses: ultimosMeses(count, `${currentMonth}-01`),
      }))}
      rotulo={periodLabel(months)}
      minimo={1}
      mesAnterior={previousMonth(first)}
      onChange={onChange}
    />
  );
}

function ExpenseList({
  rows,
  money,
  onSelect,
  requests,
  balance,
}: {
  rows: (Despesa | LancamentoBalanco)[];
  money: (value: unknown) => string;
  onSelect: (row: Despesa | LancamentoBalanco) => void;
  requests: Set<string>;
  balance?: boolean;
}) {
  if (!rows.length) return <EmptyState title="Nenhum lançamento encontrado" />;
  return (
    <div className="sf-expenses">
      <div className="sf-table-heading">
        <span>Descrição / emissão</span>
        <span>{balance ? "Fornecedor" : "Aeronave"}</span>
        <span>Seu rateio</span>
        <span>Status</span>
        <span />
      </div>
      {rows.map((d) => (
        <button
          type="button"
          key={d.id}
          className="sf-expense-row"
          onClick={() => onSelect(d)}
          aria-label={`Ver detalhes de ${titleOf(d)}`}
        >
          <span className="sf-expense-name">
            <span className={`sf-expense-icon ${pago(d.status) ? "is-paid" : ""}`}>
              {pago(d.status) ? <ArrowDownLeft size={18} /> : <ArrowUpRight size={18} />}
            </span>
            <span>
              <strong>{titleOf(d)}</strong>
              <small>
                {data(d.data_emissao)} · {d.categoria_nome || "Outros"}
              </small>
            </span>
          </span>
          <span className="sf-expense-aircraft">
            {balance && "fornecedor" in d ? (
              <>{d.fornecedor || "—"}</>
            ) : "matricula_registro" in d ? (
              String(d.matricula_registro || "—")
            ) : (
              "—"
            )}
          </span>
          <span className="sf-expense-value">
            <strong>{money(d.valor_rateado_centavos)}</strong>
            <small>{restante(d) > 0 ? `Aberto ${money(restante(d))}` : "Quitado"}</small>
          </span>
          <span className="sf-expense-status">
            <Badge status={d.status} due={dueOf(d)} sent={!pago(d.status) && requests.has(d.id)} />
          </span>
          <ChevronRight size={15} className="sf-row-chevron" />
        </button>
      ))}
    </div>
  );
}

function ExpenseTable({
  rows,
  money,
  onSelect,
  requests,
}: {
  rows: (Despesa | LancamentoBalanco)[];
  money: (value: unknown) => string;
  onSelect: (row: Despesa | LancamentoBalanco) => void;
  requests: Set<string>;
}) {
  if (!rows.length) return <EmptyState title="Nenhum lançamento encontrado" />;
  return (
    <div
      className="sf-erp-table-scroll sf-erp-expense-scroll"
      role="region"
      aria-label="Tabela de lançamentos da cota"
      tabIndex={0}
    >
      <table className="sf-erp-table sf-erp-expense-table">
        <caption className="sf-sr-only">Lançamentos da sua cota no período</caption>
        <colgroup>
          <col style={{ width: "8.5%" }} />
          <col style={{ width: "26%" }} />
          <col style={{ width: "15%" }} />
          <col style={{ width: "12%" }} />
          <col style={{ width: "11%" }} />
          <col style={{ width: "11%" }} />
          <col style={{ width: "10.5%" }} />
          <col style={{ width: "6%" }} />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">Emissão</th>
            <th scope="col">Descrição</th>
            <th scope="col">Categoria</th>
            <th scope="col" className="sf-num">
              Rateio
            </th>
            <th scope="col" className="sf-num">
              Pago
            </th>
            <th scope="col" className="sf-num">
              Em aberto
            </th>
            <th scope="col">Situação</th>
            <th scope="col" className="sf-center">
              Ação
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((d) => (
            <tr key={d.id}>
              <td className="sf-erp-date sf-nowrap">{data(d.data_emissao)}</td>
              <td className="sf-erp-desc">
                <button
                  type="button"
                  title={titleOf(d)}
                  className="sf-erp-link"
                  onClick={() => onSelect(d)}
                  aria-label={`Ver detalhes de ${titleOf(d)}`}
                >
                  {titleOf(d)}
                </button>
              </td>
              <td
                className="sf-erp-category"
                title={d.categoria_nome || "Sem categoria cadastrada"}
              >
                <span>{d.categoria_nome || "—"}</span>
              </td>
              <td className="sf-num">{money(d.valor_rateado_centavos)}</td>
              <td className="sf-num sf-erp-paid">{money(d.valor_pago_real_centavos)}</td>
              <td className="sf-num">{restante(d) > 0 ? money(restante(d)) : "—"}</td>
              <td>
                <Badge
                  status={d.status}
                  due={dueOf(d)}
                  sent={!pago(d.status) && requests.has(d.id)}
                />
              </td>
              <td className="sf-center">
                <button
                  className="sf-erp-action"
                  type="button"
                  aria-label={`Abrir detalhes de ${titleOf(d)}`}
                  onClick={() => onSelect(d)}
                >
                  <Eye size={15} aria-hidden="true" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function UploadReceipt({
  id,
  title,
  onUploaded,
}: {
  id: string;
  title: string;
  onUploaded: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const lock = useRef(false);
  const { upload, enviando } = useUploadComprovante();
  async function send(file: File) {
    if (lock.current) return;
    lock.current = true;
    try {
      await upload({ arquivo: file, tipo: "rateio", id });
      onUploaded();
      toast.success("Comprovante enviado", {
        description: `${title} aguarda conferência da Share Brasil.`,
      });
    } catch (error) {
      toast.error(
        error instanceof Error && !("code" in error) ? error.message : mensagemErro(error),
      );
    } finally {
      lock.current = false;
    }
  }
  return (
    <>
      <input
        ref={input}
        type="file"
        accept={COMPROVANTE_ACCEPT}
        className="sf-sr-only"
        tabIndex={-1}
        aria-label={`Selecionar comprovante de ${title}`}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void send(file);
        }}
      />
      <button
        type="button"
        className="sf-button sf-receipt"
        disabled={enviando}
        onClick={() => input.current?.click()}
      >
        {enviando ? <Loader2 size={15} className="sf-spin" /> : <Upload size={15} />}
        <span>{enviando ? "Enviando…" : "Enviar comprovante"}</span>
      </button>
    </>
  );
}

function FuelTable({
  rows,
  money,
  onDocument,
  onReceipt,
}: {
  rows: Abastecimento[];
  money: (value: unknown) => string;
  onDocument: (item: Abastecimento, type: string) => void;
  onReceipt: (item: Abastecimento) => void;
}) {
  return (
    <div
      className="sf-erp-table-scroll"
      role="region"
      aria-label="Tabela de abastecimentos por data"
      tabIndex={0}
    >
      <table className="sf-erp-table sf-erp-fuel-table">
        <caption className="sf-sr-only">
          Abastecimentos ordenados por data, do mais recente ao mais antigo
        </caption>
        <colgroup>
          <col style={{ width: "8%" }} />
          <col style={{ width: "17%" }} />
          <col style={{ width: "15%" }} />
          <col style={{ width: "10%" }} />
          <col style={{ width: "8%" }} />
          <col style={{ width: "12%" }} />
          <col style={{ width: "10%" }} />
          <col style={{ width: "20%" }} />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">Data</th>
            <th scope="col">Fornecedor / local</th>
            <th scope="col">Voo relacionado</th>
            <th scope="col">Combustível</th>
            <th scope="col" className="sf-num">
              Volume
            </th>
            <th scope="col" className="sf-num">
              Valor integral
            </th>
            <th scope="col">Situação</th>
            <th scope="col">Documentos / ação</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((a) => {
            const documents = [
              { type: "comanda", present: a.tem_comanda, label: "Comanda" },
              { type: "nota", present: a.tem_nota, label: "Nota fiscal" },
              { type: "boleto", present: a.tem_boleto, label: "Boleto" },
            ].filter((item) => item.present);
            const trecho = [a.voo_origem, a.voo_destino].filter(Boolean).join(" → ");
            return (
              <tr key={a.id}>
                <td className="sf-erp-date sf-nowrap">{data(a.data)}</td>
                <td className="sf-erp-source">
                  <strong>{a.fornecedor || "Fornecedor não informado"}</strong>
                  {a.local && a.local !== a.fornecedor && <small>{a.local}</small>}
                </td>
                <td className="sf-erp-source">
                  <strong>{trecho || "—"}</strong>
                  {(a.voo_data || a.voo_numero) && (
                    <small>
                      {a.voo_data ? data(a.voo_data) : ""}
                      {a.voo_data && a.voo_numero ? " · " : ""}
                      {a.voo_numero || ""}
                    </small>
                  )}
                </td>
                <td>{a.tipo_combustivel || "—"}</td>
                <td className="sf-num">{qty(n(a.litros))} L</td>
                <td className="sf-num">{money(a.valor_total_centavos)}</td>
                <td>
                  <Badge status={a.status} sent={!pago(a.status) && Boolean(a.baixa_solicitada)} />
                </td>
                <td>
                  <div className="sf-erp-fuel-actions">
                    {documents.map((item) => (
                      <button
                        key={item.type}
                        type="button"
                        className="sf-erp-fuel-action"
                        title={`Abrir ${item.label.toLowerCase()}`}
                        aria-label={`Abrir ${item.label.toLowerCase()} do abastecimento de ${data(a.data)}`}
                        onClick={() => onDocument(a, item.type)}
                      >
                        <FileText size={13} aria-hidden="true" />
                        {item.label}
                      </button>
                    ))}
                    {!documents.length && <span className="sf-muted">—</span>}
                    {!pago(a.status) && !a.baixa_solicitada && (
                      <button
                        type="button"
                        className="sf-erp-fuel-action"
                        aria-label={`Enviar comprovante do abastecimento de ${data(a.data)}`}
                        onClick={() => onReceipt(a)}
                      >
                        <Upload size={13} aria-hidden="true" />
                        Comprovante
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const STYLES = String.raw`
/* CSS deliberadamente isolado: não altera a navegação nem o tema do portal. */
.sf {
  --sf-ink: #edf1f5;
  --sf-muted: #99a8b5;
  --sf-line: #ffffff14;
  --sf-green: #89c9ad;
  --sf-bg: transparent;
  color: var(--sf-ink);
  font-family:
    -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", sans-serif;
  font-size: 14px;
  line-height: 1.45;
  letter-spacing: -0.015em;
  -webkit-font-smoothing: antialiased;
  color-scheme: dark;
  container-type: inline-size;
  min-width: 0;
  background: var(--sf-bg);
  isolation: isolate;
}
.sf * {
  box-sizing: border-box;
}
.sf button,
.sf input,
.sf select {
  font: inherit;
  color: inherit;
}
.sf button {
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;
}
.sf button:disabled {
  opacity: 0.5;
  cursor: wait;
}
.sf button:focus-visible,
.sf input:focus-visible,
.sf select:focus-visible,
.sf summary:focus-visible {
  outline: 3px solid #4d917c;
  outline-offset: 3px;
}
.sf h1,
.sf h2,
.sf h3,
.sf p {
  margin: 0;
}
.sf button {
  transition:
    background 0.18s,
    color 0.18s,
    transform 0.18s,
    box-shadow 0.18s;
}
.sf button:active:not(:disabled) {
  transform: scale(0.98);
}
.sf-page {
  max-width: 1440px;
  padding: 42px clamp(20px, 4.2%, 64px) 28px;
  margin: auto;
}
.sf-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 32px;
}
.sf-eyebrow {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 10px;
  letter-spacing: 0.13em;
  font-weight: 650;
  color: var(--sf-muted);
}
.sf-eyebrow span {
  color: #bac0c7;
  margin: 0 3px;
}
.sf-header h1 {
  font-size: 40px;
  letter-spacing: -0.055em;
  font-weight: 650;
  line-height: 1.15;
  margin: 13px 0 8px;
}
.sf-header h1 > span {
  color: var(--sf-green);
}
.sf-header p {
  font-size: 13px;
  color: var(--sf-muted);
}
.sf-header > div:first-child {
  min-width: 0;
  flex: 1;
}
.sf-eyebrow {
  flex-wrap: wrap;
}
.sf-header-actions {
  flex-shrink: 0;
  display: flex;
  gap: 8px;
  align-items: center;
}
.sf-icon-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  border: 1px solid var(--sf-line);
  border-radius: 14px;
  background: #fff;
}
.sf-icon-button:hover {
  background: #edf0f2;
}
.sf-button {
  border: 1px solid #e1e5e9;
  background: #fff;
  border-radius: 11px;
  min-height: 44px;
  padding: 10px 14px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: 12px !important;
  font-weight: 550;
  line-height: 1.3;
  white-space: nowrap;
}
.sf-button:hover {
  background: #f3f5f6;
  border-color: #d2d8dc;
}
.sf-primary {
  background: #243b35 !important;
  color: #fff !important;
  border-color: #243b35 !important;
}
.sf-primary:hover {
  background: #315046 !important;
}
.sf-navigation {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 18px;
  margin-bottom: 26px;
}
.sf-tabs {
  display: flex;
  gap: 3px;
  background: #e9ecef;
  border: 1px solid #e4e7eb;
  padding: 4px;
  border-radius: 14px;
  min-width: 0;
}
.sf-tabs button {
  border: 0;
  background: transparent;
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: center;
  min-height: 40px;
  padding: 10px 17px;
  border-radius: 10px;
  color: #747c86;
  font-size: 12px;
  font-weight: 550;
  white-space: nowrap;
}
.sf-tabs button.is-active {
  background: #fff;
  color: #253b34;
  box-shadow: inset 0 0 0 1px #b7e963, 0 1px 5px #202d3a12;
}
.sf-tabs button:hover:not(.is-active) {
  color: #b7e963;
  background: #ffffff60;
}
.sf-label-mobile {
  display: none;
}
.sf-period {
  background: transparent;
  text-transform: capitalize;
  max-width: 100%;
}
.sf-period span {
  overflow: hidden;
  text-overflow: ellipsis;
}
.sf-content {
  display: flex;
  flex-direction: column;
  gap: 24px;
  animation: sf-enter 0.32s ease-out;
}
.sf-overview-grid {
  display: grid;
  grid-template-columns: 1.65fr 1fr;
  gap: 22px;
}
.sf-panel {
  background: #fff;
  border: 1px solid var(--sf-line);
  border-radius: 21px;
  box-shadow: 0 2px 3px #19263102;
  min-width: 0;
  overflow: hidden;
}
.sf-wallet {
  border-radius: 21px;
  background: #233b35;
  color: #fff;
  padding: 27px 30px;
  position: relative;
  overflow: hidden;
  min-width: 0;
}
.sf-wallet:after {
  content: "";
  position: absolute;
  width: 245px;
  height: 245px;
  border: 1px solid #ffffff0b;
  border-radius: 50%;
  right: -90px;
  top: -92px;
  box-shadow:
    0 0 0 37px #ffffff03,
    0 0 0 74px #ffffff03;
  pointer-events: none;
}
.sf-wallet-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  color: #a9c3b9;
}
.sf-caption {
  font-size: 10px;
  letter-spacing: 0.12em;
  font-weight: 600;
}
.sf-wallet-period {
  text-transform: capitalize;
  color: #d1ded9;
  font-size: 12px;
  margin-top: 20px;
}
.sf-big-money {
  font-size: clamp(30px, 3.2vw, 43px);
  line-height: 1.15;
  font-weight: 550;
  letter-spacing: -0.055em;
  font-variant-numeric: tabular-nums;
  margin-top: 6px;
  overflow-wrap: anywhere;
}
.sf-wallet-footer {
  display: flex;
  justify-content: space-between;
  align-items: end;
  gap: 20px;
  margin-top: 25px;
}
.sf-wallet-footer > div:first-child {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.sf-wallet-footer span {
  font-size: 11px;
  color: #b4c8c0;
}
.sf-wallet-footer strong {
  font-size: 16px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}
.sf-wallet-percent {
  width: 35%;
  min-width: 90px;
  text-align: right;
}
.sf-progress {
  height: 4px;
  background: #edf0f2;
  overflow: hidden;
  border-radius: 8px;
}
.sf-progress i {
  display: block;
  height: 100%;
  background: #377e69;
  border-radius: 8px;
  transition: width 0.6s cubic-bezier(0.2, 0.7, 0.25, 1);
}
.sf-wallet .sf-progress {
  background: #ffffff15;
  margin-top: 9px;
}
.sf-wallet .sf-progress i {
  background: #b9d7bf;
}
.sf-open-card {
  padding: 26px 28px;
  display: flex;
  flex-direction: column;
  justify-content: center;
}
.sf-card-label {
  display: flex;
  gap: 12px;
  align-items: center;
  font-size: 12px;
  color: var(--sf-muted);
}
.sf-icon-tile {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  background: #f1f4f3;
  color: #426858;
  border-radius: 13px;
  width: 42px;
  height: 42px;
}
.sf-metric {
  font-size: 34px;
  letter-spacing: -0.05em;
  font-weight: 550;
  font-variant-numeric: tabular-nums;
  margin: 17px 0 6px;
  overflow-wrap: anywhere;
}
.sf-open-card > p {
  font-size: 11px;
  color: var(--sf-muted);
}
.sf-health {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-top: 20px;
  color: #39775d;
  font-size: 11px;
}
.sf-dot {
  display: inline-block;
  width: 5px;
  height: 5px;
  border-radius: 100%;
  background: currentColor;
  flex-shrink: 0;
}
.sf-health.is-warning {
  color: #9b692c;
}
.sf-section-heading {
  padding: 24px 25px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.sf-section-heading h2 {
  font-size: 15px;
  font-weight: 600;
  letter-spacing: -0.03em;
}
.sf-section-heading p {
  color: var(--sf-muted);
  font-size: 11px;
  margin-top: 5px;
  text-transform: none;
}
.sf-counter {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 26px;
  height: 25px;
  background: #f0f2f4;
  color: #737e8a;
  border-radius: 8px;
  font-size: 11px;
  padding: 0 7px;
  font-variant-numeric: tabular-nums;
}
.sf-payment {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 18px 25px;
  border-top: 1px solid #f0f1f3;
}
.sf-payment-icon {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 37px;
  height: 37px;
  background: #f2f4f6;
  color: #778895;
  border-radius: 12px;
}
.sf-payment-icon.is-late {
  background: #fcf3e9;
  color: #a67537;
}
.sf-payment-info {
  flex: 1;
  min-width: 0;
}
.sf-text-button {
  padding: 0;
  border: 0;
  background: transparent;
  text-align: left;
  font-size: 12px !important;
  font-weight: 550;
  max-width: 100%;
  white-space: normal;
  overflow-wrap: anywhere;
}
.sf-text-button:hover {
  color: var(--sf-green);
  text-decoration: underline;
}
.sf-payment-info > span {
  display: block;
  font-size: 10px;
  color: var(--sf-muted);
  margin-top: 4px;
}
.sf-payment > strong {
  font-size: 13px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.sf-receipt {
  background: #edf4f0;
  color: #346652 !important;
  border-color: transparent;
  font-size: 11px !important;
}
.sf-receipt:hover {
  background: #e0eee6;
  border-color: transparent;
}
.sf-panel-link {
  width: 100%;
  border: 0;
  border-top: 1px solid var(--sf-line);
  background: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 48px;
  color: #4e6a60 !important;
  font-size: 11px !important;
  font-weight: 550;
}
.sf-panel-link:hover {
  background: #f5f8f6;
}
.sf-stat-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
}
.sf-stat {
  padding: 23px 25px;
  display: flex;
  flex-direction: column;
  gap: 11px;
}
.sf-stat > span {
  font-size: 12px;
  color: #727d87;
}
.sf-stat strong {
  font-size: 27px;
  font-weight: 550;
  letter-spacing: -0.045em;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
.sf-stat small {
  font-size: 10px;
  color: var(--sf-muted);
}
.sf-positive {
  color: #29745b !important;
}
.sf-toolbar {
  display: flex;
  gap: 12px;
  padding: 0 25px 20px;
}
.sf-search {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 1;
  background: #f6f7f9;
  border: 1px solid #eceef1;
  border-radius: 11px;
  min-width: 0;
  padding: 0 13px;
  color: #8a929a;
  min-height: 44px;
}
.sf-search input {
  width: 100%;
  min-width: 0;
  outline: 0;
  background: transparent;
  border: 0;
  font-size: 12px;
  color: var(--sf-ink);
  padding: 11px 0;
}
.sf-search input::placeholder {
  color: #9198a1;
}
.sf-search:focus-within {
  outline: 2px solid #659d88;
  outline-offset: 1px;
}
.sf-search input:focus-visible {
  outline: 0;
}
.sf-search button {
  display: grid;
  place-items: center;
  background: transparent;
  border: 0;
  width: 24px;
  height: 30px;
  padding: 0;
}
.sf-filter-active {
  border-color: #95b7a6;
  background: #f2f8f4;
}
.sf-filter-count {
  background: #2f6351;
  color: #fff;
  font-size: 10px;
  width: 18px;
  height: 18px;
  border-radius: 6px;
  display: inline-grid;
  place-items: center;
}
.sf-active-filters {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding: 0 25px 16px;
  color: var(--sf-muted);
  font-size: 11px;
}
.sf-active-filters button {
  color: var(--sf-green);
  font-size: 11px !important;
}
.sf-table-heading,
.sf-expense-row {
  display: grid;
  grid-template-columns:
    minmax(0, 2.2fr) minmax(0, 1fr) minmax(0, 1fr)
    100px 15px;
  gap: 18px;
  align-items: center;
  padding: 17px 25px;
}
.sf-table-heading {
  background: #fafbfc;
  border-top: 1px solid #eff1f3;
  border-bottom: 1px solid #eff1f3;
  color: #87909a;
  font-size: 10px;
}
.sf-table-heading > span:nth-child(3) {
  text-align: right;
}
.sf-expense-row {
  background: #fff;
  border: 0;
  border-bottom: 1px solid #f0f1f3;
  width: 100%;
  text-align: left;
  min-height: 86px;
}
.sf-expense-row:last-child {
  border-bottom: 0;
}
.sf-expense-row:hover {
  background: #f9fbfa;
}
.sf-expense-name {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}
.sf-expense-name > span:last-child {
  min-width: 0;
}
.sf-expense-name strong {
  display: block;
  font-size: 12px;
  font-weight: 550;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.sf-expense-name small,
.sf-expense-value small,
.sf-expense-aircraft small {
  display: block;
  color: var(--sf-muted);
  font-size: 10px;
  margin-top: 4px;
  font-weight: 400;
  overflow-wrap: anywhere;
}
.sf-expense-icon {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  background: #f3f4f6;
  border-radius: 11px;
  color: #7c8794;
}
.sf-expense-icon.is-paid {
  color: #4d7c69;
  background: #f0f6f2;
}
.sf-expense-aircraft {
  font-size: 11px;
  color: #667481;
  overflow-wrap: anywhere;
}
.sf-expense-value {
  text-align: right;
  min-width: 0;
  font-variant-numeric: tabular-nums;
}
.sf-expense-value strong {
  font-size: 12px;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.sf-row-chevron {
  color: #a5adb4;
}
.sf-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  border-radius: 6px;
  padding: 4px 7px;
  font-size: 9px;
  line-height: 1.3;
  white-space: nowrap;
}
.sf-badge.is-paid {
  color: #528067;
  background: #f0f6f1;
}
.sf-badge.is-pending {
  color: #957544;
  background: #faf5ed;
}
.sf-badge.is-sent {
  color: #5b7795;
  background: #eff4f9;
}
.sf-table-wrap {
  overflow-x: auto;
}
.sf-data-table {
  width: 100%;
  min-width: 720px;
  border-collapse: collapse;
  font-size: 12px;
  background: #fff;
}
.sf-data-table th,
.sf-data-table td {
  padding: 14px 16px;
  text-align: left;
  vertical-align: middle;
  border-bottom: 1px solid #f0f1f3;
}
.sf-data-table th {
  background: #fafbfc;
  border-top: 1px solid #eff1f3;
  border-bottom: 1px solid #eff1f3;
  color: #87909a;
  font-size: 10px;
  font-weight: 600;
  white-space: nowrap;
}
.sf-data-table tbody tr:last-child td {
  border-bottom: 0;
}
.sf-data-table tbody tr:hover {
  background: #f9fbfa;
}
.sf-data-table td {
  color: #667481;
  white-space: nowrap;
}
.sf-data-table .sf-num {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.sf-data-row-button {
  display: block;
  max-width: 100%;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.sf-data-row-button strong {
  display: block;
  color: #1f2a33;
  font-size: 12px;
  font-weight: 550;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sf-data-row-button small {
  display: block;
  margin-top: 4px;
  color: var(--sf-muted);
  font-size: 10px;
}
.sf-data-row-button:focus-visible {
  outline: 2px solid #39aaff;
  outline-offset: 3px;
}
.sf .sf-data-table {
  background: #182129;
}
.sf .sf-data-table th {
  background: #182129;
  border-color: var(--sf-line);
  color: var(--sf-muted);
}
.sf .sf-data-table th,
.sf .sf-data-table td {
  border-color: var(--sf-line);
}
.sf .sf-data-table td {
  color: var(--sf-ink);
}
.sf .sf-data-table tbody tr:hover {
  background: #1d2a34;
}
.sf .sf-data-row-button strong {
  color: var(--sf-ink);
}
.sf-ledger-footer {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 17px 20px;
  color: #9098a1;
  font-size: 10px;
  background: #fcfcfd;
  border-top: 1px solid #f0f1f3;
  text-align: center;
}
.sf-owners {
  padding: 0 25px 25px;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.sf-owner {
  padding: 19px;
  border: 1px solid #e9ecee;
  border-radius: 16px;
  min-width: 0;
}
.sf-owner-heading {
  display: flex;
  gap: 10px;
  align-items: center;
}
.sf-avatar {
  width: 35px;
  height: 35px;
  border-radius: 50%;
  background: #eef1ef;
  color: #40644f;
  display: grid;
  place-items: center;
  font-size: 12px;
  flex-shrink: 0;
}
.sf-owner-heading > div:last-child {
  min-width: 0;
}
.sf-owner-heading strong {
  font-size: 12px;
  font-weight: 550;
  overflow-wrap: anywhere;
}
.sf-owner-heading span:not(.sf-you) {
  display: block;
  color: var(--sf-muted);
  font-size: 10px;
  margin-top: 3px;
}
.sf-you {
  font-size: 9px;
  font-weight: 500;
  color: #4f7865;
  background: #edf4ef;
  border-radius: 4px;
  padding: 2px 5px;
  display: inline-block;
}
.sf-owner-values {
  display: flex;
  justify-content: space-between;
  gap: 14px;
  margin: 20px 0 15px;
}
.sf-owner-values > div {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}
.sf-owner-values > div:last-child {
  text-align: right;
}
.sf-owner-values span {
  font-size: 10px;
  color: var(--sf-muted);
}
.sf-owner-values strong {
  font-size: 16px;
  font-weight: 550;
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}
.sf-owner-foot {
  display: flex;
  gap: 10px;
  justify-content: space-between;
  font-size: 9px;
  color: var(--sf-muted);
  margin-top: 7px;
}
.sf-analysis-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 10px 3px 5px;
}
.sf-analysis-summary .sf-caption {
  color: var(--sf-muted);
}
.sf-analysis-value {
  display: block;
  font-size: 45px;
  font-weight: 550;
  letter-spacing: -0.055em;
  line-height: 1.2;
  margin: 12px 0 9px;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
.sf-analysis-summary p {
  font-size: 11px;
  color: var(--sf-muted);
  text-transform: capitalize;
}
.sf-comparison {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 7px;
  max-width: 45%;
  text-align: right;
}
.sf-comparison > small {
  font-size: 10px;
  color: var(--sf-muted);
}
.sf-comparison .sf-muted {
  font-size: 11px;
}
.sf-analysis-grid {
  display: grid;
  grid-template-columns: 1.55fr 1fr;
  gap: 22px;
}
.sf-chart-legend {
  display: flex;
  gap: 12px;
  color: var(--sf-muted);
  font-size: 9px;
}
.sf-chart-legend span {
  display: flex;
  align-items: center;
  gap: 4px;
}
.sf-chart-legend i {
  width: 6px;
  height: 6px;
  border-radius: 100%;
  background: #297b68;
}
.sf-chart-legend span:last-child i {
  background: #9ca9bc;
}
.sf-chart {
  padding: 0 10px 18px;
  min-width: 0;
}
.sf-chart-canvas {
  height: 270px;
  min-width: 0;
}
.sf-chart-data {
  margin: 10px 15px 0;
  font-size: 10px;
  background: #fff;
}
.sf-chart-data[open] {
  max-height: 260px;
  overflow: auto;
  border: 1px solid var(--sf-line);
  padding: 10px;
  border-radius: 10px;
}
.sf-chart-data summary {
  cursor: pointer;
  color: #577767;
  min-height: 28px;
}
.sf-chart-data table {
  border-collapse: collapse;
  width: 100%;
  font-size: 10px;
}
.sf-chart-data td,
.sf-chart-data th {
  padding: 7px;
  text-align: left;
  border-bottom: 1px solid #eee;
}
.sf-chart-data caption {
  text-align: left;
  padding: 8px;
}
.sf-chart-hidden {
  height: 300px;
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  color: var(--sf-muted);
  font-size: 12px;
}
.sf-category-list {
  padding: 0 25px 25px;
}
.sf-category {
  margin-bottom: 20px;
}
.sf-category:last-child {
  margin-bottom: 0;
}
.sf-category > div:first-child {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  font-size: 11px;
  margin-bottom: 10px;
}
.sf-category > div:first-child > span {
  overflow-wrap: anywhere;
}
.sf-category strong {
  font-weight: 550;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.sf-category small {
  font-size: 9px;
  color: #9098a1;
}
.sf-category > small {
  display: block;
  margin-top: 5px;
}
.sf-category span small {
  display: inline-block;
  width: 24px;
  color: #99a1aa;
}
.sf-category .sf-progress {
  height: 3px;
}
.sf-fuel-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  padding: 0 25px 25px;
}
.sf-fuel-card {
  border: 1px solid #e8ecee;
  border-radius: 16px;
  padding: 19px;
  min-width: 0;
}
.sf-fuel-heading {
  display: flex;
  align-items: center;
  gap: 10px;
}
.sf-fuel-heading > div {
  flex: 1;
  min-width: 0;
}
.sf-fuel-heading h3 {
  font-size: 12px;
  font-weight: 550;
  overflow-wrap: anywhere;
}
.sf-fuel-heading p {
  font-size: 10px;
  color: var(--sf-muted);
  margin-top: 4px;
}
.sf-fuel-heading .sf-icon-tile {
  width: 34px;
  height: 34px;
  border-radius: 11px;
}
.sf-flight {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #f7f8fa;
  border-radius: 9px;
  padding: 12px;
  margin-top: 18px;
  font-size: 11px;
}
.sf-flight > span {
  display: flex;
  align-items: center;
  gap: 9px;
}
.sf-flight small {
  margin-left: auto;
  font-size: 9px;
  color: var(--sf-muted);
}
.sf-flight-line {
  width: 26px;
  height: 1px;
  background: #b7c2c9;
  position: relative;
}
.sf-flight-line:after {
  content: "";
  position: absolute;
  right: 0;
  top: -2px;
  width: 5px;
  height: 5px;
  border-top: 1px solid #b7c2c9;
  border-right: 1px solid #b7c2c9;
  transform: rotate(45deg);
}
.sf-fuel-metrics {
  display: flex;
  justify-content: space-between;
  gap: 15px;
  margin: 20px 0;
}
.sf-fuel-metrics > div {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}
.sf-fuel-metrics > div:last-child {
  text-align: right;
}
.sf-fuel-metrics span {
  font-size: 10px;
  color: var(--sf-muted);
}
.sf-fuel-metrics strong {
  font-size: 20px;
  font-weight: 550;
  letter-spacing: -0.035em;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
.sf-fuel-location {
  font-size: 10px;
  color: var(--sf-muted);
  margin-bottom: 13px !important;
}
.sf-fuel-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding-top: 15px;
  border-top: 1px solid #eef0f2;
}
.sf-documents {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.sf-documents .sf-button {
  font-size: 10px !important;
  padding: 8px;
  min-height: 40px;
  border-radius: 8px;
}
.sf-muted {
  color: var(--sf-muted);
  font-size: 10px;
}
.sf-empty {
  padding: 40px 20px;
  display: flex;
  align-items: center;
  flex-direction: column;
  text-align: center;
  gap: 10px;
  grid-column: 1/-1;
}
.sf-empty h3 {
  font-size: 14px;
  font-weight: 550;
  margin-top: 6px;
}
.sf-empty p {
  max-width: 300px;
  font-size: 12px;
  color: var(--sf-muted);
}
.sf-empty .sf-button {
  margin-top: 8px;
}
.sf-loading {
  display: flex;
  flex-direction: column;
  gap: 22px;
}
.sf-skeleton {
  background: linear-gradient(100deg, #eaedf0 15%, #f7f8fa 40%, #eaedf0 65%);
  background-size: 250% 100%;
  border-radius: 21px;
  animation: sf-shimmer 1.7s ease-in-out infinite;
}
.sf-skeleton-hero {
  height: 250px;
}
.sf-skeleton-list {
  height: 420px;
}
.sf-error {
  padding: 50px 25px;
  display: flex;
  align-items: center;
  flex-direction: column;
  gap: 15px;
  text-align: center;
}
.sf-error h2 {
  font-size: 18px;
}
.sf-error p {
  font-size: 12px;
  color: var(--sf-muted);
  max-width: 480px;
  overflow-wrap: anywhere;
}
.sf-page-footer {
  display: flex;
  justify-content: space-between;
  gap: 20px;
  font-size: 9px;
  color: #a0a7af;
  padding: 25px 2px 4px;
}
.sf-page-footer > span:first-child {
  font-size: 8px;
  letter-spacing: 0.15em;
  font-weight: 600;
}
.sf-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
.sf-sheet {
  border: 1px solid #e5e8eb;
  border-radius: 24px;
  padding: 0;
  width: min(520px, calc(100vw - 32px));
  max-height: min(90dvh, 850px);
  background: #fff;
  box-shadow: 0 30px 100px #16231f25;
  color: #202832;
  overflow: auto;
  margin: auto;
}
.sf-sheet::backdrop {
  background: #15221e55;
  backdrop-filter: blur(5px);
  -webkit-backdrop-filter: blur(5px);
}
.sf-sheet[open] {
  animation: sf-sheet-enter 0.25s cubic-bezier(0.2, 0.7, 0.25, 1);
}
.sf-sheet-inner {
  background: #fff;
  padding: 27px;
  container-type: normal;
}
.sf-sheet-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
  padding-bottom: 24px;
}
.sf-sheet-header h2 {
  font-size: 21px;
  font-weight: 600;
  letter-spacing: -0.04em;
}
.sf-sheet-header p {
  font-size: 12px;
  color: #77818a;
  line-height: 1.6;
  margin-top: 7px;
  overflow-wrap: anywhere;
}
.sf-sheet-header .sf-icon-button {
  background: #f5f6f7;
  border: 0;
  width: 36px;
  height: 36px;
}
.sf-sheet-handle {
  display: none;
}
.sf-filter-form {
  display: flex;
  flex-direction: column;
  gap: 19px;
}
.sf-filter-form > label {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 12px;
  font-weight: 550;
}
.sf-filter-form select {
  width: 100%;
  border: 1px solid #e1e5e9;
  border-radius: 11px;
  min-height: 48px;
  padding: 12px;
  background: #f7f8fa;
  font-size: 14px;
}
.sf-sheet-actions {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding-top: 25px;
  margin-top: 25px;
  border-top: 1px solid #edf0f2;
}
.sf-period-shortcuts {
  display: flex;
  gap: 7px;
  flex-wrap: wrap;
  margin-bottom: 18px;
}
.sf-period-shortcuts .sf-button {
  flex: 1;
  min-height: 40px;
  font-size: 11px !important;
  padding: 8px 10px;
}
.sf-months {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  max-height: 310px;
  overflow: auto;
  padding: 4px;
}
.sf-months button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-height: 48px;
  border: 1px solid #e7ebee;
  border-radius: 11px;
  background: #f8f9fa;
  font-size: 11px;
  color: #6d7781;
  text-transform: capitalize;
}
.sf-months button.is-active {
  color: #38644d;
  border-color: #96b7a0;
  background: #eef5ef;
}
.sf-detail-total {
  padding: 22px;
  border-radius: 16px;
  background: #f5f8f6;
  display: flex;
  align-items: flex-start;
  flex-direction: column;
  gap: 9px;
}
.sf-detail-total > span {
  font-size: 11px;
  color: #77837a;
}
.sf-detail-total > strong {
  font-size: 32px;
  font-weight: 550;
  letter-spacing: -0.05em;
  overflow-wrap: anywhere;
  max-width: 100%;
}
.sf-details {
  margin: 20px 0 0;
}
.sf-details > div {
  display: flex;
  align-items: start;
  justify-content: space-between;
  gap: 20px;
  border-bottom: 1px solid #edf0f2;
  padding: 13px 0;
  font-size: 12px;
}
.sf-details dt {
  color: #7a848d;
  flex-shrink: 0;
}
.sf-details dd {
  margin: 0;
  text-align: right;
  overflow-wrap: anywhere;
  min-width: 0;
}
.sf-detail-action {
  margin-top: 25px;
}
.sf-detail-action .sf-button {
  width: 100%;
}
.sf-detail-action p {
  font-size: 11px;
  color: #7b858e;
  line-height: 1.6;
  text-align: center;
  margin-top: 12px;
}
.sf-spin {
  animation: sf-spin 0.8s linear infinite;
}
.sf-analysis-stats {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}
@container (max-width:1000px) {
  .sf-analysis-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .sf-tabs button {
    padding: 10px 12px;
    font-size: 11px;
  }
  .sf-tabs button svg {
    display: none;
  }
  .sf-analysis-grid {
    grid-template-columns: 1fr;
  }
  .sf-overview-grid {
    gap: 16px;
    grid-template-columns: 1.4fr 1fr;
  }
  .sf-wallet {
    padding: 25px;
  }
  .sf-open-card {
    padding: 24px;
  }
  .sf-expense-row,
  .sf-table-heading {
    grid-template-columns:
      minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr)
      85px 10px;
    gap: 10px;
  }
  .sf-payment {
    flex-wrap: wrap;
  }
  .sf-payment .sf-receipt {
    margin-left: 51px;
  }
  .sf-stat {
    padding: 20px;
  }
  .sf-stat strong {
    font-size: 23px;
  }
  .sf-fuel-list {
    grid-template-columns: 1fr;
  }
}
@container (max-width:720px) {
  .sf-page {
    padding: 28px 20px 20px;
  }
  .sf-header {
    align-items: flex-start;
    margin-bottom: 24px;
  }
  .sf-header h1 {
    font-size: 33px;
    margin-top: 12px;
  }
  .sf-eyebrow {
    font-size: 8px;
    letter-spacing: 0.11em;
  }
  .sf-header p {
    font-size: 11px;
  }
  .sf-header-actions {
    gap: 5px;
    padding-top: 25px;
  }
  .sf-header-actions .sf-icon-button {
    width: 40px;
    height: 40px;
    border-radius: 12px;
  }
  .sf-export {
    width: 40px;
    height: 40px;
    min-height: 40px;
    padding: 0;
    border-radius: 12px;
  }
  .sf-export span {
    display: none;
  }
  .sf-navigation {
    flex-direction: column;
    align-items: stretch;
    gap: 14px;
    margin-bottom: 20px;
  }
  .sf-tabs {
    width: 100%;
    justify-content: stretch;
    border-radius: 13px;
  }
  .sf-tabs button {
    flex: 1;
    min-width: 0;
    padding: 9px 5px;
    font-size: 11px;
    gap: 4px;
  }
  .sf-tabs button svg {
    display: block;
    width: 15px;
    height: 15px;
  }
  .sf-label-desktop {
    display: none;
  }
  .sf-label-mobile {
    display: inline;
  }
  .sf-period {
    align-self: flex-start;
    background: transparent;
    border: 0;
    padding: 3px 0;
    min-height: 36px;
    font-size: 12px !important;
  }
  .sf-content {
    gap: 18px;
  }
  .sf-overview-grid {
    grid-template-columns: 1fr;
    gap: 14px;
  }
  .sf-wallet {
    padding: 24px;
    border-radius: 20px;
  }
  .sf-big-money {
    font-size: 37px;
  }
  .sf-wallet-period {
    margin-top: 21px;
  }
  .sf-open-card {
    padding: 21px 24px;
    display: grid;
    grid-template-columns: 1fr 1fr;
    column-gap: 15px;
    align-items: center;
  }
  .sf-card-label {
    gap: 8px;
    font-size: 11px;
  }
  .sf-card-label .sf-icon-tile {
    width: 31px;
    height: 31px;
    border-radius: 10px;
  }
  .sf-metric {
    font-size: 25px;
    text-align: right;
    margin: 0;
  }
  .sf-open-card > p {
    font-size: 10px;
    margin-top: 13px;
  }
  .sf-health {
    margin-top: 13px;
    justify-content: end;
    font-size: 10px;
  }
  .sf-section-heading {
    padding: 21px 19px 17px;
  }
  .sf-section-heading h2 {
    font-size: 14px;
  }
  .sf-section-heading p {
    font-size: 10px;
  }
  .sf-payment {
    display: grid;
    grid-template-columns: 34px minmax(0, 1fr) auto;
    gap: 10px;
    padding: 16px 19px;
  }
  .sf-payment-icon {
    width: 33px;
    height: 33px;
    border-radius: 11px;
  }
  .sf-payment-info .sf-text-button {
    font-size: 11px !important;
  }
  .sf-payment-info > span {
    font-size: 9px;
  }
  .sf-payment > strong {
    font-size: 11px;
  }
  .sf-payment .sf-receipt {
    grid-column: 2/-1;
    margin: 0;
    justify-self: start;
    min-height: 40px;
    font-size: 10px !important;
  }
  .sf-payment > .sf-badge,
  .sf-payment > .sf-muted {
    grid-column: 2/-1;
    justify-self: start;
  }
  .sf-stat-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }
  .sf-stat {
    padding: 19px;
    border-radius: 17px;
    gap: 10px;
  }
  .sf-stat:last-child {
    grid-column: 1/-1;
    display: grid;
    grid-template-columns: 1fr 1fr;
    align-items: center;
  }
  .sf-stat:last-child strong {
    grid-column: 2;
    grid-row: 1/3;
    text-align: right;
  }
  .sf-stat > span {
    font-size: 11px;
  }
  .sf-stat strong {
    font-size: 23px;
  }
  .sf-stat small {
    font-size: 9px;
  }
  .sf-toolbar {
    padding: 0 19px 17px;
    gap: 8px;
  }
  .sf-toolbar > .sf-button {
    padding: 10px 12px;
    font-size: 11px !important;
  }
  .sf-search {
    padding: 0 11px;
  }
  .sf-search input {
    font-size: 16px;
    letter-spacing: -0.03em;
  }
  .sf-search input::placeholder {
    font-size: 11px;
  }
  .sf-active-filters {
    padding: 0 19px 13px;
    font-size: 10px;
  }
  .sf-table-heading {
    display: none;
  }
  .sf-expense-row {
    padding: 17px 19px;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 8px 12px;
    min-height: 91px;
    position: relative;
  }
  .sf-expense-name {
    grid-column: 1;
    gap: 10px;
  }
  .sf-expense-icon {
    width: 32px;
    height: 32px;
    border-radius: 10px;
  }
  .sf-expense-name strong {
    font-size: 11px;
  }
  .sf-expense-name small {
    font-size: 9px;
    margin-top: 4px;
    white-space: normal;
  }
  .sf-expense-aircraft {
    display: none;
  }
  .sf-expense-value {
    grid-column: 2;
    grid-row: 1;
    align-self: start;
    padding-top: 1px;
  }
  .sf-expense-value strong {
    font-size: 12px;
  }
  .sf-expense-value small {
    font-size: 9px;
    margin-top: 5px;
  }
  .sf-expense-status {
    grid-column: 1/3;
    padding-left: 42px;
  }
  .sf-expense-status .sf-badge {
    font-size: 8px;
    padding: 3px 6px;
  }
  .sf-row-chevron {
    display: none;
  }
  .sf-ledger-footer {
    font-size: 9px;
    padding: 15px;
  }
  .sf-owners {
    grid-template-columns: 1fr;
    padding: 0 19px 19px;
    gap: 12px;
  }
  .sf-owner {
    padding: 17px;
  }
  .sf-analysis-summary {
    align-items: flex-start;
    flex-direction: column;
    gap: 18px;
    padding: 0 2px;
  }
  .sf-analysis-value {
    font-size: 38px;
  }
  .sf-comparison {
    align-items: flex-start;
    text-align: left;
    max-width: 100%;
    gap: 5px;
  }
  .sf-comparison small {
    font-size: 9px;
  }
  .sf-analysis-grid {
    gap: 18px;
  }
  .sf-chart {
    padding-right: 5px;
    padding-left: 0;
  }
  .sf-chart-canvas {
    height: 230px;
  }
  .sf-chart-legend {
    gap: 8px;
  }
  .sf-category-list {
    padding: 0 19px 22px;
  }
  .sf-fuel-list {
    padding: 0 19px 19px;
    gap: 12px;
  }
  .sf-fuel-card {
    padding: 17px;
  }
  .sf-fuel-heading {
    gap: 8px;
  }
  .sf-fuel-heading h3 {
    font-size: 11px;
  }
  .sf-fuel-heading p {
    font-size: 9px;
  }
  .sf-fuel-heading .sf-icon-tile {
    width: 30px;
    height: 30px;
  }
  .sf-fuel-heading .sf-badge {
    font-size: 8px;
  }
  .sf-fuel-metrics strong {
    font-size: 20px;
  }
  .sf-flight {
    flex-wrap: wrap;
    font-size: 10px;
    gap: 6px;
  }
  .sf-flight small {
    font-size: 9px;
  }
  .sf-documents {
    gap: 5px;
  }
  .sf-documents .sf-button {
    font-size: 9px !important;
  }
  .sf-fuel-actions > .sf-receipt {
    width: 100%;
    margin-top: 4px;
    min-height: 44px;
  }
  .sf-page-footer {
    flex-direction: column;
    gap: 6px;
    padding: 25px 2px 10px;
  }
}
@container (max-width:370px) {
  .sf-page {
    padding-left: 14px;
    padding-right: 14px;
  }
  .sf-header-actions {
    gap: 3px;
  }
  .sf-header-actions .sf-icon-button,
  .sf-export {
    width: 34px;
    height: 40px;
  }
  .sf-tabs button {
    flex-direction: column;
    gap: 5px;
    font-size: 10px;
    min-height: 53px;
  }
  .sf-wallet {
    padding: 22px;
  }
  .sf-big-money {
    font-size: 32px;
  }
  .sf-open-card {
    padding: 18px;
  }
  .sf-metric {
    font-size: 22px;
  }
  .sf-card-label {
    font-size: 10px;
  }
  .sf-card-label .sf-icon-tile {
    display: none;
  }
  .sf-stat {
    padding: 16px;
  }
  .sf-stat strong {
    font-size: 20px;
  }
  .sf-expense-row {
    padding-left: 15px;
    padding-right: 15px;
  }
  .sf-expense-icon {
    display: none;
  }
  .sf-expense-status {
    padding-left: 0;
  }
  .sf-fuel-heading {
    flex-wrap: wrap;
  }
  .sf-fuel-heading .sf-badge {
    margin-left: 38px;
  }
  .sf-flight small {
    margin-left: 0;
    width: 100%;
  }
}
@container (max-width:720px) {
  .sf-open-card {
    display: block;
  }
  .sf-open-card .sf-metric {
    display: block;
    text-align: left;
    font-size: 29px;
    margin: 13px 0 0;
  }
  .sf-open-card .sf-health {
    justify-content: start;
    margin-top: 10px;
  }
  .sf-analysis-stats .sf-stat:last-child {
    grid-column: auto;
    display: flex;
  }
  .sf-analysis-stats .sf-stat:last-child strong {
    text-align: left;
  }
  .sf-header p {
    font-size: 12px;
  }
  .sf-tabs button {
    min-height: 44px;
    font-size: 12px;
  }
  .sf-section-heading h2 {
    font-size: 16px;
  }
  .sf-section-heading p {
    font-size: 11px;
  }
  .sf-payment-info .sf-text-button {
    font-size: 13px !important;
  }
  .sf-payment-info > span {
    font-size: 11px;
  }
  .sf-payment > strong {
    font-size: 13px;
  }
  .sf-payment .sf-receipt {
    min-height: 44px;
    font-size: 11px !important;
  }
  .sf-expense-name strong {
    font-size: 13px;
  }
  .sf-expense-name small {
    font-size: 11px;
  }
  .sf-expense-value strong {
    font-size: 14px;
  }
  .sf-expense-value small {
    font-size: 10px;
  }
  .sf-badge {
    font-size: 10px;
  }
  .sf-expense-status .sf-badge {
    font-size: 10px;
  }
  .sf-stat > span {
    font-size: 12px;
  }
  .sf-stat small {
    font-size: 10px;
  }
  .sf-fuel-heading h3 {
    font-size: 13px;
  }
  .sf-fuel-heading p {
    font-size: 11px;
  }
  .sf-fuel-heading .sf-badge {
    font-size: 10px;
  }
  .sf-documents .sf-button {
    min-height: 44px;
    font-size: 11px !important;
  }
  .sf-owner-heading strong {
    font-size: 14px;
  }
  .sf-owner-heading span:not(.sf-you) {
    font-size: 11px;
  }
  .sf-owner-foot {
    font-size: 10px;
  }
  .sf-health {
    font-size: 11px;
  }
  .sf-open-card > p {
    font-size: 11px;
  }
  .sf-category > div:first-child {
    font-size: 12px;
  }
  .sf-category small {
    font-size: 10px;
  }
}
@container (max-width:720px) {
  .sf-tabs button {
    flex-direction: column;
    gap: 5px;
    min-height: 58px;
    font-size: 11px;
  }
}
@container (max-width:370px) {
  .sf-tabs button {
    font-size: 10px;
  }
}
@media (max-width: 600px) {
  .sf-sheet {
    width: 100%;
    max-width: 100%;
    margin: auto 0 0;
    max-height: 92dvh;
    border-radius: 25px 25px 0 0;
    border-bottom: 0;
    overscroll-behavior: contain;
  }
  .sf-sheet-inner {
    padding: 11px 23px calc(23px + env(safe-area-inset-bottom));
  }
  .sf-sheet-handle {
    display: block;
    width: 34px;
    height: 4px;
    border-radius: 5px;
    background: #dce0e3;
    margin: 0 auto 24px;
  }
  .sf-sheet-header h2 {
    font-size: 22px;
  }
  .sf-sheet-header p {
    font-size: 12px;
  }
  .sf-filter-form select {
    font-size: 16px;
  }
  .sf-sheet-actions {
    position: sticky;
    bottom: 0;
    background: #fff;
    padding-bottom: 5px;
    gap: 8px;
  }
  .sf-sheet-actions .sf-button {
    font-size: 11px !important;
    padding: 12px;
    min-height: 48px;
    flex: 1;
  }
  .sf-months button {
    font-size: 11px;
  }
  .sf-detail-total > strong {
    font-size: 31px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .sf *,
  .sf-sheet[open] {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
  .sf-skeleton {
    background: #eaedf0;
  }
}
/* Superfícies e controles alinhados ao tema escuro do Portal Cliente. */
.sf .sf-tabs, .sf .sf-panel, .sf .sf-owner, .sf .sf-fuel-card,
.sf .sf-chart-data, .sf .sf-sheet, .sf .sf-sheet-inner, .sf .sf-sheet-actions,
.sf .sf-expense-row, .sf .sf-panel-link, .sf .sf-table-heading, .sf .sf-ledger-footer {
  background-color: #182129;
  border-color: var(--sf-line);
  color: var(--sf-ink);
}
.sf .sf-icon-button, .sf .sf-button, .sf .sf-search, .sf .sf-counter,
.sf .sf-icon-tile, .sf .sf-payment-icon, .sf .sf-expense-icon, .sf .sf-flight,
.sf .sf-detail-total, .sf .sf-months button {
  background-color: #232f39;
  border-color: var(--sf-line);
  color: var(--sf-ink);
}
.sf .sf-tabs button { color: var(--sf-muted); }
.sf .sf-tabs button.is-active, .sf .sf-months button.is-active {
  background: #29443a;
  border-color: #89c9ad55;
  color: #d9f1e3;
  box-shadow: inset 0 0 0 1px #b7e963;
}
.sf .sf-tabs button:hover:not(.is-active), .sf .sf-expense-row:hover,
.sf .sf-panel-link:hover, .sf .sf-icon-button:hover, .sf .sf-button:hover {
  background-color: #2b3944;
  color: var(--sf-ink);
}
.sf .sf-tabs button:hover:not(.is-active) {
  color: #b7e963;
}
.sf {
  --sf-green: #c9f23b;
  background: radial-gradient(circle at 78% 0%, #b9ee3512, transparent 25rem), linear-gradient(180deg, #071117 0%, #09141b 100%);
  border: 1px solid #ffffff0c;
  border-radius: 26px;
  overflow: hidden;
}
.sf-page { padding-top: clamp(28px, 4vw, 52px); }
.sf-header h1 { font-size: clamp(34px, 4.5vw, 58px); letter-spacing: -0.07em; }
.sf-header h1 > span { color: var(--sf-green); }
.sf-title-aircraft { display: block; margin-top: 8px; font-size: 16px; letter-spacing: 0; color: var(--sf-muted); font-weight: 500; }
.sf-header-actions .sf-icon-button,
.sf-header-actions .sf-button,
.sf-period { border-color: #ffffff18; background: #14232d; }
.sf-wallet {
  background: linear-gradient(135deg, #d8f33f 0%, #a6d52d 100%);
  color: #122016;
  box-shadow: 0 18px 42px #a8df3520;
}
.sf-wallet-top, .sf-wallet-period, .sf-wallet-footer span { color: #30451d; }
.sf-wallet .sf-progress { background: #12201628; }
.sf-wallet .sf-progress i { background: #122016; }
.sf-panel, .sf .sf-panel, .sf .sf-owner, .sf .sf-fuel-card,
.sf .sf-chart-data, .sf .sf-expense-row, .sf .sf-table-heading, .sf .sf-ledger-footer {
  background: #12212b;
  border-color: #ffffff12;
  box-shadow: 0 16px 40px #00000018;
}
.sf-open-card { background: linear-gradient(145deg, #152a36, #101c25); }
.sf-icon-tile, .sf .sf-icon-tile, .sf .sf-payment-icon, .sf .sf-expense-icon {
  background: #c9f23b18;
  color: var(--sf-green);
}
.sf-stat-grid { gap: 14px; }
.sf-stat { min-height: 145px; border-radius: 18px; }
.sf-stat strong { color: #f5f8f2; font-size: clamp(24px, 2.4vw, 34px); }
.sf-analysis-summary { padding-top: 4px; }
.sf-analysis-value { color: #f5f8f2; font-size: clamp(38px, 5vw, 64px); }
.sf-chart-canvas { height: 300px; }
.sf-chart { padding: 8px 18px 22px; }
.sf-chart-legend i { background: var(--sf-green); box-shadow: 0 0 0 4px #c9f23b18; }
.sf-chart-legend span:last-child i { background: #7c94a5; box-shadow: 0 0 0 4px #7c94a518; }
.sf-category { padding: 13px 0; border-bottom: 1px solid #ffffff0d; }
.sf-category:last-child { border-bottom: 0; }
.sf-category .sf-progress i { background: linear-gradient(90deg, #799a24, var(--sf-green)); }
.sf-content { animation: sf-premium-enter 0.48s cubic-bezier(.2,.8,.2,1); }
@media (max-width: 720px) {
  .sf { border-radius: 20px; }
  .sf-page { padding-inline: 14px; }
  .sf-header { gap: 14px; }
  .sf-header-actions { padding-top: 10px; }
  .sf-stat { min-height: 120px; padding: 18px; }
  .sf-chart-canvas { height: 230px; }
}
.sf .sf-search input, .sf .sf-filter-form select {
  background-color: #232f39;
  color: var(--sf-ink);
}
.sf .sf-search input::placeholder, .sf .sf-stat > span, .sf .sf-expense-aircraft,
.sf .sf-row-chevron, .sf .sf-category small, .sf .sf-page-footer, .sf .sf-details dt {
  color: var(--sf-muted);
}
.sf .sf-payment, .sf .sf-expense-row, .sf .sf-table-heading, .sf .sf-ledger-footer,
.sf .sf-fuel-actions, .sf .sf-details > div, .sf .sf-chart-data td, .sf .sf-chart-data th {
  border-color: var(--sf-line);
}
.sf .sf-icon-tile, .sf .sf-payment-icon, .sf .sf-expense-icon {
  background-color: #263a39;
  color: #a5cdb8;
}
.sf .sf-payment-icon.is-late, .sf .sf-badge.is-pending {
  background-color: #3b3328;
  color: #e5bf87;
}
.sf .sf-badge.is-paid, .sf .sf-receipt,
.sf .sf-filter-active, .sf .sf-detail-total {
  background-color: #243a32;
  color: #a8d9bc !important;
}
.sf .sf-badge.is-sent { background-color: #263642; color: #a9c9e3; }
.sf .sf-you { background-color: #243a32; color: #a8d9bc; }
.sf .sf-progress { background-color: #35424c; }
.sf .sf-skeleton {
  background: linear-gradient(100deg, #202b34 15%, #2a3741 40%, #202b34 65%);
  background-size: 250% 100%;
}
@page { size: auto; margin: 14mm; }
@media print {
  body * { visibility: hidden !important; }
  .sf, .sf * { visibility: visible !important; }
  .sf {
    position: absolute !important;
    inset: 0 auto auto 0 !important;
    width: 100% !important;
    background: #fff !important;
    color: #17212b !important;
    color-scheme: light !important;
  }
  .sf-page { max-width: none !important; padding: 0 !important; }
  .sf-header-actions, .sf-navigation, .sf-toolbar, .sf-active-filters,
  .sf-page-footer, .sf-panel-link, .sf-sheet { display: none !important; }
  .sf .sf-panel, .sf .sf-owner, .sf .sf-fuel-card, .sf .sf-expense-row,
  .sf .sf-ledger-footer, .sf .sf-table-heading, .sf .sf-chart-data, .sf .sf-detail-total {
    background: #fff !important;
    color: #17212b !important;
    border-color: #d7dde2 !important;
    box-shadow: none !important;
  }
  .sf .sf-wallet {
    print-color-adjust: exact;
    -webkit-print-color-adjust: exact;
  }
  .sf .sf-content { gap: 12px !important; animation: none !important; }
  .sf .sf-panel, .sf .sf-owner, .sf .sf-fuel-card, .sf .sf-expense-row { break-inside: avoid; }
}
@keyframes sf-enter {
  from {
    opacity: 0;
    transform: translateY(7px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
@keyframes sf-premium-enter {
  from { opacity: 0; transform: translateY(12px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes sf-sheet-enter {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
@keyframes sf-spin {
  to {
    transform: rotate(360deg);
  }
}
@keyframes sf-shimmer {
  from {
    background-position: 100% 0;
  }
  to {
    background-position: -100% 0;
  }
}
.sf-balance-overview { display:grid; grid-template-columns:minmax(0,1.08fr) minmax(260px,.92fr); gap:18px; }
.sf-balance-hero { min-height:188px; display:flex; flex-direction:column; justify-content:space-between; padding:22px; border:1px solid #c9f23b32; border-radius:18px; color:#f1f5f4; background:radial-gradient(ellipse at 88% 5%,#c9f23b1f,transparent 34%),linear-gradient(135deg,#10191d,#1a2527); box-shadow:0 18px 44px #0003; }
.sf-balance-hero small,.sf-balance-hero span { color:#a8b5b1; }
.sf-balance-hero strong { color:#c9f23b; font-size:clamp(30px,4vw,42px); line-height:1.1; font-variant-numeric:tabular-nums; letter-spacing:-.04em; }
.sf-balance-hero-footer { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px; padding-top:15px; border-top:1px solid #ffffff16; }
.sf-balance-hero-footer span { display:block; font-size:11px; }
.sf-balance-hero-footer b { display:block; margin-top:4px; color:#f1f5f4; font-size:15px; }
.sf-balance-categories { padding:18px; }
.sf-balance-categories h2 { margin:0 0 15px; font-size:14px; }
.sf-balance-category { display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:center; gap:8px 14px; padding:10px 0; border-bottom:1px solid var(--sf-line); }
.sf-balance-category:last-child { border:0; }
.sf-balance-category span { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:12px; }
.sf-balance-category b { font-size:12px; font-variant-numeric:tabular-nums; }
.sf-balance-track { grid-column:1/-1; height:6px; overflow:hidden; border-radius:9px; background:#ffffff12; }
.sf-balance-track i { display:block; height:100%; border-radius:inherit; background:linear-gradient(90deg,#78951c,#c9f23b); box-shadow:0 0 14px #c9f23b38; }
@media(max-width:780px){.sf-balance-overview{grid-template-columns:1fr}.sf-balance-hero{min-height:170px}}

`;

function BalanceOverview({
  rows,
  money,
}: {
  rows: LancamentoBalanco[];
  money: (value: unknown) => string;
}) {
  const total = sum(rows, (row) => row.valor_rateado_centavos);
  const paid = sum(rows, (row) => row.valor_pago_real_centavos);
  const open = sum(rows, restante);
  const categories = [
    ...rows.reduce((map, row) => {
      const name = row.categoria_nome || "Outros";
      map.set(name, (map.get(name) ?? 0) + n(row.valor_rateado_centavos));
      return map;
    }, new Map<string, number>()),
  ]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  return (
    <section className="sf-balance-overview" aria-label="Resumo do balanço">
      <div className="sf-balance-hero">
        <div>
          <small>BALANÇO · SEU RATEIO NO PERÍODO</small>
          <strong className="mt-3 block">{money(total)}</strong>
          <span className="mt-2 block text-xs">
            {rows.length} lançamentos atribuídos à sua cota
          </span>
        </div>
        <div className="sf-balance-hero-footer">
          <div>
            <span>Pago</span>
            <b>{money(paid)}</b>
          </div>
          <div>
            <span>Em aberto</span>
            <b>{money(open)}</b>
          </div>
        </div>
      </div>
      <div className="sf-panel sf-balance-categories">
        <h2>Distribuição por categoria</h2>
        {categories.length ? (
          categories.map(([name, value]) => (
            <div className="sf-balance-category" key={name}>
              <span>{name}</span>
              <b>{money(value)}</b>
              <div className="sf-balance-track">
                <i style={{ width: `${total ? Math.min(100, (value / total) * 100) : 0}%` }} />
              </div>
            </div>
          ))
        ) : (
          <p className="sf-muted">Sem lançamentos para o período selecionado.</p>
        )}
      </div>
    </section>
  );
}
