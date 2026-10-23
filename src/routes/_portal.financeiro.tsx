import { estaPago } from "@/lib/financeiro";
import { usePortalClock } from "@/lib/clock";
import { DocumentoDialog } from "@/components/portal/DocumentoDialog";
import { useUploadComprovante, COMPROVANTE_ACCEPT } from "@/hooks/useUploadComprovante";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
  Cell,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  BookOpen,
  CircleDollarSign,
  CheckCircle2,
  ClipboardList,
  ChevronDown,
  Download,
  FileBarChart,
  FileText,
  Fuel,
  Inbox,
  ListOrdered,
  Loader2,
  Plane,
  Scale,
  TrendingUp,
  Upload,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { ComprovanteDialog, type AlvoComprovante } from "@/components/portal/ComprovanteDialog";
import {
  Empty,
  MonthPicker,
  PageHeader,
  Skeleton,
  Stat,
  StatusBadge,
  Tabs,
} from "@/components/portal/ui";
import { api, mensagemErro } from "@/lib/api";
import {
  centavos,
  compactoCentavos,
  data,
  diasAte,
  mesAtual,
  mesLabel,
  ultimosMeses,
} from "@/lib/format";
import {
  useAbastecimentos,
  useBaixas,
  useBalanco,
  useFinanceiro,
  useOverview,
} from "@/lib/queries";
import type { Despesa, LancamentoBalanco } from "@/lib/portal-types";

type Tab = "visao" | "balanco" | "graficos" | "abastecimentos";

export const Route = createFileRoute("/_portal/financeiro")({
  validateSearch: (s: Record<string, unknown>): { tab?: Tab | undefined } => {
    const t = s["tab"];
    return {
      tab:
        t === "balanco" || t === "graficos" || t === "abastecimentos" || t === "visao"
          ? t
          : undefined,
    };
  },
  head: () => ({
    meta: [
      { title: "Financeiro · Portal Cliente Share Brasil" },
      { name: "description", content: "Despesas, balanço, gráficos e abastecimentos da sua cota." },
      { property: "og:title", content: "Financeiro · Portal Cliente Share Brasil" },
      {
        property: "og:description",
        content: "Despesas, balanço, gráficos e abastecimentos da sua cota.",
      },
    ],
  }),
  component: Financeiro,
});

const restante = (d: { valor_rateado_centavos: number; valor_pago_real_centavos: number }) =>
  Math.max(0, d.valor_rateado_centavos - d.valor_pago_real_centavos);

function Financeiro() {
  const { tab = "visao" } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow="Sua cota"
        title="Financeiro"
        description="Despesas, balanço entre cotistas, indicadores e abastecimentos."
      />
      <div className="px-4 sm:px-8">
        <Tabs
          value={tab}
          onChange={(v) => navigate({ search: { tab: v }, replace: true })}
          items={[
            { value: "visao", label: "Visão geral" },
            { value: "balanco", label: "Meu Balanço" },
            { value: "graficos", label: "Gráficos e médias" },
            { value: "abastecimentos", label: "Abastecimentos" },
          ]}
        />
      </div>
      <div className="px-4 py-5 sm:px-8 sm:py-6">
        {tab === "visao" && <Visao />}
        {tab === "balanco" && <Balanco />}
        {tab === "graficos" && <Graficos />}
        {tab === "abastecimentos" && <Abastecimentos />}
      </div>
    </div>
  );
}

/* ───────────────────────── Visão geral ───────────────────────── */

