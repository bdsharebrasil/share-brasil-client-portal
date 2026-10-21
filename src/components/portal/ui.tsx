import { useState, type ReactNode } from "react";
import { CalendarRange, Check, ChevronDown, type LucideIcon } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import hero from "@/assets/hero-aircraft.jpg";
import { imagemAeronave, mesLabel, ultimosMeses } from "@/lib/format";

export function PageHeader({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 px-4 pb-5 pt-6 sm:flex-row sm:items-end sm:justify-between sm:px-8 sm:pt-8">
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-1.5">{eyebrow}</p>}
        <h1 className="text-2xl font-semibold sm:text-3xl">{title}</h1>
        {description && <p className="mt-1.5 max-w-xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { value: T; label: string }[] }) {
  return (
    <div className="scroll-x -mx-4 px-4 sm:mx-0 sm:px-0">
      <div className="inline-flex gap-1 rounded-2xl border border-border bg-surface p-1">
        {items.map((it) => (
          <button
            key={it.value}
            onClick={() => onChange(it.value)}
            className={`whitespace-nowrap rounded-xl px-4 py-2 text-sm font-medium transition-colors ${
              value === it.value ? "bg-surface-2 text-foreground shadow-sm ring-1 ring-border" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {it.label}
          </button>
        ))}
      </div>
    </div>
  );
}

const STATUS: Record<string, { label: string; cls: string }> = {
  PAGO: { label: "Pago", cls: "bg-success/12 text-success" },
  REEMBOLSADO: { label: "Reembolsado", cls: "bg-success/12 text-success" },
  PAGO_DIRETAMENTE: { label: "Pago direto", cls: "bg-success/12 text-success" },
  EM_ABERTO: { label: "Em aberto", cls: "bg-warning/12 text-warning" },
  PENDENTE: { label: "Pendente", cls: "bg-warning/12 text-warning" },
  EM_ATRASO: { label: "Em atraso", cls: "bg-destructive/15 text-destructive" },
  VENCIDO: { label: "Vencido", cls: "bg-destructive/15 text-destructive" },
  ANALISE: { label: "Em conferência", cls: "bg-sky/15 text-sky" },
  APROVADA: { label: "Confirmado", cls: "bg-success/12 text-success" },
  REJEITADA: { label: "Recusado", cls: "bg-destructive/15 text-destructive" },
  REPROVADA: { label: "Recusado", cls: "bg-destructive/15 text-destructive" },
  CANCELADA: { label: "Cancelado", cls: "bg-muted text-muted-foreground" },
  ENCERRADA: { label: "Realizado", cls: "bg-muted text-muted-foreground" },
  EM_VOO: { label: "Em voo", cls: "bg-sky/15 text-sky" },
};

export function StatusBadge({ status }: { status: string | null | undefined }) {
  const key = String(status || "").toUpperCase();
  const s = STATUS[key] ?? { label: status ? String(status).replace(/_/g, " ").toLowerCase() : "—", cls: "bg-muted text-muted-foreground" };
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${s.cls}`}>{s.label}</span>;
}

export function Empty({ icon: Icon, title, text }: { icon: LucideIcon; title: string; text?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      <div className="grid size-11 place-items-center rounded-2xl bg-surface-2 text-muted-foreground">
        <Icon className="size-5" />
      </div>
      <p className="text-sm font-medium">{title}</p>
      {text && <p className="max-w-sm text-xs text-muted-foreground">{text}</p>}
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-surface-2 ${className}`} />;
}

export function Stat({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: ReactNode; tone?: "warning" | "success" | "default" }) {
  const toneCls = tone === "warning" ? "text-warning" : tone === "success" ? "text-success" : "text-foreground";
  return (
    <div className="panel p-4 sm:p-5">
      <p className="eyebrow">{label}</p>
      <p className={`num mt-2 text-xl font-semibold sm:text-2xl ${toneCls}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function AircraftImage({ url, alt, className = "" }: { url: unknown; alt: string; className?: string }) {
  const resolved = imagemAeronave(url);
  const [src, setSrc] = useState(resolved || hero);
  return <img src={src} alt={alt} onError={() => setSrc(hero)} className={`object-cover ${className}`} loading="lazy" />;
}

export function MonthPicker({ value, onChange, count = 24 }: { value: string[]; onChange: (v: string[]) => void; count?: number }) {
  const meses = ultimosMeses(count);
  const label =
    value.length === 1 ? mesLabel(value[0] ?? "", true) : value.length === 0 ? "Selecione" : `${value.length} meses selecionados`;
  const toggle = (m: string) => {
    if (value.includes(m)) {
      if (value.length > 1) onChange(value.filter((v) => v !== m));
    } else onChange([...value, m]);
  };
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button className="flex h-10 items-center gap-2 rounded-xl border border-border bg-surface px-3.5 text-sm font-medium capitalize hover:bg-surface-2">
          <CalendarRange className="size-4 text-muted-foreground" />
          {label}
          <ChevronDown className="size-4 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 rounded-2xl border-border bg-popover p-3">
        <div className="mb-2 flex gap-1.5">
          {[
            { l: "Mês atual", n: 1 },
            { l: "Trimestre", n: 3 },
            { l: "Semestre", n: 6 },
            { l: "12 meses", n: 12 },
          ].map((p) => (
            <button key={p.l} onClick={() => onChange(ultimosMeses(p.n))} className="flex-1 rounded-lg bg-surface-2 px-1 py-1.5 text-[11px] font-medium hover:text-primary">
              {p.l}
            </button>
          ))}
        </div>
        <div className="grid max-h-64 grid-cols-3 gap-1.5 overflow-y-auto">
          {meses.map((m) => {
            const on = value.includes(m);
            return (
              <button
                key={m}
                onClick={() => toggle(m)}
                className={`relative rounded-lg px-2 py-2 text-xs font-medium capitalize transition-colors ${on ? "bg-primary/15 text-primary ring-1 ring-primary/40" : "bg-surface-2 text-muted-foreground hover:text-foreground"}`}
              >
                {mesLabel(m)}
                {on && <Check className="absolute right-1 top-1 size-3" />}
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
