import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Download, FileText, RefreshCw } from "lucide-react";
import { DocumentoDialog } from "@/components/portal/DocumentoDialog";
import { Empty, PageHeader, Skeleton, StatusBadge } from "@/components/portal/ui";
import { useAbastecimentos } from "@/lib/queries";
import { useAeronaveSelecionada } from "@/lib/aeronave-selecionada";
import { hojeBrasilia } from "@/lib/clock";
import { data } from "@/lib/format";
import type { Abastecimento } from "@/lib/portal-types";

export const Route = createFileRoute("/_portal/documentos")({
  head: () => ({
    meta: [
      { title: "Documentos e relatórios · Portal Cliente Share Brasil" },
      { name: "description", content: "Documentos anexados aos abastecimentos da sua aeronave." },
    ],
  }),
  component: Documentos,
});

function mesesDoAno(ano: number) {
  return Array.from({ length: 12 }, (_, index) => `${ano}-${String(index + 1).padStart(2, "0")}`);
}

function Documentos() {
  const anoAtual = Number(hojeBrasilia().slice(0, 4));
  const [ano, setAno] = useState(anoAtual);
  const [documento, setDocumento] = useState<string | null>(null);
  const { aeronave } = useAeronaveSelecionada();
  const abastecimentos = useAbastecimentos(mesesDoAno(ano));
  const rows = (abastecimentos.data?.abastecimentos ?? []).filter(
    (item) => item.matricula_registro === aeronave?.matricula_registro,
  );

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow="Central de arquivos"
        title="Documentos e relatórios"
        description="Consulte notas fiscais, comandas e boletos anexados aos abastecimentos da aeronave selecionada."
        action={
          <Link
            to="/financeiro"
            search={{ tab: "abastecimentos" }}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2 text-sm font-medium hover:bg-surface-2"
          >
            <FileText className="size-4" /> Ver abastecimentos
          </Link>
        }
      />

      <section className="space-y-4 px-4 pb-8 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold">{aeronave?.matricula_registro ?? "Aeronave"}</p>
            <p className="text-xs text-muted-foreground">Documentos fornecidos pela Gestão</p>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">Ano</span>
            <select
              aria-label="Filtrar documentos por ano"
              value={ano}
              onChange={(event) => setAno(Number(event.target.value))}
              className="min-h-10 rounded-lg border border-border bg-background px-3"
            >
              {Array.from(
                { length: Math.max(5, anoAtual - 2020 + 1) },
                (_, index) => anoAtual - index,
              ).map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </label>
        </div>

        {abastecimentos.isLoading ? (
          <div className="space-y-3" role="status">
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
          </div>
        ) : abastecimentos.isError ? (
          <section className="panel flex flex-col items-center gap-3 p-8 text-center" role="alert">
            <p className="text-sm">Não foi possível carregar os documentos deste período.</p>
            <button
              type="button"
              onClick={() => void abastecimentos.refetch()}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-surface-2"
            >
              <RefreshCw className="size-4" /> Tentar novamente
            </button>
          </section>
        ) : !aeronave ? (
          <section className="panel">
            <Empty icon={FileText} title="Nenhuma aeronave selecionada" />
          </section>
        ) : rows.length ? (
          <div className="space-y-3">
            {rows.map((item) => (
              <DocumentoAbastecimento
                key={item.id}
                item={item}
                onOpen={(type) =>
                  setDocumento(
                    `abastecimentos/${encodeURIComponent(item.id)}/arquivo/${encodeURIComponent(type)}`,
                  )
                }
              />
            ))}
          </div>
        ) : (
          <section className="panel">
            <Empty
              icon={FileText}
              title="Nenhum documento disponível neste período"
              text={`Não encontramos anexos de abastecimento para ${aeronave.matricula_registro ?? "esta aeronave"} em ${ano}.`}
            />
          </section>
        )}

        <p className="text-xs leading-relaxed text-muted-foreground">
          Esta área exibe somente documentos já anexados aos abastecimentos. Documentos técnicos da
          aeronave e relatórios gerais ainda não são disponibilizados pelo endpoint de cliente do
          Worker.
        </p>
      </section>
      <DocumentoDialog path={documento} onClose={() => setDocumento(null)} />
    </div>
  );
}

function DocumentoAbastecimento({
  item,
  onOpen,
}: {
  item: Abastecimento;
  onOpen: (type: string) => void;
}) {
  const docs = [
    {
      type: "nota",
      label: item.numero_nf ? `Nota fiscal ${item.numero_nf}` : "Nota fiscal",
      present: item.tem_nota,
    },
    {
      type: "comanda",
      label: item.numero_comanda ? `Comanda ${item.numero_comanda}` : "Comanda",
      present: item.tem_comanda,
    },
    { type: "boleto", label: "Boleto", present: item.tem_boleto },
  ].filter((doc) => doc.present);
  const voo = [item.voo_origem, item.voo_destino].filter(Boolean).join(" → ");

  return (
    <article className="grid gap-3 rounded-xl border border-border bg-surface p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-semibold">
            {item.fornecedor || item.local || "Abastecimento"}
          </h2>
          <StatusBadge status={item.status} />
        </div>
        <p className="text-xs text-muted-foreground">
          {data(item.data)} · {item.tipo_combustivel || "Combustível não informado"}
          {voo ? ` · ${voo}` : ""}
          {item.voo_data ? ` · Voo em ${data(item.voo_data)}` : ""}
        </p>
      </div>
      <div className="flex flex-wrap gap-2" aria-label="Documentos do abastecimento">
        {docs.length ? (
          docs.map((doc) => (
            <button
              key={doc.type}
              type="button"
              onClick={() => onOpen(doc.type)}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs font-medium hover:border-primary/50 hover:bg-surface-2"
            >
              <Download className="size-3.5 text-primary" /> {doc.label}
            </button>
          ))
        ) : (
          <span className="text-xs text-muted-foreground">Sem anexos</span>
        )}
      </div>
    </article>
  );
}