function Visao() {
  usePortalClock();
  const { isLoading } = useOverview();
  const { data: fin } = useFinanceiro();
  const { data: baixas } = useBaixas();
  const [alvo, setAlvo] = useState<AlvoComprovante | null>(null);
  const solicitadas = new Set(baixas?.ids ?? []);

  const mes = mesAtual();
  const doMes = useMemo(
    () => (fin?.despesas ?? []).filter((d) => String(d.data_emissao || "").slice(0, 7) === mes),
    [fin, mes],
  );
  const totalMes = doMes.reduce((a, d) => a + d.valor_rateado_centavos, 0);
  const pagoMes = doMes.reduce((a, d) => a + d.valor_pago_real_centavos, 0);
  const pendentes = useMemo(
    () =>
      (fin?.despesas ?? [])
        .filter((d) => !estaPago(d.status))
        .sort((a, b) =>
          String(a.data_vencimento || "9").localeCompare(String(b.data_vencimento || "9")),
        ),
    [fin],
  );
  const recentes = useMemo(
    () =>
      [...(fin?.despesas ?? [])]
        .sort((a, b) => String(b.data_emissao || "").localeCompare(String(a.data_emissao || "")))
        .slice(0, 5),
    [fin],
  );

  const meses = useMemo(() => ultimosMeses(6).reverse(), [mes]);
  const serie = useMemo(() => {
    const totais = new Map<string, number>(meses.map((m): [string, number] => [m, 0]));
    for (const d of fin?.despesas ?? []) {
      const m = String(d.data_emissao || "").slice(0, 7);
      if (totais.has(m)) totais.set(m, (totais.get(m) ?? 0) + d.valor_rateado_centavos);
    }
    return meses.map((m) => ({ mes: m, rotulo: mesLabel(m), total: totais.get(m) ?? 0 }));
  }, [fin, meses]);
  const totalAnterior = serie[serie.length - 2]?.total ?? 0;
  const variacao = totalAnterior > 0 ? ((totalMes - totalAnterior) / totalAnterior) * 100 : null;
  const pctPago = totalMes > 0 ? Math.min(100, (pagoMes / totalMes) * 100) : 0;
  const categorias = useMemo(() => {
    const porCategoria = new Map<string, number>();
    for (const d of doMes) {
      const nome = d.categoria_nome || "Outros";
      porCategoria.set(nome, (porCategoria.get(nome) ?? 0) + d.valor_rateado_centavos);
    }
    return [...porCategoria.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [doMes]);
  const maiorCategoria = categorias[0]?.[1] ?? 0;

  return (
    <div className="space-y-4">
      <section className="panel relative overflow-hidden p-5 sm:p-6">
        <div className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="eyebrow">Lançado em {mesLabel(mes, true)}</p>
            <p className="num mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
              {isLoading ? "…" : centavos(totalMes)}
            </p>
          </div>
          {variacao !== null && (
            <span
              className={`mt-1 flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${variacao <= 0 ? "bg-success/12 text-success" : "bg-destructive/15 text-destructive"}`}
            >
              {variacao <= 0 ? (
                <ArrowDownRight className="size-3.5" />
              ) : (
                <ArrowUpRight className="size-3.5" />
              )}
              {Math.abs(variacao).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% vs mês
              anterior
            </span>
          )}
        </div>
        <p className="relative mt-3 text-xs text-muted-foreground">
          {doMes.length} lançamento(s) rateados à sua cota
        </p>
      </section>

      <div className="grid grid-cols-2 gap-3 lg:gap-4">
        <div className="panel p-4 sm:p-5">
          <p className="eyebrow">Pago no mês</p>
          <p className="num mt-2 text-xl font-semibold text-success sm:text-2xl">
            {isLoading ? "…" : centavos(pagoMes)}
          </p>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full rounded-full bg-success" style={{ width: `${pctPago}%` }} />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {pctPago.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}% do lançado
          </p>
        </div>
        <div className="panel p-4 sm:p-5">
          <p className="eyebrow">Em aberto</p>
          <p
            className={`num mt-2 text-xl font-semibold sm:text-2xl ${Number(fin?.resumo.abertoCentavos) ? "text-warning" : "text-success"}`}
          >
            {isLoading ? "…" : centavos(fin?.resumo.abertoCentavos)}
          </p>
          <p className="mt-3 text-xs text-muted-foreground">
            {fin?.resumo.abertas ?? 0} pendência(s)
          </p>
        </div>
      </div>

      <section className="panel p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold">Lançamentos por mês</p>
          <span className="text-xs text-muted-foreground">últimos 6 meses</span>
        </div>
        <div className="mt-4 h-44">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={serie} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
              <XAxis
                dataKey="rotulo"
                tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: "var(--accent)" }}
                contentStyle={{
                  background: "var(--popover)",
                  border: "1px solid var(--border)",
                  borderRadius: 12,
                  fontSize: 12,
                  color: "var(--foreground)",
                }}
                formatter={(v) => centavos(v as number)}
              />
              <Bar dataKey="total" name="Lançado" radius={[8, 8, 8, 8]} barSize={26}>
                {serie.map((s) => (
                  <Cell key={s.mes} fill="var(--chart-1)" fillOpacity={s.mes === mes ? 1 : 0.25} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="panel p-5">
        <p className="text-sm font-semibold">Por categoria</p>
        <p className="mt-0.5 text-xs capitalize text-muted-foreground">{mesLabel(mes, true)}</p>
        {categorias.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">Sem lançamentos neste mês.</p>
        ) : (
          <ul className="mt-4 space-y-4">
            {categorias.map(([nome, valor]) => (
              <li key={nome}>
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="truncate">{nome}</span>
                  <span className="num shrink-0 font-semibold">{centavos(valor)}</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${(valor / maiorCategoria) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Pendentes */}
      <section className="panel overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="size-4 text-warning" />
            <h2 className="text-sm font-semibold">Despesas pendentes</h2>
          </div>
          <p className="text-xs text-muted-foreground">
            Anexe o comprovante para solicitar a baixa
          </p>
        </div>
        {isLoading ? (
          <div className="space-y-2 px-5 pb-5">
            <Skeleton className="h-14" />
            <Skeleton className="h-14" />
          </div>
        ) : pendentes.length === 0 ? (
          <Empty
            icon={CircleDollarSign}
            title="Nenhuma despesa pendente"
            text="Tudo em dia com a Share Brasil."
          />
        ) : (
          <ul className="divide-y divide-border border-t border-border">
            {pendentes.map((d) => {
              const dias = diasAte(d.data_vencimento);
              const solicitada = solicitadas.has(d.id);
              return (
                <li
                  key={d.id}
                  className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:px-5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {d.descricao_despesa || d.categoria_nome}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {d.categoria_nome} · {d.matricula_registro} · vencimento{" "}
                      {data(d.data_vencimento)}
                      {dias !== null && dias < 0 ? (
                        <span className="ml-1 font-semibold text-destructive">
                          · {Math.abs(dias)} dia(s) em atraso
                        </span>
                      ) : null}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <p className="num text-sm font-semibold">{centavos(restante(d))}</p>
                    {solicitada ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-sky/15 px-2.5 py-1 text-[11px] font-semibold text-sky">
                        <CheckCircle2 className="size-3" />
                        Enviado
                      </span>
                    ) : (
                      <SolicitarBaixa
                        id={d.id}
                        titulo={d.descricao_despesa || d.categoria_nome || "Despesa"}
                      />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Movimentações recentes */}
      <section className="panel overflow-hidden">
        <div className="flex items-center gap-2.5 px-5 py-4">
          <ListOrdered className="size-4 text-primary" />
          <h2 className="text-sm font-semibold">Movimentações recentes</h2>
        </div>
        <ListaLancamentos lista={recentes} vazio="Sem movimentações registradas." />
      </section>

      <ComprovanteDialog alvo={alvo} onClose={() => setAlvo(null)} />
    </div>
  );
}

function ListaLancamentos({ lista, vazio }: { lista: Despesa[]; vazio: string }) {
  if (!lista.length) return <Empty icon={Inbox} title={vazio} />;
  return (
    <>
      {/* Mobile */}
      <ul className="divide-y divide-border border-t border-border lg:hidden">
        {lista.map((d) => (
          <li key={d.id} className="flex items-center gap-3 px-4 py-3.5">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">
                {d.descricao_despesa || d.categoria_nome}
              </p>
              <p className="text-xs text-muted-foreground">
                {data(d.data_emissao)} · {d.categoria_nome}
              </p>
            </div>
            <div className="text-right">
              <p className="num text-sm font-semibold">{centavos(d.valor_rateado_centavos)}</p>
              <StatusBadge status={d.status} />
            </div>
          </li>
        ))}
      </ul>
      {/* Desktop */}
      <table className="hidden w-full text-sm lg:table">
        <thead className="border-t border-b border-border text-left text-xs text-muted-foreground">
          <tr>
            {["Data", "Descrição", "Categoria", "Aeronave", "Valor", "Status"].map((h) => (
              <th key={h} className="px-5 py-3 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {lista.map((d) => (
            <tr key={d.id} className="hover:bg-surface-2/50">
              <td className="num px-5 py-3">{data(d.data_emissao)}</td>
              <td className="max-w-64 truncate px-5 py-3 font-medium">
                {d.descricao_despesa || "—"}
              </td>
              <td className="px-5 py-3 text-muted-foreground">{d.categoria_nome || "—"}</td>
              <td className="px-5 py-3">{d.matricula_registro || "—"}</td>
              <td className="num px-5 py-3 font-semibold">{centavos(d.valor_rateado_centavos)}</td>
              <td className="px-5 py-3">
                <StatusBadge status={d.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

/* ───────────────────────── Meu Balanço ───────────────────────── */

function Balanco() {
  const [meses, setMeses] = useState<string[]>([mesAtual()]);
  const { data: balanco, isLoading, error } = useBalanco(meses);

  const lanc = useMemo(() => balanco?.lancamentos ?? [], [balanco]);
  const cotistas = balanco?.cotistas ?? [];
  const total = lanc.reduce((a, l) => a + l.valor_rateado_centavos, 0);
  const pago = lanc.reduce((a, l) => a + l.valor_pago_real_centavos, 0);
  const pctPagoBalanco = total > 0 ? Math.min(100, (pago / total) * 100) : 0;

  const porMes = useMemo(() => {
    const map = new Map<string, { mes: string; total: number; pago: number }>();
    for (const m of meses) map.set(m, { mes: m, total: 0, pago: 0 });
    for (const l of lanc) {
      const it = map.get(l.mes);
      if (it) {
        it.total += l.valor_rateado_centavos;
        it.pago += l.valor_pago_real_centavos;
      }
    }
    return [...map.values()].sort((a, b) => a.mes.localeCompare(b.mes));
  }, [lanc, meses]);

  if (error)
    return (
      <div className="panel">
        <Empty icon={Scale} title="Meu Balanço indisponível" text={mensagemErro(error)} />
      </div>
    );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <BookOpen className="size-4 text-primary" />
          Balanço de {meses.length} mês(es) entre cotistas da aeronave
        </div>
        <MonthPicker value={meses} onChange={setMeses} />
      </div>

      <section className="panel relative overflow-hidden p-5 sm:p-6">
        <div className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative">
          <p className="eyebrow">Total rateado · {meses.map((m) => mesLabel(m)).join(" · ")}</p>
          <p className="num mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
            {isLoading ? "…" : centavos(total)}
          </p>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-surface-2">
            <div
              className="h-full rounded-full bg-success"
              style={{ width: `${pctPagoBalanco}%` }}
            />
          </div>
          <div className="mt-2 flex flex-wrap justify-between gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span>
              Pago <span className="num font-semibold text-success">{centavos(pago)}</span>
            </span>
            <span>
              Em aberto{" "}
              <span className="num font-semibold text-foreground">
                {centavos(Math.max(0, total - pago))}
              </span>
            </span>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 lg:gap-4">
        <Stat
          label="Saldo em aberto"
          value={isLoading ? "…" : centavos(Math.max(0, total - pago))}
          tone={total - pago > 0 ? "warning" : "success"}
        />
        <Stat
          label="Lançamentos"
          value={isLoading ? "…" : lanc.length}
          hint={`${cotistas.length} cotistas na aeronave`}
        />
      </div>

      {/* Por mês */}
      {porMes.length > 1 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {porMes.map((m) => (
            <div key={m.mes} className="panel p-3.5">
              <p className="eyebrow capitalize">{mesLabel(m.mes)}</p>
              <p className="num mt-1.5 text-base font-semibold">{centavos(m.total)}</p>
              <p className="num mt-0.5 text-xs text-success">pago {centavos(m.pago)}</p>
            </div>
          ))}
        </div>
      )}

      {/* Lançamentos */}
      <section className="panel overflow-hidden">
        <div className="flex items-center gap-2.5 px-5 py-4">
          <ListOrdered className="size-4 text-primary" />
          <h2 className="text-sm font-semibold">Lançamentos</h2>
        </div>
        {isLoading ? (
          <div className="space-y-2 px-5 pb-5">
            <Skeleton className="h-12" />
            <Skeleton className="h-12" />
          </div>
        ) : lanc.length === 0 ? (
          <Empty icon={Inbox} title="Nenhum lançamento nos meses selecionados" />
        ) : (
          <>
            <ul className="divide-y divide-border border-t border-border xl:hidden">
              {lanc.map((l) => (
                <li key={l.id} className="px-4 py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {l.descricao_despesa || l.categoria_nome}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {data(l.data_emissao)} · {l.fornecedor || l.categoria_nome || "—"}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Pago por: {l.pago_por || "—"} · uso {pctTxt(l.percentual_uso)}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="num text-sm font-semibold">
                        {centavos(l.valor_rateado_centavos)}
                      </p>
                      <p className="num text-[11px] text-muted-foreground">
                        de {centavos(l.valor_total_centavos)}
                      </p>
                      <StatusBadge status={l.status} />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="hidden overflow-x-auto xl:block">
              <table className="w-full min-w-[1100px] text-sm">
                <thead className="sticky top-0 border-t border-b border-border bg-surface-2/70 text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                  <tr>
                    {[
                      "Data",
                      "Fornecedor",
                      "Descrição",
                      "Categoria",
                      "Pago por",
                      "% Uso",
                      "Valor total",
                      "Seu rateio",
                      "Pago",
                      "Status",
                    ].map((h) => (
                      <th key={h} className="whitespace-nowrap px-4 py-3 font-medium">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {lanc.map((l) => (
                    <tr key={l.id} className="hover:bg-surface-2/50">
                      <td className="num whitespace-nowrap px-4 py-3">{data(l.data_emissao)}</td>
                      <td className="max-w-40 truncate px-4 py-3">{l.fornecedor || "—"}</td>
                      <td className="max-w-56 truncate px-4 py-3 font-medium">
                        {l.descricao_despesa || "—"}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{l.categoria_nome || "—"}</td>
                      <td className="max-w-36 truncate px-4 py-3">
                        {l.pago_por || (l.pago_diretamente ? "Pagamento direto" : "—")}
                      </td>
                      <td className="num px-4 py-3">{pctTxt(l.percentual_uso)}</td>
                      <td className="num px-4 py-3 text-muted-foreground">
                        {centavos(l.valor_total_centavos)}
                      </td>
                      <td className="num px-4 py-3 font-semibold">
                        {centavos(l.valor_rateado_centavos)}
                      </td>
                      <td className="num px-4 py-3 text-success">
                        {centavos(l.valor_pago_real_centavos)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={l.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t border-border bg-surface-2/60 font-semibold">
                  <tr>
                    <td className="px-4 py-3" colSpan={6}>
                      Total do período
                    </td>
                    <td className="num px-4 py-3 text-muted-foreground">
                      {centavos(lanc.reduce((a, l) => a + l.valor_total_centavos, 0))}
                    </td>
                    <td className="num px-4 py-3">{centavos(total)}</td>
                    <td className="num px-4 py-3">{centavos(pago)}</td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Resumo Financeiro */}
      <section className="panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Wallet className="size-4 text-primary" />
            <h2 className="text-sm font-semibold">Resumo Financeiro</h2>
          </div>
          {(() => {
            const top = [...cotistas].sort((a, b) => b.pago_centavos - a.pago_centavos)[0];
            return top && top.pago_centavos > 0 ? (
              <span className="rounded-full bg-primary/15 px-3 py-1 text-xs text-primary">
                Quem mais pagou: <b>{top.nome}</b> ·{" "}
                <span className="num">{centavos(top.pago_centavos)}</span>
              </span>
            ) : null;
          })()}
        </div>
        {isLoading ? (
          <div className="space-y-2 px-5 pb-5">
            <Skeleton className="h-12" />
            <Skeleton className="h-12" />
          </div>
        ) : cotistas.length === 0 ? (
          <Empty icon={Wallet} title="Sem lançamentos nos meses selecionados" />
        ) : (
          <>
            <ul className="divide-y divide-border border-t border-border xl:hidden">
              {cotistas.map((c) => (
                <CotistaLinha key={c.cotista_id} c={c} totalGeral={total} mobile />
              ))}
            </ul>
            <table className="hidden w-full text-sm xl:table">
              <thead className="border-t border-b border-border text-left text-xs text-muted-foreground">
                <tr>
                  {["Cotista", "Participação", "Lançamentos", "Rateado", "Pago", "Percentual"].map(
                    (h) => (
                      <th key={h} className="px-5 py-3 font-medium">
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {cotistas.map((c) => (
                  <CotistaLinha key={c.cotista_id} c={c} totalGeral={total} />
                ))}
              </tbody>
              <tfoot className="border-t border-border bg-surface-2/60">
                <tr className="font-semibold">
                  <td className="px-5 py-3">Total</td>
                  <td />
                  <td className="num px-5 py-3">
                    {cotistas.reduce((a, c) => a + Number(c.lancamentos || 0), 0)}
                  </td>
                  <td className="num px-5 py-3">{centavos(total)}</td>
                  <td className="num px-5 py-3">{centavos(pago)}</td>
                  <td className="px-5 py-3">100%</td>
                </tr>
              </tfoot>
            </table>
          </>
        )}
      </section>
    </div>
  );
}

function CotistaLinha({
  c,
  totalGeral,
  mobile,
}: {
  c: {
    nome: string;
    eu: number;
    percentual_sociedade: number | null;
    lancamentos: number;
    total_centavos: number;
    pago_centavos: number;
  };
  totalGeral: number;
  mobile?: boolean;
}) {
  const pct = totalGeral > 0 ? (c.total_centavos / totalGeral) * 100 : 0;
  const cell = (v: ReactNode) => (mobile ? <>{v}</> : <td className="px-5 py-3">{v}</td>);
  const body = (
    <>
      {cell(
        <span className={mobile ? "text-sm font-medium" : "font-medium"}>
          {c.nome}
          {c.eu ? (
            <span className="ml-2 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary">
              você
            </span>
          ) : null}
        </span>,
      )}
      {cell(
        <span className="num text-xs text-muted-foreground">
          {c.percentual_sociedade != null
            ? `${Number(c.percentual_sociedade).toLocaleString("pt-BR")}%`
            : "—"}
        </span>,
      )}
      {cell(<span className="num">{c.lancamentos}</span>)}
      {cell(<span className="num font-semibold">{centavos(c.total_centavos)}</span>)}
      {cell(<span className="num text-success">{centavos(c.pago_centavos)}</span>)}
      {cell(
        <div className="flex items-center gap-2">
          <div className="h-1.5 w-24 overflow-hidden rounded-full bg-surface-2">
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${Math.min(100, pct)}%` }}
            />
          </div>
          <span className="num text-xs text-muted-foreground">
            {pct.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%
          </span>
        </div>,
      )}
    </>
  );
  return mobile ? (
    <li className="px-4 py-3.5">
      <div className="grid grid-cols-2 gap-x-3 gap-y-2">{body}</div>
    </li>
  ) : (
    <tr className="hover:bg-surface-2/50">{body}</tr>
  );
}

/* ───────────────────────── Gráficos e médias ───────────────────────── */

const VIAGEM = /viagem|voo|a[eé]reo|passagem|aeroportu|taxa/i;
const COMBUSTIVEL = /combust|querosene|abastec|avgas|jeta|avgas/i;
const ATALHOS_MESES = [
  { l: "Mês atual", n: 1 },
  { l: "Últimos 3", n: 3 },
  { l: "Últimos 6", n: 6 },
  { l: "12 meses", n: 12 },
];

function Graficos() {
  usePortalClock();
  const month = mesAtual();
  const meses12 = useMemo(() => ultimosMeses(12, `${month}-01`), [month]);
  const { data: balanco, isLoading, error } = useBalanco(meses12);
  const { data: abast } = useAbastecimentos(meses12);
  const [selecionados, setSelecionados] = useState<string[]>([mesAtual()]);
  const [mesesAbertos, setMesesAbertos] = useState(true);

  const lanc = useMemo(() => balanco?.lancamentos ?? [], [balanco]);

  const serie = useMemo(() => {
    const map = new Map<string, { mes: string; rateado: number; pago: number }>();
    for (const m of [...meses12].reverse()) map.set(m, { mes: m, rateado: 0, pago: 0 });
    for (const l of lanc) {
      const it = map.get(l.mes);
      if (it) {
        it.rateado += l.valor_rateado_centavos;
        it.pago += l.valor_pago_real_centavos;
      }
    }
    return [...map.values()].map((m) => ({ ...m, rotulo: mesLabel(m.mes) }));
  }, [lanc, meses12]);

  const sel = new Set(selecionados);
  const lancSel = lanc.filter((l) => sel.has(l.mes));

  const ranking = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of lancSel) {
      const k = l.categoria_nome || "Outros";
      map.set(k, (map.get(k) || 0) + l.valor_rateado_centavos);
    }
    return [...map.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([nome, valor]) => ({ nome, valor }));
  }, [lancSel]);

  const somaLanc = (ls: typeof lanc) => ls.reduce((a, l) => a + l.valor_rateado_centavos, 0);
  const lancViagem = lancSel.filter((l) =>
    VIAGEM.test(`${l.categoria_nome || ""} ${l.descricao_despesa || ""}`),
  );
  const lancComb = lancSel.filter((l) =>
    COMBUSTIVEL.test(`${l.categoria_nome || ""} ${l.descricao_despesa || ""}`),
  );
  const totalSel = somaLanc(lancSel);
  const ticketViagem = lancViagem.length ? somaLanc(lancViagem) / lancViagem.length : 0;
  const ticketComb = lancComb.length ? somaLanc(lancComb) / lancComb.length : 0;
  const mediaMensal = totalSel / selecionados.length;

  const anteriorDe = (m: string) => meses12[meses12.indexOf(m) + 1] ?? "";
  const mesesAnt = selecionados.map(anteriorDe).filter(Boolean);
  const lancAnt = lanc.filter((l) => mesesAnt.includes(l.mes));
  const totalAnt = somaLanc(lancAnt);
  const variacao = totalAnt > 0 ? ((totalSel - totalAnt) / totalAnt) * 100 : null;
  const rotuloSel =
    selecionados.length === 1
      ? mesLabel(selecionados[0] ?? "")
      : `${selecionados.length} meses somados`;
  const rotuloAnt =
    selecionados.length === 1
      ? mesesAnt[0]
        ? mesLabel(mesesAnt[0])
        : "mês anterior"
      : "meses anteriores";
  const abastSel = (abast?.abastecimentos ?? []).filter((a) =>
    sel.has(String(a.data || "").slice(0, 7)),
  );

  const toggleMes = (m: string) =>
    setSelecionados((v) =>
      v.includes(m) ? (v.length > 1 ? v.filter((x) => x !== m) : v) : [...v, m],
    );

  const tooltipStyle = {
    background: "var(--popover)",
    border: "1px solid var(--border)",
    borderRadius: 12,
    fontSize: 12,
    color: "var(--foreground)",
  };

  if (error)
    return (
      <div className="panel">
        <Empty icon={FileBarChart} title="Gráficos indisponíveis" text={mensagemErro(error)} />
      </div>
    );

  return (
    <div className="space-y-5">
      <section className="panel p-5">
        <button
          type="button"
          onClick={() => setMesesAbertos((v) => !v)}
          aria-expanded={mesesAbertos}
          className="flex w-full flex-wrap items-center justify-between gap-2 text-left"
        >
          <p className="eyebrow">Meses da análise</p>
          <span className="flex items-center gap-2 text-xs text-muted-foreground">
            {selecionados.length} selecionado(s) · últimos 12 meses da sua cota
            <ChevronDown
              className={`size-4 transition-transform ${mesesAbertos ? "rotate-180" : ""}`}
            />
          </span>
        </button>
        {!mesesAbertos && (
          <p className="mt-2 text-xs text-muted-foreground">
            {selecionados.length === 1
              ? mesLabel(selecionados[0] ?? "")
              : `${selecionados.length} meses somados`}
          </p>
        )}
        {mesesAbertos && (
          <>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {ATALHOS_MESES.map((a) => (
                <button
                  key={a.l}
                  type="button"
                  onClick={() => setSelecionados(ultimosMeses(a.n))}
                  className="rounded-full bg-surface-2 px-3 py-1.5 text-xs font-medium hover:text-primary"
                >
                  {a.l}
                </button>
              ))}
            </div>
            <div className="mt-3 grid grid-cols-4 gap-1.5 sm:grid-cols-6 lg:grid-cols-12">
              {[...meses12].reverse().map((m) => {
                const on = sel.has(m);
                return (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleMes(m)}
                    className={`rounded-lg px-1 py-2 text-xs font-medium capitalize transition-colors ${on ? "bg-primary/15 text-primary ring-1 ring-primary/40" : "bg-surface-2 text-muted-foreground hover:text-foreground"}`}
                  >
                    {mesLabel(m)}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* Comparação */}
      <section className="panel p-5">
        <div className="flex items-center justify-between">
          <p className="eyebrow">Comparativo mensal</p>
          {variacao !== null && (
            <span
              className={`flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${variacao <= 0 ? "bg-success/12 text-success" : "bg-destructive/15 text-destructive"}`}
            >
              {variacao <= 0 ? (
                <ArrowDownRight className="size-3.5" />
              ) : (
                <ArrowUpRight className="size-3.5" />
              )}
              {Math.abs(variacao).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%{" "}
              {variacao <= 0 ? "mais barato" : "mais caro"} que {rotuloAnt}
            </span>
          )}
        </div>
        <div className="mt-4 grid grid-cols-3 items-end gap-4">
          <div>
            <p className="eyebrow capitalize">{rotuloSel}</p>
            <p className="num mt-1 text-xl font-semibold sm:text-2xl">{centavos(totalSel)}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{lancSel.length} lançamentos</p>
          </div>
          <div className="hidden sm:block">
            <p className="eyebrow capitalize">
              {selecionados.length === 1
                ? mesesAnt[0]
                  ? mesLabel(mesesAnt[0])
                  : "—"
                : "Meses anteriores"}
            </p>
            <p className="num mt-1 text-xl font-semibold text-muted-foreground sm:text-2xl">
              {centavos(totalAnt)}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">{lancAnt.length} lançamentos</p>
          </div>
          <div className="justify-self-end text-right">
            <p className="eyebrow">Abastecimentos</p>
            <p className="num mt-1 text-xl font-semibold sm:text-2xl">{abastSel.length}</p>
            <p className="num mt-0.5 text-xs text-muted-foreground">
              {centavos(abastSel.reduce((a, b) => a + (b.valor_total_centavos ?? 0), 0))}
            </p>
          </div>
        </div>
      </section>

      {/* Indicadores */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <Stat
          label="Ticket médio · viagem"
          value={isLoading ? "…" : centavos(ticketViagem)}
          hint={`${lancViagem.length} lançamentos de viagem`}
        />
        <Stat
          label="Ticket médio · combustível"
          value={isLoading ? "…" : centavos(ticketComb)}
          hint={`${lancComb.length} lançamentos`}
        />
        <Stat
          label="Total do período"
          value={isLoading ? "…" : centavos(totalSel)}
          hint={`${selecionados.length} ${selecionados.length === 1 ? "mês" : "meses"} somados`}
        />
        <Stat
          label="Média mensal"
          value={isLoading ? "…" : centavos(mediaMensal)}
          hint="Rateado por mês selecionado"
        />
      </div>

      {/* Evolução */}
      <section className="panel p-5">
        <div className="mb-4 flex items-center gap-2.5">
          <TrendingUp className="size-4 text-primary" />
          <h2 className="text-sm font-semibold">Evolução de custos</h2>
        </div>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={serie} margin={{ top: 5, right: 8, bottom: 0, left: -8 }}>
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="rotulo"
                tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: number) => compactoCentavos(v).replace("R$", "")}
                width={52}
              />
              <Tooltip contentStyle={tooltipStyle} formatter={(v) => centavos(v as number)} />
              <Line
                type="monotone"
                dataKey="rateado"
                name="Rateado"
                stroke="var(--chart-1)"
                strokeWidth={2.5}
                dot={false}
                activeDot={{ r: 4 }}
              />
              <Line
                type="monotone"
                dataKey="pago"
                name="Pago"
                stroke="var(--chart-2)"
                strokeWidth={2}
                dot={false}
                strokeDasharray="5 4"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Ranking */}
      <section className="panel p-5">
        <div className="mb-4 flex items-center gap-2.5">
          <ListOrdered className="size-4 text-gold" />
          <h2 className="text-sm font-semibold">Ranking de custos por categoria</h2>
        </div>
        {ranking.length === 0 ? (
          <Empty icon={ListOrdered} title="Sem lançamentos nos últimos 12 meses" />
        ) : (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={ranking}
                layout="vertical"
                margin={{ top: 0, right: 16, bottom: 0, left: 8 }}
              >
                <CartesianGrid stroke="var(--border)" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => compactoCentavos(v).replace("R$", "")}
                />
                <YAxis
                  type="category"
                  dataKey="nome"
                  tick={{ fill: "var(--foreground)", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  width={130}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(v) => centavos(v as number)}
                  cursor={{ fill: "var(--accent)" }}
                />
                <Bar
                  dataKey="valor"
                  name="Total"
                  fill="var(--chart-1)"
                  radius={[0, 8, 8, 0]}
                  barSize={22}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>
    </div>
  );
}

/* ───────────────────────── Abastecimentos ───────────────────────── */

function Abastecimentos() {
  const [documento, setDocumento] = useState<string | null>(null);
  const [meses, setMeses] = useState<string[]>([mesAtual()]);
  const { data: res, isLoading, error } = useAbastecimentos(meses);
  const [alvo, setAlvo] = useState<AlvoComprovante | null>(null);
  const lista = res?.abastecimentos ?? [];

  function abrir(id: string, tipo: string) {
    setDocumento(`abastecimentos/${encodeURIComponent(id)}/arquivo/${encodeURIComponent(tipo)}`);
  }

  if (error)
    return (
      <div className="panel">
        <Empty icon={Fuel} title="Abastecimentos indisponíveis" text={mensagemErro(error)} />
      </div>
    );

  const total = lista.reduce((a, b) => a + (b.valor_total_centavos ?? 0), 0);
  const litros = lista.reduce((a, b) => a + Number(b.litros || 0), 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Lançamentos de abastecimento da sua cota</p>
        <MonthPicker value={meses} onChange={setMeses} count={18} />
      </div>

      <div className="grid grid-cols-3 gap-3 lg:gap-4">
        <Stat label="Abastecimentos" value={isLoading ? "…" : lista.length} />
        <Stat
          label="Litros"
          value={isLoading ? "…" : litros.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}
        />
        <Stat label="Total" value={isLoading ? "…" : centavos(total)} />
      </div>

      {isLoading ? (
        <div className="panel space-y-2 p-5">
          <Skeleton className="h-12" />
          <Skeleton className="h-12" />
          <Skeleton className="h-12" />
        </div>
      ) : lista.length === 0 ? (
        <div className="panel">
          <Empty icon={Fuel} title="Nenhum abastecimento no período" />
        </div>
      ) : (
        <>
          {/* Mobile */}
          <ul className="space-y-2 2xl:hidden">
            {lista.map((a) => (
              <AbastCard
                key={a.id}
                a={a}
                onComprovante={() =>
                  setAlvo({
                    tipo: "abastecimento",
                    id: a.id,
                    titulo: `Abastecimento ${a.local || ""} ${data(a.data)}`.trim(),
                    valor: centavos(a.valor_total_centavos),
                  })
                }
                onAbrir={abrir}
              />
            ))}
          </ul>
          {/* Desktop */}
          <div className="panel hidden 2xl:block">
            <table className="w-full table-fixed text-[11px]">
              <thead className="border-b border-border text-left text-[10px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="w-[8%] px-2 py-2.5 font-medium">Data</th>
                  <th className="w-[17%] px-2 py-2.5 font-medium">Fornecedor / aeronave</th>
                  <th className="w-[22%] px-2 py-2.5 font-medium">Voo de referência</th>
                  <th className="w-[10%] px-2 py-2.5 font-medium">Combustível</th>
                  <th className="w-[7%] px-2 py-2.5 font-medium">Litros</th>
                  <th className="w-[9%] px-2 py-2.5 font-medium">Valor</th>
                  <th className="w-[15%] px-2 py-2.5 font-medium">Documentos</th>
                  <th className="w-[12%] px-2 py-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {lista.map((a) => (
                  <tr key={a.id} className="hover:bg-surface-2/50">
                    <td className="num whitespace-nowrap px-2 py-2.5">{data(a.data)}</td>
                    <td className="px-2 py-2.5">
                      <p
                        className="truncate font-medium"
                        title={a.fornecedor || "Fornecedor não informado"}
                      >
                        {a.fornecedor || "—"}
                      </p>
                      <p className="mt-0.5 truncate text-[10px] text-muted-foreground">
                        {a.matricula_registro || "Aeronave —"}
                      </p>
                    </td>
                    <td className="break-words px-2 py-2.5 leading-4">
                      {a.voo_data ? (
                        <span>
                          {data(a.voo_data)} · {a.voo_origem} → {a.voo_destino}
                          {a.voo_numero ? ` · ${a.voo_numero}` : ""}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="break-words px-2 py-2.5">{a.tipo_combustivel || "—"}</td>
                    <td className="num whitespace-nowrap px-2 py-2.5">
                      {Number(a.litros || 0).toLocaleString("pt-BR")}
                    </td>
                    <td className="num whitespace-nowrap px-2 py-2.5 font-semibold">
                      {centavos(a.valor_total_centavos)}
                    </td>
                    <td className="px-2 py-2.5">
                      <Anexos a={a} onAbrir={abrir} />
                    </td>
                    <td className="px-2 py-2.5">
                      <AcaoAbast
                        a={a}
                        onComprovante={() =>
                          setAlvo({
                            tipo: "abastecimento",
                            id: a.id,
                            titulo: `Abastecimento ${a.local || ""} ${data(a.data)}`.trim(),
                            valor: centavos(a.valor_total_centavos),
                          })
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <DocumentoDialog path={documento} onClose={() => setDocumento(null)} />
      <ComprovanteDialog alvo={alvo} onClose={() => setAlvo(null)} />
    </div>
  );
}

type Abast = import("@/lib/portal-types").Abastecimento;

function Anexos({ a, onAbrir }: { a: Abast; onAbrir: (id: string, tipo: string) => void }) {
  const itens = [
    { tipo: "comanda", tem: a.tem_comanda, label: "Comanda" },
    { tipo: "nota", tem: a.tem_nota, label: "Nota fiscal" },
    { tipo: "boleto", tem: a.tem_boleto, label: "Boleto" },
  ];
  return (
    <div className="flex flex-wrap gap-1">
      {itens.map((i) =>
        i.tem ? (
          <button
            key={i.tipo}
            type="button"
            onClick={() => onAbrir(a.id, i.tipo)}
            className="inline-flex max-w-full items-center gap-1 rounded-md border border-border bg-background px-1.5 py-1 text-[10px] font-medium leading-none text-foreground/80 hover:bg-surface-2"
            title={`Abrir ${i.label}`}
            aria-label={`Abrir ${i.label}`}
          >
            {i.tipo === "comanda" ? <ClipboardList className="size-3 shrink-0 text-sky" /> : null}
            {i.tipo === "nota" ? <FileText className="size-3 shrink-0 text-destructive" /> : null}
            {i.tipo === "boleto" ? <Download className="size-3 shrink-0 text-warning" /> : null}
            {i.label}
          </button>
        ) : null,
      )}
    </div>
  );
}

function SolicitarBaixa({ id, titulo }: { id: string; titulo: string }) {
  const input = useRef<HTMLInputElement>(null);
  const { upload, enviando } = useUploadComprovante();
  async function enviar(arquivo: File) {
    try {
      await upload({ arquivo, tipo: "rateio", id });
      toast.success("Baixa solicitada", {
        description: `${titulo} aguarda conferência da Share Brasil.`,
      });
    } catch (e) {
      toast.error(e instanceof Error && !("code" in e) ? e.message : mensagemErro(e));
    }
  }

  return (
    <>
      <input
        ref={input}
        type="file"
        accept={COMPROVANTE_ACCEPT}
        className="hidden"
        onChange={(e) => {
          const arquivo = e.target.files?.[0];
          e.target.value = "";
          if (arquivo) void enviar(arquivo);
        }}
      />
      <button
        type="button"
        disabled={enviando}
        onClick={() => input.current?.click()}
        className="inline-flex h-7 items-center gap-1.5 rounded-lg bg-primary px-2.5 text-[11px] font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-70"
      >
        {enviando ? <Loader2 className="size-3 animate-spin" /> : <Upload className="size-3" />}
        {enviando ? "Enviando…" : "Solicitar baixa"}
      </button>
    </>
  );
}

function AcaoAbast({ a, onComprovante }: { a: Abast; onComprovante: () => void }) {
  const status = estaPago(
    String(a.status || "")
      .trim()
      .toUpperCase(),
  )
    ? "PAGO"
    : "PENDENTE";
  return (
    <div className="flex items-center gap-1.5 whitespace-nowrap">
      <StatusBadge status={status} />
      {status === "PENDENTE" &&
        (a.baixa_solicitada ? (
          <span
            className="grid size-7 shrink-0 place-items-center rounded-lg bg-success/10 text-success"
            title="Comprovante enviado; aguardando baixa"
            aria-label="Comprovante enviado; aguardando baixa"
          >
            <CheckCircle2 className="size-3.5" />
          </span>
        ) : (
          <button
            type="button"
            onClick={onComprovante}
            className="grid size-7 shrink-0 place-items-center rounded-lg border border-primary/25 bg-primary/10 text-primary transition hover:bg-primary/20"
            title="Enviar comprovante e solicitar baixa"
            aria-label="Enviar comprovante e solicitar baixa"
          >
            <Upload className="size-3.5" />
          </button>
        ))}
    </div>
  );
}

function AbastCard({
  a,
  onComprovante,
  onAbrir,
}: {
  a: Abast;
  onComprovante: () => void;
  onAbrir: (id: string, tipo: string) => void;
}) {
  return (
    <li className="panel space-y-2 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">
            {data(a.data)} · {a.fornecedor || "Fornecedor —"}
          </p>
          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
            {a.matricula_registro || "Aeronave —"}
          </p>
        </div>
        <AcaoAbast a={a} onComprovante={onComprovante} />
      </div>
      {a.voo_data ? (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Plane className="size-3.5 shrink-0 text-primary" />
          Voo {data(a.voo_data)} · {a.voo_origem} → {a.voo_destino}
          {a.voo_numero ? ` · ${a.voo_numero}` : ""}
        </p>
      ) : null}
      <div className="flex items-center gap-2 text-xs">
        <span className="text-muted-foreground">{a.tipo_combustivel || "—"}</span>
        <span className="num text-muted-foreground">
          {Number(a.litros || 0).toLocaleString("pt-BR")} L
        </span>
        <span className="num ml-auto text-sm font-semibold">
          {centavos(a.valor_total_centavos)}
        </span>
      </div>
      {a.local && <p className="text-xs text-muted-foreground">Local: {a.local}</p>}
      <Anexos a={a} onAbrir={onAbrir} />
    </li>
  );
}

function pctTxt(v: number | null | undefined) {
  return v == null ? "—" : `${Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
}
