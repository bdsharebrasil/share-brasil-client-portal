import { createFileRoute } from "@tanstack/react-router";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { createPortal } from "react-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRightLeft,
  BookOpen,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Check,
  Clock,
  Loader2,
  MapPin,
  Minus,
  Plane,
  Plus,
  Users,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  Empty,
  PageHeader,
  Skeleton,
  StatusBadge,
  Tabs,
} from "@/components/portal/ui";
import {
  SearchableCombobox,
  type ComboboxItem,
} from "@/components/ui/searchable-combobox";
import { api, mensagemErro } from "@/lib/api";
import { data, hora, horaBrasilia, horas } from "@/lib/format";
import { useDiario, useDisponibilidade, useSolicitacoes } from "@/lib/queries";

type Tab = "agendar" | "historico" | "diario" | "simulador";

export const Route = createFileRoute("/_portal/agendamento")({
  validateSearch: (s: Record<string, unknown>): { tab?: Tab | undefined } => {
    const t = s["tab"];
    return {
      tab:
        t === "historico" ||
        t === "diario" ||
        t === "agendar" ||
        t === "simulador"
          ? t
          : undefined,
    };
  },
  head: () => ({
    meta: [
      { title: "Agendamento de voo · Portal Cliente Share Brasil" },
      {
        name: "description",
        content:
          "Agende voos da sua aeronave, acompanhe solicitações e consulte o diário de bordo.",
      },
      {
        property: "og:title",
        content: "Agendamento de voo · Portal Cliente Share Brasil",
      },
      {
        property: "og:description",
        content:
          "Agende voos da sua aeronave, acompanhe solicitações e consulte o diário de bordo.",
      },
    ],
  }),
  component: Agendamento,
});

function Agendamento() {
  const { tab = "agendar" } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <div className="animate-rise">
      {tab !== "simulador" && (
        <PageHeader
          eyebrow="Operações"
          title="Agendamento de voo"
          description="Solicite um voo, acompanhe o status e consulte seu diário de bordo."
        />
      )}
      <div
        className={`px-4 sm:px-8 ${tab === "simulador" ? "pt-5 sm:pt-7" : ""}`}
      >
        <Tabs
          value={tab}
          onChange={(v) => navigate({ search: { tab: v }, replace: true })}
          items={[
            { value: "agendar", label: "Agendar" },
            { value: "historico", label: "Minhas solicitações" },
            { value: "diario", label: "Diário de bordo" },
            { value: "simulador", label: "Simulador" },
          ]}
        />
      </div>
      <div className="px-4 py-5 sm:px-8 sm:py-6">
        {tab === "agendar" && (
          <NovoAgendamento
            onDone={() => navigate({ search: { tab: "historico" } })}
          />
        )}
        {tab === "historico" && <Historico />}
        {tab === "diario" && <DiarioBordo />}
        {tab === "simulador" && <SimuladorVoo />}
      </div>
    </div>
  );
}

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function AerodromoInput({
  label,
  value,
  selectedLabel,
  onChange,
}: {
  label: string;
  value: string;
  selectedLabel: string;
  onChange: (v: string, label: string) => void;
}) {
  const [q, setQ] = useState("");
  const { data: res, isLoading } = useQuery({
    queryKey: ["aerodromos", q],
    queryFn: () =>
      api<{ aerodromos: { id: string; nome: string; designativo_icao: string }[] }>(
        `aerodromos?q=${encodeURIComponent(q)}`,
      ),
    enabled: q.trim().length >= 2,
    staleTime: 60_000,
  });
  const items: ComboboxItem[] = (res?.aerodromos ?? []).map((a) => ({
    id: a.designativo_icao,
    label: `${a.designativo_icao} · ${a.nome}`,
    descricao: a.nome,
  }));
  return (
    <div className="relative">
      <label className="eyebrow mb-1.5 block">{label}</label>
      <SearchableCombobox
        items={items}
        value={value}
        selectedLabel={selectedLabel}
        onChange={onChange}
        onSearchChange={setQ}
        isLoading={isLoading && q.trim().length >= 2}
        placeholder="Selecione o aeródromo"
        searchPlaceholder="Buscar por ICAO ou nome..."
        emptyMessage={
          q.trim().length < 2
            ? "Digite ao menos 2 caracteres para buscar."
            : "Nenhum aeródromo encontrado."
        }
        loadingMessage="Buscando aeródromos na base..."
        icon={<MapPin className="size-4" />}
        clearable
      />
    </div>
  );
}

function Contador({
  label,
  icon: Icon,
  value,
  onChange,
  min,
  max,
}: {
  label: string;
  icon: typeof Users;
  value: number;
  onChange: (n: number) => void;
  min: number;
  max: number;
}) {
  return (
    <div>
      <label className="eyebrow mb-1.5 block">{label}</label>
      <div className="flex h-12 items-center justify-between rounded-xl border border-input bg-background/40 px-1.5">
        <button
          type="button"
          onClick={() => onChange(Math.max(min, value - 1))}
          className="grid size-9 place-items-center rounded-lg hover:bg-surface-2"
          aria-label="Diminuir"
        >
          <Minus className="size-4" />
        </button>
        <span className="num flex items-center gap-2 text-sm font-semibold">
          <Icon className="size-4 text-muted-foreground" />
          {value}
        </span>
        <button
          type="button"
          onClick={() => onChange(Math.min(max, value + 1))}
          className="grid size-9 place-items-center rounded-lg hover:bg-surface-2"
          aria-label="Aumentar"
        >
          <Plus className="size-4" />
        </button>
      </div>
    </div>
  );
}

function NovoAgendamento({ onDone }: { onDone: () => void }) {
  const hoje = new Date();
  const de = iso(hoje);
  const ate = iso(new Date(hoje.getTime() + 365 * 86_400_000));
  const { data: disp, isLoading } = useDisponibilidade(de, ate);
  const qc = useQueryClient();
  const [aeronave, setAeronave] = useState("");
  const [origem, setOrigem] = useState("");
  const [origemLabel, setOrigemLabel] = useState("");
  const [destino, setDestino] = useState("");
  const [destinoLabel, setDestinoLabel] = useState("");
  const [dia, setDia] = useState("");
  const [horario, setHorario] = useState("09:00");
  const [dias, setDias] = useState(1);
  const [pax, setPax] = useState(1);
  const [obs, setObs] = useState("");
  const [enviando, setEnviando] = useState(false);

  const aeronaveId = aeronave || disp?.aeronaves[0]?.id || "";
  const ocupados = useMemo(() => {
    const set = new Set<string>();
    for (const r of disp?.reservas ?? []) {
      if (r.aeronave_id !== aeronaveId) continue;
      const start = new Date(`${r.data_agendada.slice(0, 10)}T12:00:00`);
      for (let i = 0; i < (r.dias_duracao || 1); i++)
        set.add(iso(new Date(start.getTime() + i * 86_400_000)));
    }
    return set;
  }, [disp, aeronaveId]);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!aeronaveId || !dia || !origem || !destino) {
      toast.error("Selecione a aeronave, a origem, o destino e a data do voo.");
      return;
    }
    setEnviando(true);
    try {
      await api("solicitacoes", {
        method: "POST",
        body: JSON.stringify({
          aeronave_id: aeronaveId,
          origem: origem.trim(),
          destino: destino.trim(),
          data_agendada: dia,
          horario_previsto_agendamento: horario || null,
          dias_duracao: dias,
          numero_passageiros: pax,
          observacoes: obs.trim() || null,
        }),
      });
      toast.success("Solicitação enviada", {
        description: "A coordenação vai confirmar seu voo em breve.",
      });
      qc.invalidateQueries({ queryKey: ["solicitacoes"] });
      qc.invalidateQueries({ queryKey: ["overview"] });
      qc.invalidateQueries({ queryKey: ["disponibilidade"] });
      onDone();
    } catch (err) {
      toast.error(mensagemErro(err));
    } finally {
      setEnviando(false);
    }
  }

  if (isLoading) return <Skeleton className="h-96" />;
  if (!disp?.aeronaves.length)
    return (
      <div className="panel">
        <Empty
          icon={Plane}
          title="Nenhuma aeronave ativa disponível"
          text="Fale com a Share Brasil caso precise agendar um voo."
        />
      </div>
    );

  return (
    <form onSubmit={enviar} className="grid gap-4 lg:grid-cols-[1fr_340px] lg:gap-6">
      <div className="panel space-y-5 p-4 sm:p-6">
        {disp.aeronaves.length > 1 && (
          <div>
            <label className="eyebrow mb-1.5 block">Aeronave</label>
            <div className="flex flex-wrap gap-2">
              {disp.aeronaves.map((a) => (
                <button
                  type="button"
                  key={a.id}
                  onClick={() => setAeronave(a.id)}
                  className={`rounded-xl border px-4 py-2.5 text-left text-sm ${aeronaveId === a.id ? "border-primary bg-primary/10" : "border-border hover:bg-surface-2"}`}
                >
                  <span className="block font-semibold">{a.matricula_registro}</span>
                  <span className="text-xs text-muted-foreground">{a.modelo}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2 sm:gap-3">
          <AerodromoInput
            label="Origem"
            value={origem}
            selectedLabel={origemLabel}
            onChange={(value, label) => {
              setOrigem(value);
              setOrigemLabel(label);
            }}
          />
          <button
            type="button"
            onClick={() => {
              setOrigem(destino);
              setDestino(origem);
              setOrigemLabel(destinoLabel);
              setDestinoLabel(origemLabel);
            }}
            className="mb-1.5 grid size-9 place-items-center rounded-full border border-border text-muted-foreground hover:text-primary"
            aria-label="Inverter origem e destino"
          >
            <ArrowRightLeft className="size-4" />
          </button>
          <AerodromoInput
            label="Destino"
            value={destino}
            selectedLabel={destinoLabel}
            onChange={(value, label) => {
              setDestino(value);
              setDestinoLabel(label);
            }}
          />
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <label className="eyebrow">Data do voo</label>
            <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1">
                <span className="size-2 rounded-full bg-destructive/70" /> Ocupado
              </span>
              <span className="flex items-center gap-1">
                <span className="size-2 rounded-full bg-primary" /> Selecionado
              </span>
            </div>
          </div>
          <MobileDatePicker
            selected={dia}
            onSelect={setDia}
            minDate={de}
            maxDate={ate}
            occupied={ocupados}
          />
          <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
            <span>Escolha uma data a partir de hoje.</span>
            <span className="ml-auto">Ocupadas ficam desabilitadas.</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="col-span-2 sm:col-span-1">
            <label className="eyebrow mb-1.5 block">Horário previsto</label>
            <div className="flex h-12 items-center gap-2 rounded-xl border border-input bg-background/40 px-3.5 focus-within:border-primary">
              <Clock className="size-4 text-muted-foreground" />
              <input
                type="time"
                value={horario}
                onChange={(e) => setHorario(e.target.value)}
                className="w-full bg-transparent text-base font-semibold outline-none [color-scheme:dark] sm:text-sm"
              />
            </div>
          </div>
          <Contador
            label="Duração (dias)"
            icon={CalendarClock}
            value={dias}
            onChange={setDias}
            min={1}
            max={30}
          />
          <Contador
            label="Passageiros"
            icon={Users}
            value={pax}
            onChange={setPax}
            min={1}
            max={20}
          />
        </div>

        <div>
          <label className="eyebrow mb-1.5 block">Observações</label>
          <textarea
            value={obs}
            onChange={(e) => setObs(e.target.value)}
            rows={3}
            maxLength={800}
            placeholder="Escalas, preferências, bagagem…"
            className="w-full resize-none rounded-xl border border-input bg-background/40 px-3.5 py-3 text-base outline-none focus:border-primary sm:text-sm"
          />
        </div>
      </div>

      {/* Resumo */}
      <aside className="panel h-fit space-y-4 p-5 lg:sticky lg:top-6">
        <p className="eyebrow">Resumo da solicitação</p>
        <div className="flex items-center gap-3">
          <span className="font-display text-2xl font-semibold">{origem || "----"}</span>
          <div className="flex flex-1 items-center gap-1.5 text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            <Plane className="size-4 text-primary" />
            <span className="h-px flex-1 bg-border" />
          </div>
          <span className="font-display text-2xl font-semibold">{destino || "----"}</span>
        </div>
        <dl className="space-y-2.5 text-sm">
          {[
            ["Aeronave", disp.aeronaves.find((a) => a.id === aeronaveId)?.matricula_registro],
            ["Data", dia ? data(dia, { weekday: "long", day: "2-digit", month: "long" }) : "—"],
            ["Horário", horario || "—"],
            ["Duração", `${dias} dia(s)`],
            ["Passageiros", pax],
          ].map(([k, v]) => (
            <div key={String(k)} className="flex justify-between gap-4">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="text-right font-medium capitalize">{v}</dd>
            </div>
          ))}
        </dl>
        <button
          type="submit"
          disabled={enviando}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-60"
        >
          {enviando ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
          Solicitar voo
        </button>
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          A solicitação fica pendente até a confirmação da coordenação de voo da Share Brasil.
        </p>
      </aside>
    </form>
  );
}

function MobileDatePicker({
  selected,
  onSelect,
  minDate,
  maxDate,
  occupied,
}: {
  selected: string;
  onSelect: (value: string) => void;
  minDate: string;
  maxDate: string;
  occupied: Set<string>;
}) {
  const [month, setMonth] = useState(() => new Date(`${minDate}T12:00:00`));
  const first = new Date(month.getFullYear(), month.getMonth(), 1, 12),
    offset = (first.getDay() + 6) % 7;
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const title = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(first);
  const ym = `${first.getFullYear()}-${String(first.getMonth() + 1).padStart(2, "0")}`;
  return (
    <div className="rounded-2xl border border-border bg-background/30 p-3 sm:p-4">
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          aria-label="Mês anterior"
          disabled={ym <= minDate.slice(0, 7)}
          onClick={() => setMonth(new Date(first.getFullYear(), first.getMonth() - 1, 1, 12))}
          className="grid size-10 place-items-center rounded-xl border border-border disabled:opacity-30"
        >
          <ChevronLeft className="size-4" />
        </button>
        <div className="text-center">
          <p className="font-display text-base font-semibold capitalize">{title}</p>
          <p className="text-[11px] text-muted-foreground">Selecione o dia do voo</p>
        </div>
        <button
          type="button"
          aria-label="Próximo mês"
          disabled={ym >= maxDate.slice(0, 7)}
          onClick={() => setMonth(new Date(first.getFullYear(), first.getMonth() + 1, 1, 12))}
          className="grid size-10 place-items-center rounded-xl border border-border disabled:opacity-30"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1">
        {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((d) => (
          <span
            key={d}
            className="py-1 text-center text-[10px] font-semibold uppercase tracking-wide text-muted-foreground"
          >
            {d}
          </span>
        ))}
        {Array.from({ length: offset }, (_, i) => (
          <span key={`blank-${i}`} />
        ))}
        {Array.from({ length: days }, (_, i) => {
          const date = new Date(first.getFullYear(), first.getMonth(), i + 1, 12),
            key = iso(date),
            busy = occupied.has(key),
            blocked = key < minDate || key > maxDate || busy,
            active = key === selected;
          return (
            <button
              key={key}
              type="button"
              disabled={blocked}
              aria-pressed={active}
              onClick={() => onSelect(key)}
              className={`relative mx-auto grid aspect-square w-full max-w-12 place-items-center rounded-2xl text-sm font-semibold transition ${active ? "bg-primary text-primary-foreground shadow-lg" : blocked ? "text-muted-foreground/40" : "hover:bg-surface-2 active:scale-95"}`}
            >
              {i + 1}
              {busy && <span className="absolute bottom-1 size-1 rounded-full bg-destructive" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

type Airport = {
  id: string;
  label?: string;
  nome?: string;
  designativo_icao?: string;
  coordenadas?: string | null;
};

type AirportChoice = Airport & { code: string; name: string };

const simulationMoney = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  maximumFractionDigits: 0,
});

function simulationNumber(value: unknown): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  const raw = String(value ?? "").trim();
  const normalized = raw.includes(",")
    ? raw.replace(/\./g, "").replace(",", ".")
    : raw;
  const number = Number(normalized);
  return Number.isFinite(number) ? number : 0;
}

// Aceita pares decimais e coordenadas DMS. Nunca interpreta DMS como graus decimais.
function simulationCoordinates(value?: string | null): [number, number] | null {
  if (!value) return null;
  const raw = value.trim().toUpperCase();
  const dms = [
    ...raw.matchAll(
      /(\d{1,3})\s*[°º]\s*(\d{1,2})\s*['′]\s*(\d{1,2}(?:[.,]\d+)?)\s*["″]?\s*([NSWE])/g,
    ),
  ];
  const compact = [
    ...raw.matchAll(/\b(\d{2,3})(\d{2})(\d{2}(?:\.\d+)?)\s*([NSWE])\b/g),
  ];
  const matches = dms.length === 2 ? dms : compact;
  let lat: number | undefined;
  let lon: number | undefined;
  if (matches.length === 2) {
    for (const match of matches) {
      const degrees = Number(match[1]);
      const minutes = Number(match[2]);
      const seconds = Number(match[3]?.replace(",", "."));
      if (minutes >= 60 || seconds >= 60) return null;
      const hemisphere = match[4];
      const coordinate =
        (degrees + minutes / 60 + seconds / 3600) *
        (hemisphere === "S" || hemisphere === "W" ? -1 : 1);
      if (hemisphere === "N" || hemisphere === "S") lat = coordinate;
      else lon = coordinate;
    }
  } else {
    if (/[NSWE°º'′"″]/.test(raw)) return null;
    const numbers = raw.match(/[-+]?\d+(?:\.\d+)?/g)?.map(Number);
    if (numbers?.length !== 2) return null;
    [lat, lon] = numbers;
  }
  if (
    lat === undefined ||
    lon === undefined ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lon)
  )
    return null;
  return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? [lat, lon] : null;
}

function simulationDistance(a: [number, number], b: [number, number]): number {
  const rad = Math.PI / 180;
  const haversine =
    Math.sin(((b[0] - a[0]) * rad) / 2) ** 2 +
    Math.cos(a[0] * rad) *
      Math.cos(b[0] * rad) *
      Math.sin(((b[1] - a[1]) * rad) / 2) ** 2;
  return (
    3440.065 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, haversine))))
  );
}

function simulationDuration(hours: number): string {
  const minutes = Math.max(1, Math.round(hours * 60));
  return minutes < 60
    ? `${minutes} min`
    : `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")} min`;
}

// Regras do simulador original, mantidas apenas na camada de cálculo.
function simulationCost(
  hours: number,
  distance: number,
  burn: number,
  fuelPrice: number,
  weight: number,
  category: string,
): number {
  const tons =
    weight > 0
      ? weight / 1000
      : category === "JATO"
        ? 8
        : category === "TURBOELICE"
          ? 4
          : 1.5;
  const limits = [1, 2, 4, 6, 12, 24, 48, 100, 200, 300];
  const band = (values: number[]) => {
    const index = limits.findIndex((limit) => tons <= limit);
    return values[index < 0 ? values.length - 1 : index] ?? 0;
  };
  const crew = ((15_000 * 12) / 400) * hours;
  const maintenance =
    (category === "JATO" ? 2_400 : category === "TURBOELICE" ? 1_200 : 600) *
    hours;
  const fuel = hours * burn * fuelPrice;
  const navigation =
    band([
      49.91, 71.33, 111.5, 147.69, 295.75, 591.93, 1183.52, 2219.21, 4438.64,
      8440.09, 10268.96,
    ]) *
      Math.max(0.5, distance / 100) +
    2 *
      band([
        6.55, 9.65, 14.82, 23.64, 58.85, 118.21, 176.71, 236.06, 294.93, 369.13,
        594.32,
      ]);
  const airport =
    2 *
    band([
      180.18, 180.18, 218.74, 442.51, 576.34, 1309.08, 3359.24, 3976.47,
      6490.16, 10245.62, 17124.23,
    ]);
  return crew + 375 + maintenance + fuel + navigation + airport;
}

function useSimulationSearch(value: string) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value.trim()), 280);
    return () => window.clearTimeout(timer);
  }, [value]);
  return debounced;
}

function AirportCombobox({
  label,
  value,
  onChange,
  excludedCode,
}: {
  label: string;
  value: AirportChoice | null;
  onChange: (value: AirportChoice) => void;
  excludedCode?: string;
}) {
  const id = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [activeIndex, setActiveIndex] = useState(-1);
  const debounced = useSimulationSearch(search);
  const query = useQuery({
    queryKey: ["simulador-aerodromos", debounced],
    queryFn: () =>
      api<{ aerodromos: Airport[] }>(
        `aerodromos?q=${encodeURIComponent(debounced)}`,
      ),
    enabled: open && debounced.length >= 2,
    staleTime: 60_000,
    retry: 1,
  });
  const pendingSearch = search.trim() !== debounced;
  const choices = useMemo(() => {
    const unique = new Map<string, AirportChoice>();
    for (const airport of query.data?.aerodromos ?? []) {
      const code = (airport.designativo_icao || airport.id)
        .trim()
        .toUpperCase();
      if (code && code !== excludedCode && !unique.has(code)) {
        unique.set(code, {
          ...airport,
          code,
          name: airport.nome || airport.label || code,
        });
      }
    }
    return [...unique.values()];
  }, [query.data, excludedCode]);
  const loading =
    search.trim().length >= 2 && (pendingSearch || query.isFetching);
  const visibleChoices =
    search.trim().length >= 2 && !loading && !query.isError ? choices : [];
  const activeChoice = visibleChoices[activeIndex];

  useEffect(() => {
    setActiveIndex(-1);
  }, [search, query.data, excludedCode]);
  useEffect(() => {
    if (activeIndex >= 0)
      document
        .getElementById(`${id}-option-${activeIndex}`)
        ?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, id]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const frame = window.requestAnimationFrame(() => inputRef.current?.focus());
    return () => {
      window.cancelAnimationFrame(frame);
      document.body.style.overflow = previousOverflow;
      triggerRef.current?.focus({ preventScroll: true });
    };
  }, [open]);

  function choose(airport: AirportChoice) {
    onChange(airport);
    setOpen(false);
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="sv-airport-trigger"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? `${id}-dialog` : undefined}
        aria-label={`${label}: ${value ? `${value.code}, ${value.name}` : "selecionar aeroporto"}`}
        onClick={() => {
          setSearch("");
          setActiveIndex(-1);
          setOpen(true);
        }}
      >
        <span
          className={`sv-airport-icon ${label === "Destino" ? "sv-airport-icon--arrival" : ""}`}
        >
          <Plane size={20} aria-hidden="true" />
        </span>
        <span className="sv-airport-copy">
          <span className="sv-label">{label}</span>
          <span
            className={`sv-airport-code ${!value ? "sv-airport-code--empty" : ""}`}
          >
            {value?.code || "Selecionar aeroporto"}
          </span>
          <span className="sv-airport-name">
            {value?.name || "Busque pelo nome ou código"}
          </span>
        </span>
        <ChevronRight size={18} className="sv-muted" aria-hidden="true" />
      </button>

      {open &&
        createPortal(
          <div
            className="sv-root sv-overlay"
            onClick={(event) => {
              if (event.target === event.currentTarget) setOpen(false);
            }}
          >
            <div
              ref={dialogRef}
              id={`${id}-dialog`}
              role="dialog"
              aria-modal="true"
              aria-labelledby={`${id}-title`}
              className="sv-sheet"
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.preventDefault();
                  event.stopPropagation();
                  setOpen(false);
                }
                if (event.key === "Tab") {
                  const elements = [
                    ...(dialogRef.current?.querySelectorAll<HTMLElement>(
                      'button:not([disabled]), input:not([disabled]), [tabindex="0"]',
                    ) ?? []),
                  ];
                  const first = elements[0];
                  const last = elements[elements.length - 1];
                  if (event.shiftKey && document.activeElement === first) {
                    event.preventDefault();
                    last?.focus();
                  } else if (
                    !event.shiftKey &&
                    document.activeElement === last
                  ) {
                    event.preventDefault();
                    first?.focus();
                  }
                }
              }}
            >
              <div className="sv-sheet-grabber" aria-hidden="true" />
              <div className="sv-sheet-header">
                <div>
                  <p className="sv-kicker">Sua próxima rota</p>
                  <h3 id={`${id}-title`}>
                    {label === "Origem"
                      ? "De onde vamos sair?"
                      : "Para onde vamos?"}
                  </h3>
                </div>
                <button
                  type="button"
                  className="sv-icon-button"
                  aria-label="Fechar busca"
                  onClick={() => setOpen(false)}
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </div>
              <div className="sv-search-box">
                <Search size={20} aria-hidden="true" />
                <input
                  ref={inputRef}
                  id={`${id}-input`}
                  role="combobox"
                  aria-label={`Buscar aeroporto de ${label.toLowerCase()}`}
                  aria-autocomplete="list"
                  aria-expanded={true}
                  aria-controls={`${id}-list`}
                  aria-activedescendant={
                    activeChoice ? `${id}-option-${activeIndex}` : undefined
                  }
                  aria-describedby={`${id}-hint`}
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="search"
                  placeholder="Nome ou código do aeroporto"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                      event.preventDefault();
                      if (!visibleChoices.length) return;
                      setActiveIndex((current) =>
                        event.key === "ArrowDown"
                          ? (current + 1) % visibleChoices.length
                          : (current <= 0 ? visibleChoices.length : current) -
                            1,
                      );
                    }
                    if (event.key === "Enter") {
                      event.preventDefault();
                      if (activeChoice) choose(activeChoice);
                    }
                  }}
                />
                {search && (
                  <button
                    type="button"
                    className="sv-search-clear"
                    aria-label="Limpar busca"
                    onClick={() => {
                      setSearch("");
                      inputRef.current?.focus();
                    }}
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                )}
              </div>
              <p className="sv-sheet-hint" id={`${id}-hint`}>
                Busque por nome ou código ICAO.
              </p>
              <div className="sv-sheet-content">
                <div role="status" className="sv-search-status">
                  {search.trim().length < 2 ? (
                    <>
                      <MapPin size={28} aria-hidden="true" />
                      <p>Seu próximo destino começa aqui.</p>
                      <span>Digite pelo menos 2 caracteres.</span>
                    </>
                  ) : loading ? (
                    <>
                      <Loader2
                        className="sv-spin"
                        size={24}
                        aria-hidden="true"
                      />
                      <p>Buscando aeroportos…</p>
                    </>
                  ) : query.isError ? (
                    <>
                      <p>Não foi possível buscar agora.</p>
                      <button
                        type="button"
                        className="sv-text-button"
                        onClick={() => {
                          void query.refetch();
                        }}
                      >
                        Tentar novamente
                      </button>
                    </>
                  ) : !choices.length ? (
                    <>
                      <MapPin size={28} aria-hidden="true" />
                      <p>Nenhum aeroporto encontrado.</p>
                      <span>Tente outro nome ou código.</span>
                    </>
                  ) : (
                    <span className="sv-sr-only">
                      {choices.length} aeroportos encontrados.
                    </span>
                  )}
                </div>
                <div
                  id={`${id}-list`}
                  role="listbox"
                  aria-label={`Aeroportos de ${label.toLowerCase()}`}
                  aria-busy={loading}
                >
                  {visibleChoices.map((airport, index) => (
                    <div
                      key={airport.code}
                      id={`${id}-option-${index}`}
                      role="option"
                      aria-selected={value?.code === airport.code}
                      className={`sv-option ${activeIndex === index ? "sv-option--active" : ""}`}
                      onPointerMove={() => setActiveIndex(index)}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => choose(airport)}
                    >
                      <span className="sv-option-icon">
                        <MapPin size={19} aria-hidden="true" />
                      </span>
                      <span className="sv-option-copy">
                        <strong>{airport.code}</strong>
                        <span>{airport.name}</span>
                      </span>
                      {value?.code === airport.code ? (
                        <Check size={20} aria-hidden="true" />
                      ) : (
                        <ChevronRight
                          size={17}
                          className="sv-muted"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

function SimuladorVoo() {
  const [period] = useState(() => ({
    de: iso(new Date()),
    ate: iso(new Date(Date.now() + 365 * 86_400_000)),
  }));
  const availability = useDisponibilidade(period.de, period.ate);
  const aircraft = availability.data?.aeronaves[0];
  const [origin, setOrigin] = useState<AirportChoice | null>(null);
  const [destination, setDestination] = useState<AirportChoice | null>(null);
  const fuelType = aircraft?.tipo_aeronave === "PISTAO" ? "AVGAS" : "JET";
  const hasRoute = Boolean(
    origin && destination && origin.code !== destination.code,
  );
  const fuelQuery = useQuery({
    queryKey: ["simulador-combustivel", origin?.code, fuelType],
    queryFn: () =>
      api<{ preco_medio: number | null }>(
        `simulador/combustivel?icao=${encodeURIComponent(origin!.code)}&tipo=${fuelType}`,
      ),
    enabled: hasRoute && Boolean(aircraft),
    staleTime: 5 * 60_000,
    retry: 1,
  });
  const coordinatesA = simulationCoordinates(origin?.coordenadas);
  const coordinatesB = simulationCoordinates(destination?.coordenadas);
  const distance =
    coordinatesA && coordinatesB
      ? simulationDistance(coordinatesA, coordinatesB)
      : 0;
  const speed =
    simulationNumber(aircraft?.velocidade_cruzeiro_kt) ||
    simulationNumber(aircraft?.velocidade_cruzeiro);
  const burn = simulationNumber(aircraft?.consumo_combustivel);
  const price = simulationNumber(fuelQuery.data?.preco_medio);
  const hours = speed > 0 ? distance / speed : 0;
  const waiting =
    hasRoute &&
    (availability.isLoading || (!fuelQuery.data && fuelQuery.isFetching));
  const ready =
    hasRoute &&
    !availability.isError &&
    !fuelQuery.isError &&
    !waiting &&
    Boolean(aircraft) &&
    distance > 0 &&
    speed > 0 &&
    burn > 0 &&
    price > 0;
  const total = ready
    ? simulationCost(
        hours,
        distance,
        burn,
        price,
        simulationNumber(aircraft?.peso_maximo_decolagem),
        aircraft?.tipo_aeronave || "PISTAO",
      )
    : 0;
  const resultKey = `${origin?.code ?? ""}-${destination?.code ?? ""}-${ready ? total : waiting ? "loading" : "idle"}`;

  return (
    <section className="sv-root sv-shell" aria-labelledby="sv-title">
      <style>{SIMULATOR_STYLES}</style>
      <div className="sv-intro">
        <h2 id="sv-title">
          Cada destino.
          <br />
          <span>Uma possibilidade.</span>
        </h2>
        <p>Escolha sua rota. Descubra o valor do seu voo.</p>
      </div>
      <div className="sv-layout">
        <div className="sv-route-column">
          <div className="sv-card sv-route-card">
            <div className="sv-card-heading">
              <h3>Sua rota</h3>
              <span>Somente ida</span>
            </div>
            <AirportCombobox
              label="Origem"
              value={origin}
              onChange={setOrigin}
              excludedCode={destination?.code}
            />
            <div className="sv-swap-row">
              <span />
              <button
                type="button"
                className="sv-swap"
                aria-label="Inverter origem e destino"
                disabled={!origin && !destination}
                onClick={() => {
                  setOrigin(destination);
                  setDestination(origin);
                }}
              >
                <ArrowRightLeft size={17} aria-hidden="true" />
              </button>
              <span />
            </div>
            <AirportCombobox
              label="Destino"
              value={destination}
              onChange={setDestination}
              excludedCode={origin?.code}
            />
            {(origin || destination) && (
              <button
                type="button"
                className="sv-reset"
                onClick={() => {
                  setOrigin(null);
                  setDestination(null);
                }}
              >
                Limpar rota
              </button>
            )}
          </div>
          <div className="sv-aircraft" role="status">
            <span className="sv-aircraft-symbol">
              <Plane size={21} aria-hidden="true" />
            </span>
            {availability.isLoading ? (
              <span>Preparando sua experiência…</span>
            ) : availability.isError ? (
              <span>
                Não foi possível carregar sua aeronave.{" "}
                <button
                  type="button"
                  className="sv-text-button"
                  onClick={() => {
                    void availability.refetch();
                  }}
                >
                  Tentar novamente
                </button>
              </span>
            ) : aircraft ? (
              <div>
                <span>Sua aeronave</span>
                <strong>
                  {aircraft.modelo || aircraft.matricula_registro}
                  {aircraft.modelo && aircraft.matricula_registro
                    ? ` · ${aircraft.matricula_registro}`
                    : ""}
                </strong>
              </div>
            ) : (
              <span>Nenhuma aeronave disponível para simular.</span>
            )}
          </div>
        </div>
        <div
          className={`sv-result ${ready ? "sv-result--ready" : ""}`}
          aria-busy={waiting}
        >
          <div className="sv-result-glow" aria-hidden="true" />
          <div className="sv-result-content" key={resultKey}>
            <div className="sv-result-top">
              <span className="sv-result-kicker">
                {ready ? "Seu voo, em um olhar" : "Sua próxima experiência"}
              </span>
              <Plane size={21} aria-hidden="true" />
            </div>
            <div className="sv-route-visual" aria-hidden="true">
              <span className="sv-visual-code">{origin?.code || "ORIGEM"}</span>
              <div className="sv-flight-line">
                <span />
                <div>
                  <Plane size={21} />
                </div>
                <span />
              </div>
              <span className="sv-visual-code">
                {destination?.code || "DESTINO"}
              </span>
            </div>
            <div
              className="sv-result-body"
              role="status"
              aria-live="polite"
              aria-atomic="true"
            >
              {ready ? (
                <>
                  <p className="sv-result-label">Total estimado</p>
                  <p className="sv-total">{simulationMoney.format(total)}</p>
                  <span className="sv-result-subtitle">Seu voo de ida</span>
                  <dl className="sv-metrics">
                    <div>
                      <dt>
                        <Clock size={15} aria-hidden="true" />
                        Tempo de voo
                      </dt>
                      <dd>{simulationDuration(hours)}</dd>
                    </div>
                    <div>
                      <dt>
                        <MapPin size={15} aria-hidden="true" />
                        Distância
                      </dt>
                      <dd>
                        {Math.max(1, Math.round(distance))} <small>NM</small>
                      </dd>
                    </div>
                  </dl>
                </>
              ) : waiting ? (
                <div className="sv-result-state">
                  <Loader2 className="sv-spin" size={28} aria-hidden="true" />
                  <h3>Preparando seu voo.</h3>
                  <p>Sua simulação está a caminho.</p>
                </div>
              ) : hasRoute ? (
                <div className="sv-result-state">
                  <h3>Vamos tentar novamente?</h3>
                  <p>Não foi possível concluir esta simulação.</p>
                  {fuelQuery.isError && (
                    <button
                      type="button"
                      className="sv-retry"
                      onClick={() => {
                        void fuelQuery.refetch();
                      }}
                    >
                      Tentar novamente
                    </button>
                  )}
                  {!fuelQuery.isError && !availability.isError && (
                    <p>Escolha outra rota ou fale com a coordenação.</p>
                  )}
                </div>
              ) : (
                <div className="sv-result-state">
                  <span className="sv-empty-orbit" aria-hidden="true">
                    <Plane size={30} />
                  </span>
                  <h3>
                    O próximo destino
                    <br />é você quem escolhe.
                  </h3>
                  <p>
                    {origin
                      ? "Agora, escolha seu destino."
                      : destination
                        ? "Agora, escolha sua origem."
                        : "Selecione origem e destino para simular."}
                  </p>
                </div>
              )}
            </div>
            <div className="sv-result-footer">
              <span className={`sv-dot ${ready ? "sv-dot--ready" : ""}`} />
              {ready
                ? "Simulação concluída"
                : waiting
                  ? "Calculando sua rota"
                  : "Feito para o seu próximo voo"}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const SIMULATOR_STYLES = `
.sv-root{--sv-blue:#0069e8;--sv-ink:#172130;--sv-sub:#647080;--sv-line:#e7eaf0;--sv-bg:#f5f6f8;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Display","Segoe UI",sans-serif;color:var(--sv-ink);font-size:16px;line-height:1.5;letter-spacing:-.018em;-webkit-font-smoothing:antialiased;color-scheme:light}
.sv-root *{box-sizing:border-box}.sv-root button,.sv-root input{font:inherit;letter-spacing:inherit}.sv-root button{cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}.sv-root button:disabled{cursor:default;opacity:.35}.sv-root button:focus-visible,.sv-root input:focus-visible{outline:3px solid #087cff;outline-offset:4px}.sv-root p,.sv-root h2,.sv-root h3,.sv-root dl,.sv-root dd{margin:0}.sv-root svg{flex-shrink:0}.sv-root button{border:0}.sv-root button:active:not(:disabled){transform:scale(.975)}.sv-root button{transition:transform .2s ease,background .2s ease,box-shadow .2s ease}.sv-muted{color:#98a0ac}.sv-sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
.sv-shell{isolation:isolate;background:#0d1c31;border:1px solid rgba(111,116,121,1);border-radius:25px;padding:24px 18px 28px;max-width:1180px;margin:0 auto;overflow:hidden}.sv-header{display:flex;align-items:center;gap:10px}.sv-brand-mark{display:grid;place-items:center;width:38px;height:38px;background:#172638;color:#fff;border-radius:13px}.sv-brand{font-size:11px;font-weight:750;letter-spacing:.14em;line-height:1.6}.sv-brand>span{display:block;font-size:10px;font-weight:450;letter-spacing:.02em;color:var(--sv-sub)}.sv-edition{margin-left:auto;font-size:11px;font-weight:600;color:#52657e;border:1px solid #d9e2ef;background:#ffffff80;border-radius:30px;padding:6px 12px}
.sv-intro{padding:37px 2px 27px}.sv-kicker{text-transform:uppercase;color:var(--sv-blue);letter-spacing:.16em;font-size:10px;font-weight:700}.sv-intro h2{font-size:34px;line-height:1.08;letter-spacing:-.055em;font-weight:650;margin-top:-43px;padding:0;color:rgba(213,222,236,1)}.sv-intro h2>span{color:#7a8595}.sv-intro>p:last-child{max-width:275px;margin-top:14px;font-size:14px;line-height:1.6;color:var(--sv-sub)}.sv-layout{display:grid;gap:18px}.sv-route-column{min-width:0}.sv-card{border:1px solid #fff;border-radius:24px;background:#fff;box-shadow:0 8px 40px #1d355008,0 1px 3px #1d355004}.sv-route-card{padding:20px 16px 14px;background:rgba(3,8,16,.8);color:rgba(230,233,236,1);border-color:rgba(82,104,105,1);box-shadow:0 8px 17px 0 rgba(29,53,80,.03)}.sv-card-heading{display:flex;justify-content:space-between;align-items:center;margin-bottom:15px;padding:0 2px}.sv-card-heading h3{font-size:17px;font-weight:650;letter-spacing:-.035em}.sv-card-heading>span{font-size:10px;color:#5e6979;background:#f2f4f7;padding:5px 9px;border-radius:20px}
.sv-airport-trigger{display:flex;align-items:center;text-align:left;gap:12px;width:100%;min-height:96px;padding:14px 11px;border:1px solid var(--sv-line)!important;border-radius:18px;background:rgba(170,180,189,1);color:var(--sv-ink)}.sv-airport-trigger:hover{background:#f3f7ff;border-color:#bed4f3!important}.sv-airport-icon{display:grid;place-items:center;height:42px;width:42px;border-radius:14px;background:rgba(26,28,39,1);color:var(--sv-blue);flex-shrink:0}.sv-airport-icon>svg{transform:rotate(-22deg)}.sv-airport-icon--arrival>svg{transform:rotate(22deg)}.sv-airport-copy{display:block;min-width:0;flex:1}.sv-label{display:block;font-size:11px;color:#697687;font-weight:500;margin-bottom:2px}.sv-airport-code{display:block;font-size:24px;line-height:1.25;letter-spacing:-.045em;font-weight:650}.sv-airport-code--empty{font-size:16px;font-weight:550;letter-spacing:-.025em}.sv-airport-name{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;color:var(--sv-sub);margin-top:3px}.sv-swap-row{display:flex;align-items:center;gap:12px;margin:6px 12px;height:44px;color:rgba(240,245,252,1)}.sv-swap-row>span{height:1px;background:#edf0f4;flex:1}.sv-swap{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:rgba(252,254,255,1);color:#59708c}.sv-swap>svg{transform:rotate(90deg);color:rgba(0,0,0,1)}.sv-swap:hover{background:#dceaff;color:var(--sv-blue)}.sv-reset{display:block;min-height:44px;margin:8px auto -5px;padding:8px 15px;color:#6c7a8d;background:transparent;font-size:12px!important}.sv-aircraft{min-height:72px;display:flex;align-items:center;gap:12px;padding:16px 9px 0;color:var(--sv-sub);font-size:12px}.sv-aircraft-symbol{color:#8b9cb1;display:grid;place-items:center;width:35px;flex-shrink:0}.sv-aircraft>div{min-width:0}.sv-aircraft>div>span{display:block;font-size:10px;color:#758295}.sv-aircraft strong{display:block;font-size:12px;font-weight:550;color:#4c5d73;overflow-wrap:anywhere}.sv-text-button{min-height:44px;background:transparent;color:var(--sv-blue);padding:6px 10px;font-size:13px!important;font-weight:600!important}
.sv-result{position:relative;min-width:0;overflow:hidden;background:linear-gradient(145deg,#14263f,#0b182c 65%,#102540);border:1px solid #253650;border-radius:26px;color:#fff;box-shadow:0 16px 35px #091a3020;min-height:345px}.sv-result-glow{position:absolute;pointer-events:none;width:370px;height:370px;border-radius:50%;right:-190px;top:-180px;background:radial-gradient(circle,#4d92ff28,transparent 70%)}.sv-result-content{position:relative;padding:23px 21px 17px;border:1px solid rgba(140,155,154,.75);background:#030810;animation:sv-content-in .48s cubic-bezier(.2,.8,.2,1)}.sv-result-top{display:flex;align-items:center;justify-content:space-between;color:#c3d4e8}.sv-result-top>svg{color:#8caed4}.sv-result-kicker{font-size:10px;letter-spacing:.12em;text-transform:uppercase;font-weight:600}.sv-route-visual{display:flex;align-items:center;gap:13px;padding:28px 0 24px}.sv-visual-code{font-size:12px;letter-spacing:.035em;font-weight:650;color:#e0eafb}.sv-flight-line{display:flex;align-items:center;flex:1;gap:7px;min-width:35px}.sv-flight-line>span{height:1px;flex:1;background:linear-gradient(90deg,#5d7da541,#799ecb);position:relative}.sv-flight-line>span:first-child:before,.sv-flight-line>span:last-child:after{content:"";position:absolute;width:4px;height:4px;border:1px solid #a0bddb;border-radius:50%;top:-1.5px;background:#162941}.sv-flight-line>span:first-child:before{left:0}.sv-flight-line>span:last-child:after{right:0}.sv-flight-line>div{color:#a0ccff}.sv-flight-line>div>svg{transform:rotate(45deg)}.sv-result-body{min-height:200px}.sv-result-label{font-size:12px;color:#a8bbd4}.sv-total{margin-top:7px!important;font-size:clamp(30px,8.5vw,45px);line-height:1.15;font-weight:600;letter-spacing:-.055em;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}.sv-result-subtitle{display:block;margin-top:7px;color:#8096b2;font-size:11px}.sv-metrics{display:grid;grid-template-columns:1fr 1fr;gap:18px;padding:24px 0 23px}.sv-metrics>div+div{border-left:1px solid #ffffff16;padding-left:21px}.sv-metrics dt{display:flex;align-items:center;gap:6px;color:#91a8c3;font-size:10px}.sv-metrics dd{margin-top:7px;font-size:19px;font-weight:550;letter-spacing:-.03em}.sv-metrics small{font-size:12px;font-weight:450;color:#91a8c3}.sv-result-footer{border-top:1px solid #ffffff12;padding-top:14px;font-size:10px;color:#8da3bf;display:flex;align-items:center;gap:7px}.sv-dot{height:5px;width:5px;border-radius:50%;background:#6381a5}.sv-dot--ready{background:#73dab5;box-shadow:0 0 9px #73dab52b}.sv-result-state{padding:0 0 24px;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;min-height:200px}.sv-result-state h3{font-size:24px;line-height:1.17;font-weight:500;letter-spacing:-.035em;margin-top:13px}.sv-result-state p{font-size:12px;line-height:1.6;color:#8ea5c0;margin-top:10px}.sv-empty-orbit{display:grid;place-items:center;width:52px;height:52px;border-radius:18px;border:1px solid #ffffff1c;background:#ffffff06;color:#96bbe6}.sv-empty-orbit>svg{transform:rotate(-15deg)}.sv-retry{min-height:44px;border-radius:12px;background:#ffffff12;color:#dcecff;font-size:12px!important;margin-top:15px;padding:10px 16px}
.sv-overlay{position:fixed;inset:0;z-index:1000;background:#0d172b66;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);display:flex;align-items:flex-end;justify-content:center;animation:sv-fade-in .18s ease;padding-top:max(12px,env(safe-area-inset-top));overscroll-behavior:contain}.sv-sheet{width:100%;max-height:90vh;max-height:90dvh;display:flex;flex-direction:column;background:#dfdff6;border:1px solid #ffffffcc;border-radius:28px 28px 0 0;box-shadow:0 -20px 90px #07142b24;padding:10px 20px max(20px,env(safe-area-inset-bottom));animation:sv-sheet-in .38s cubic-bezier(.16,1,.3,1);overflow:hidden}.sv-sheet-grabber{width:36px;height:5px;border-radius:9px;background:#d3d8e0;margin:0 auto 21px;flex-shrink:0}.sv-sheet-header{display:flex;align-items:center;gap:12px;justify-content:space-between;margin-bottom:22px}.sv-sheet-header h3{font-size:24px;font-weight:650;line-height:1.2;letter-spacing:-.045em;margin-top:5px}.sv-icon-button{display:grid;place-items:center;min-width:44px;min-height:44px;border-radius:50%;background:#eef0f5;color:#697487}.sv-icon-button[aria-label="Fechar busca"]{background:rgba(171,191,224,1)}.sv-search-box{display:flex;align-items:center;gap:11px;padding:0 13px;border-radius:15px;background:#eef1f6;color:#8995a6;min-height:54px;flex-shrink:0;border:1px solid transparent}.sv-search-box:focus-within{border-color:#89b3ff;background:#f2f6ff;box-shadow:0 0 0 3px #0069e80d}.sv-search-box input{min-width:0;width:100%;height:52px;outline:none!important;border:0;background:transparent;color:#182537;font-size:16px}.sv-search-box input::placeholder{color:#8a96a6;font-size:14px}.sv-search-clear{min-width:44px;min-height:44px;display:grid;place-items:center;color:#8792a3;background:transparent;margin-right:-10px}.sv-sheet-hint{margin:10px 2px 14px!important;font-size:11px;color:#8490a0}.sv-sheet-content{overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;min-height:180px;padding-bottom:8px}.sv-search-status:has(>.sv-sr-only){height:0;padding:0}.sv-search-status:not(:has(>.sv-sr-only)){min-height:185px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:25px 10px;color:#9aa9bc}.sv-search-status p{color:#52647a;font-size:14px;font-weight:500;margin-top:12px}.sv-search-status>span:not(.sv-sr-only){font-size:12px;color:#8796a8;margin-top:5px}.sv-option{display:flex;align-items:center;gap:13px;min-height:78px;padding:13px 10px;border-radius:15px;cursor:pointer;-webkit-tap-highlight-color:transparent;color:var(--sv-blue);touch-action:manipulation}.sv-option--active,.sv-option:hover{background:#edf4ff}.sv-option+.sv-option{border-top:1px solid #eaeef4}.sv-option-icon{display:grid;place-items:center;height:42px;width:42px;flex-shrink:0;border-radius:14px;background:#eaf1fb;color:#6a88b1}.sv-option-copy{flex:1;min-width:0}.sv-option-copy strong{display:block;color:#1c2c43;font-size:15px;letter-spacing:.015em}.sv-option-copy>span{display:block;color:#7a8a9e;font-size:12px;line-height:1.45;margin-top:2px;overflow-wrap:anywhere}.sv-spin{animation:sv-spin 1s linear infinite}
@keyframes sv-spin{to{transform:rotate(360deg)}}@keyframes sv-content-in{from{opacity:0;transform:translateY(9px)}to{opacity:1;transform:translateY(0)}}@keyframes sv-fade-in{from{opacity:0}to{opacity:1}}@keyframes sv-sheet-in{from{opacity:.5;transform:translateY(45px)}to{opacity:1;transform:translateY(0)}}
@media(min-width:640px){.sv-shell{padding:32px;border-radius:25px}.sv-intro{padding:38px 0 32px}.sv-intro>p:last-child{max-width:none}.sv-route-card{padding:25px 22px 18px}.sv-airport-trigger{padding:16px}.sv-result-content{padding:28px 27px 20px}.sv-overlay{align-items:center;padding:30px}.sv-sheet{max-width:520px;border-radius:28px;padding:25px 25px 20px;max-height:80dvh}.sv-sheet-grabber{display:none}.sv-sheet-content{min-height:240px}.sv-total{font-size:45px}}
@media(min-width:900px){.sv-shell{padding:36px 42px 38px}.sv-intro{padding:42px 0 34px}.sv-layout{grid-template-columns:minmax(0,1fr) minmax(0,.95fr);gap:26px;align-items:start}.sv-result{min-height:422px}.sv-route-visual{padding-top:34px;padding-bottom:32px}.sv-result-body{min-height:247px}.sv-result-state{min-height:247px}.sv-total{font-size:clamp(34px,3.7vw,49px)}.sv-metrics{padding-top:32px;padding-bottom:30px}.sv-aircraft{padding-top:19px}}
@media(max-width:359px){.sv-shell{padding:19px 12px}.sv-edition{padding:5px 9px;font-size:10px}.sv-route-card{padding:17px 11px 12px}.sv-airport-trigger{gap:9px;padding:12px 9px}.sv-airport-icon{width:34px;height:38px}.sv-airport-code--empty{font-size:14px}.sv-sheet{padding-left:15px;padding-right:15px}.sv-sheet-header h3{font-size:22px}.sv-result-content{padding:21px 17px 17px}}
@media(prefers-reduced-motion:reduce){.sv-root *{animation:none!important;transition:none!important;scroll-behavior:auto!important}.sv-root button:active:not(:disabled){transform:none}}
`;

function Historico() {
  const { data: lista, isLoading } = useSolicitacoes();
  const [filtro, setFiltro] = useState<"proximos" | "todos">("proximos");
  const hoje = iso(new Date());
  const itens = (lista ?? []).filter(
    (s) => filtro === "todos" || s.data_agendada.slice(0, 10) >= hoje,
  );

  if (isLoading) return <Skeleton className="h-64" />;
  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {(["proximos", "todos"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFiltro(f)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${filtro === f ? "bg-foreground text-background" : "bg-surface text-muted-foreground"}`}
          >
            {f === "proximos" ? "Próximos" : "Todos"}
          </button>
        ))}
      </div>
      {itens.length === 0 ? (
        <div className="panel">
          <Empty
            icon={CalendarClock}
            title="Nenhuma solicitação"
            text="Seus agendamentos aparecem aqui assim que forem enviados."
          />
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {itens.map((s) => (
            <article key={s.id} className="panel space-y-3 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">
                  {s.numero_voo ? `Voo ${s.numero_voo}` : s.matricula_registro}
                </span>
                <StatusBadge status={s.status} />
              </div>
              <div className="flex items-center gap-3">
                <span className="font-display text-xl font-semibold">{s.origem}</span>
                <span className="h-px flex-1 bg-border" />
                <span className="font-display text-xl font-semibold">{s.destino}</span>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span className="capitalize">
                  {data(s.data_agendada, {
                    weekday: "short",
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}
                </span>
                <span>{hora(s.horario_previsto_agendamento)}</span>
                <span>{s.numero_passageiros} pax</span>
                {s.dias_duracao > 1 && <span>{s.dias_duracao} dias</span>}
              </div>
              {s.piloto_nome && (
                <p className="text-xs text-muted-foreground">
                  Comandante: <span className="text-foreground">{s.piloto_nome}</span>
                </p>
              )}
              {s.motivo_rejeicao && (
                <p className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  {s.motivo_rejeicao}
                </p>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

const anoAtualDiario = new Date().getFullYear();
const anosDiario = Array.from({ length: 6 }, (_, index) => anoAtualDiario - index);
const mesesDiario = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

function noPeriodo(dataRegistro: string, ano: number, mes: number | null) {
  const [anoRegistro, mesRegistro] = dataRegistro.split("-").map(Number);
  return anoRegistro === ano && (mes === null || mesRegistro === mes);
}

function DiarioBordo() {
  const [subTab, setSubTab] = useState<"voos" | "emprestimos">("voos");
  const [ano, setAno] = useState(anoAtualDiario);
  const [mes, setMes] = useState<number | null>(null);
  const seletorClasse =
    "rounded-xl border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground";
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Tabs
          value={subTab}
          onChange={setSubTab}
          items={[
            { value: "voos", label: "Voos realizados" },
            { value: "emprestimos", label: "Voos de empréstimo" },
          ]}
        />
        <div className="flex gap-2">
          <select
            aria-label="Selecionar mês"
            value={mes ?? ""}
            onChange={(e) => setMes(e.target.value ? Number(e.target.value) : null)}
            className={seletorClasse}
          >
            <option value="">Todos os meses</option>
            {mesesDiario.map((nome, index) => (
              <option key={nome} value={index + 1}>
                {nome}
              </option>
            ))}
          </select>
          <select
            aria-label="Selecionar ano"
            value={ano}
            onChange={(e) => setAno(Number(e.target.value))}
            className={seletorClasse}
          >
            {anosDiario.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>
      </div>
      {subTab === "voos" ? (
        <Diario ano={ano} mes={mes} />
      ) : (
        <VoosEmprestimo ano={ano} mes={mes} />
      )}
    </div>
  );
}

function Diario({ ano, mes }: { ano: number; mes: number | null }) {
  const { data: res, isLoading, error } = useDiario();
  if (isLoading) return <Skeleton className="h-64" />;
  if (error)
    return (
      <div className="panel">
        <Empty icon={BookOpen} title="Diário de bordo indisponível" text={mensagemErro(error)} />
      </div>
    );
  const voos = (res?.voos ?? []).filter((v) => noPeriodo(v.data_registro, ano, mes));
  const totalHoras = voos.reduce((a, v) => a + Number(v.tempo_voo || v.tempo_total || 0), 0);
  const totalPousos = voos.reduce((a, v) => a + Number(v.pousos_total || 0), 0);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <div className="panel p-4">
          <p className="eyebrow">Voos</p>
          <p className="num mt-1 text-xl font-semibold">{voos.length}</p>
        </div>
        <div className="panel p-4">
          <p className="eyebrow">Horas</p>
          <p className="num mt-1 text-xl font-semibold">{horas(totalHoras)}</p>
        </div>
        <div className="panel p-4">
          <p className="eyebrow">Pousos</p>
          <p className="num mt-1 text-xl font-semibold">{totalPousos}</p>
        </div>
      </div>
      <p className="px-1 text-xs text-muted-foreground">
        Horários de decolagem e pouso no fuso de Brasília (UTC−3).
      </p>
      {voos.length === 0 ? (
        <div className="panel">
          <Empty icon={BookOpen} title="Nenhum voo neste período" />
        </div>
      ) : (
        <>
          {/* Mobile */}
          <ul className="space-y-2 md:hidden">
            {voos.map((v) => (
              <li key={v.id} className="panel flex items-center gap-3 p-3.5">
                <div className="w-12 shrink-0 text-center">
                  <p className="num text-lg font-semibold leading-none">
                    {data(v.data_registro, { day: "2-digit" })}
                  </p>
                  <p className="text-[10px] uppercase text-muted-foreground">
                    {data(v.data_registro, { month: "short" }).replace(".", "")}
                  </p>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">
                    {v.aerodromo_partida} → {v.aerodromo_chegada}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {horaBrasilia(v.tempo_dep)}–{horaBrasilia(v.tempo_pou)} · {v.pic_nome || "—"}
                  </p>
                </div>
                <p className="num text-sm font-medium">{horas(v.tempo_voo || v.tempo_total)}</p>
              </li>
            ))}
          </ul>
          {/* Desktop */}
          <div className="panel hidden overflow-hidden md:block">
            <table className="w-full text-sm">
              <thead className="border-b border-border text-left text-xs text-muted-foreground">
                <tr>
                  {[
                    "Data",
                    "Voo",
                    "Trecho",
                    "Decolagem",
                    "Pouso",
                    "Tempo",
                    "Pousos",
                    "Comandante",
                    "Aeronave",
                  ].map((h) => (
                    <th key={h} className="px-4 py-3 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {voos.map((v) => (
                  <tr key={v.id} className="hover:bg-surface-2/50">
                    <td className="num px-4 py-3">{data(v.data_registro)}</td>
                    <td className="px-4 py-3 text-muted-foreground">{v.numero_voo || "—"}</td>
                    <td className="px-4 py-3 font-medium">
                      {v.aerodromo_partida} → {v.aerodromo_chegada}
                    </td>
                    <td className="num px-4 py-3">{horaBrasilia(v.tempo_dep)}</td>
                    <td className="num px-4 py-3">{horaBrasilia(v.tempo_pou)}</td>
                    <td className="num px-4 py-3">{horas(v.tempo_voo || v.tempo_total)}</td>
                    <td className="num px-4 py-3">{v.pousos_total ?? 0}</td>
                    <td className="px-4 py-3 text-muted-foreground">{v.pic_nome || "—"}</td>
                    <td className="px-4 py-3">{v.matricula_registro}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

function VoosEmprestimo({ ano, mes }: { ano: number; mes: number | null }) {
  const { data: res, isLoading, error } = useDiario();
  if (isLoading) return <Skeleton className="h-64" />;
  if (error)
    return (
      <div className="panel">
        <Empty icon={BookOpen} title="Banco de horas indisponível" text={mensagemErro(error)} />
      </div>
    );
  const voos = (res?.voos_emprestimo ?? []).filter((voo) =>
    noPeriodo(voo.data_registro, ano, mes),
  );
  const totalHoras = voos.reduce(
    (total, voo) => total + Number(voo.tempo_total || voo.tempo_voo || 0),
    0,
  );
  const aeronaves = new Set(voos.map((voo) => voo.matricula_registro).filter(Boolean)).size;
  return (
    <div className="space-y-4">
      <div>
        <p className="eyebrow">Banco de horas</p>
        <h2 className="mt-1 font-display text-xl font-semibold">
          Voos realizados com sua aeronave emprestada
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Apenas voos registrados em nome da sua cota como cedente. As horas abaixo são as horas
          utilizadas por outros cotistas.
        </p>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div className="panel p-4">
          <p className="eyebrow">Voos cedidos</p>
          <p className="num mt-1 text-xl font-semibold">{voos.length}</p>
        </div>
        <div className="panel p-4">
          <p className="eyebrow">Horas utilizadas</p>
          <p className="num mt-1 text-xl font-semibold">{horas(totalHoras)}</p>
        </div>
        <div className="panel p-4">
          <p className="eyebrow">Aeronaves</p>
          <p className="num mt-1 text-xl font-semibold">{aeronaves}</p>
        </div>
      </div>
      {voos.length === 0 ? (
        <div className="panel">
          <Empty
            icon={BookOpen}
            title="Nenhum voo de empréstimo registrado em sua cota"
            text="Quando um voo for lançado como empréstimo cedido por você, ele aparecerá aqui."
          />
        </div>
      ) : (
        <>
          <ul className="space-y-2 md:hidden">
            {voos.map((voo) => (
              <li key={voo.id} className="panel flex items-center gap-3 p-3.5">
                <div className="w-12 shrink-0 text-center">
                  <p className="num text-lg font-semibold leading-none">
                    {data(voo.data_registro, { day: "2-digit" })}
                  </p>
                  <p className="text-[10px] uppercase text-muted-foreground">
                    {data(voo.data_registro, { month: "short" }).replace(".", "")}
                  </p>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">
                    {voo.aerodromo_partida} → {voo.aerodromo_chegada}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    Utilizado por {voo.utilizado_por || voo.pic_nome || "Não identificado"}
                    {voo.matricula_registro ? ` · ${voo.matricula_registro}` : ""}
                  </p>
                </div>
                <p className="num shrink-0 text-sm font-medium">
                  {horas(voo.tempo_total || voo.tempo_voo)}
                </p>
              </li>
            ))}
          </ul>
          <div className="panel hidden overflow-hidden md:block">
            <table className="w-full text-sm">
              <thead className="border-b border-border text-left text-xs text-muted-foreground">
                <tr>
                  {["Data", "Trecho", "Tempo utilizado", "Utilizado por", "Aeronave"].map(
                    (heading) => (
                      <th key={heading} className="px-4 py-3 font-medium">
                        {heading}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {voos.map((voo) => (
                  <tr key={voo.id} className="hover:bg-surface-2/50">
                    <td className="num px-4 py-3">{data(voo.data_registro)}</td>
                    <td className="px-4 py-3 font-medium">
                      {voo.aerodromo_partida} → {voo.aerodromo_chegada}
                    </td>
                    <td className="num px-4 py-3">{horas(voo.tempo_total || voo.tempo_voo)}</td>
                    <td className="px-4 py-3">
                      {voo.utilizado_por || voo.pic_nome || "Não identificado"}
                    </td>
                    <td className="px-4 py-3">{voo.matricula_registro || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
