import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRightLeft,
  BookOpen,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Map,
  Check,
  Clock,
  Loader2,
  MapPin,
  Minus,
  Plane,
  Plus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Empty, PageHeader, Skeleton, StatusBadge, Tabs } from "@/components/portal/ui";
import { SearchableCombobox, type ComboboxItem } from "@/components/ui/searchable-combobox";
import { api, mensagemErro } from "@/lib/api";
import { data, hora, horaBrasilia, horas } from "@/lib/format";
import { useDiario, useDisponibilidade, useSolicitacoes } from "@/lib/queries";

type Tab = "agendar" | "historico" | "diario" | "simulador";

export const Route = createFileRoute("/_portal/agendamento")({
  validateSearch: (s: Record<string, unknown>): { tab?: Tab | undefined } => {
    const t = s["tab"];
    return {
      tab:
        t === "historico" || t === "diario" || t === "agendar" || t === "simulador" ? t : undefined,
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
      { property: "og:title", content: "Agendamento de voo · Portal Cliente Share Brasil" },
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
      <PageHeader
        eyebrow="Operações"
        title="Agendamento de voo"
        description="Solicite um voo, acompanhe o status e consulte seu diário de bordo."
      />
      <div className="px-4 sm:px-8">
        <Tabs
          value={tab}
          onChange={(v) => navigate({ search: { tab: v }, replace: true })}
          items={[
            { value: "agendar", label: "Agendar" },
            { value: "historico", label: "Minhas solicitações" },
            { value: "diario", label: "Diário de bordo" },
            { value: "simulador", label: "Simulador custo de voo" },
          ]}
        />
      </div>
      <div className="px-4 py-5 sm:px-8 sm:py-6">
        {tab === "agendar" && (
          <NovoAgendamento onDone={() => navigate({ search: { tab: "historico" } })} />
        )}
        {tab === "historico" && <Historico />}
        {tab === "diario" && <Diario />}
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

function SimuladorVoo() {
  const de = iso(new Date()),
    ate = iso(new Date(Date.now() + 365 * 86_400_000));
  const { data: disp, isLoading } = useDisponibilidade(de, ate);
  const [aircraftId, setAircraftId] = useState("");
  const [fromSearch, setFromSearch] = useState(""),
    [toSearch, setToSearch] = useState(""),
    [from, setFrom] = useState(""),
    [to, setTo] = useState("");
  const [fuelPrice, setFuelPrice] = useState("7.50"),
    [hoursYear, setHoursYear] = useState("300"),
    [pilotType, setPilotType] = useState<"fixo" | "freelance">("fixo");
  const [crew, setCrew] = useState("0"),
    [hangar, setHangar] = useState("0"),
    [maintenance, setMaintenance] = useState("0"),
    [decea, setDecea] = useState("0"),
    [infraero, setInfraero] = useState("0");
  const fetchAerodromes = (q: string) =>
    api<{ aerodromos: { id: string; label: string; coordenadas: string | null }[] }>(
      `aerodromos?q=${encodeURIComponent(q)}`,
    );
  const { data: fromData } = useQuery({
    queryKey: ["aerodromos", fromSearch],
    queryFn: () => fetchAerodromes(fromSearch),
    enabled: fromSearch.trim().length >= 2,
    staleTime: 60_000,
  });
  const { data: toData } = useQuery({
    queryKey: ["aerodromos", toSearch],
    queryFn: () => fetchAerodromes(toSearch),
    enabled: toSearch.trim().length >= 2,
    staleTime: 60_000,
  });
  const aircraft = disp?.aeronaves.find((a) => a.id === (aircraftId || disp.aeronaves[0]?.id));
  const origin = fromData?.aerodromos.find((a) => a.id === from),
    destination = toData?.aerodromos.find((a) => a.id === to);
  const coords = (v?: string | null): [number, number] | null => {
    if (!v) return null;
    const n = v.match(/-?\d+(?:\.\d+)?/g)?.map(Number);
    return n && n.length >= 2 ? [n[0], n[1]] : null;
  };
  const a = coords(origin?.coordenadas),
    b = coords(destination?.coordenadas);
  const distance =
    a && b
      ? 3440.065 *
        2 *
        Math.asin(
          Math.sqrt(
            Math.sin(((b[0] - a[0]) * Math.PI) / 360) ** 2 +
              Math.cos((a[0] * Math.PI) / 180) *
                Math.cos((b[0] * Math.PI) / 180) *
                Math.sin(((b[1] - a[1]) * Math.PI) / 360) ** 2,
          ),
        )
      : 0;
  const numeric = (v: unknown) => {
    const n = Number.parseFloat(String(v ?? "").replace(",", "."));
    return Number.isFinite(n) ? n : 0;
  };
  const speed = numeric(aircraft?.velocidade_cruzeiro_kt || aircraft?.velocidade_cruzeiro),
    burn = numeric(aircraft?.consumo_combustivel),
    flight = speed > 0 ? distance / speed : 0;
  const crewCost =
    pilotType === "fixo"
      ? (Number(crew || 0) * 12 * flight) / Math.max(Number(hoursYear || 1), 1)
      : Number(crew || 0) * flight;
  const hangarCost = (Number(hangar || 0) * 12 * flight) / Math.max(Number(hoursYear || 1), 1),
    maintenanceCost = Number(maintenance || 0) * flight,
    fuelCost = flight * burn * Number(fuelPrice || 0);
  const fixed = crewCost + hangarCost + maintenanceCost,
    variable = fuelCost + Number(decea || 0) + Number(infraero || 0),
    total = fixed + variable;
  const brl = (n: number) =>
    new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
      Number.isFinite(n) ? n : 0,
    );
  const field = (label: string, value: string, set: (v: string) => void, unit = "R$") => (
    <label className="block">
      <span className="eyebrow mb-1.5 block">{label}</span>
      <div className="flex h-12 items-center rounded-xl border border-input bg-background/40 px-3">
        <span className="mr-2 text-xs text-muted-foreground">{unit}</span>
        <input
          type="number"
          min="0"
          step="any"
          value={value}
          onChange={(e) => set(e.target.value)}
          className="w-full bg-transparent text-base font-medium outline-none"
        />
      </div>
    </label>
  );
  if (isLoading) return <Skeleton className="h-96" />;
  if (!disp?.aeronaves.length)
    return (
      <div className="panel p-5">
        <Empty
          icon={Plane}
          title="Nenhuma aeronave disponível"
          text="O simulador utiliza uma aeronave vinculada ao seu perfil de cotista."
        />
      </div>
    );
  const airports = (
    label: string,
    value: string,
    query: string,
    setQuery: (v: string) => void,
    set: (v: string) => void,
    items?: { id: string; label?: string; nome?: string; designativo_icao?: string }[],
  ) => (
    <div>
      <label className="eyebrow mb-1.5 block">{label}</label>
      <input
        value={query || value}
        onChange={(e) => {
          setQuery(e.target.value);
          set("");
        }}
        placeholder="ICAO ou nome"
        className="h-12 w-full rounded-xl border border-input bg-background/40 px-3 text-base"
      />
      {query.length >= 2 && (
        <select
          aria-label={`Selecionar ${label}`}
          value={value}
          onChange={(e) => {
            set(e.target.value);
          }}
          className="mt-1 w-full rounded-lg bg-surface p-2 text-sm"
        >
          <option value="">Escolha aeródromo</option>
          {items?.map((x) => (
            <option key={x.id} value={x.id}>
              {x.label || `${x.designativo_icao || x.id} · ${x.nome || ""}`}
            </option>
          ))}
        </select>
      )}
    </div>
  );
  return (
    <div className="grid gap-4 lg:grid-cols-[1.1fr_.9fr]">
      <section className="panel space-y-5 p-4 sm:p-6">
        <div>
          <p className="eyebrow">Calculadora</p>
          <h2 className="mt-1 font-display text-xl font-semibold">Planeje o custo da rota</h2>
        </div>
        <label className="block">
          <span className="eyebrow mb-1.5 block">Aeronave do cotista</span>
          <select
            value={aircraft?.id || ""}
            onChange={(e) => setAircraftId(e.target.value)}
            className="h-12 w-full rounded-xl border border-input bg-background px-3 text-base"
          >
            <option value="">Selecione a aeronave</option>
            {disp.aeronaves.map((x) => (
              <option key={x.id} value={x.id}>
                {x.matricula_registro} · {x.modelo}
              </option>
            ))}
          </select>
        </label>
        <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
          {airports(
            "ADEP · Origem",
            from,
            fromSearch,
            setFromSearch,
            setFrom,
            fromData?.aerodromos,
          )}
          <Map className="mb-3 size-4 text-primary" />
          {airports("ADES · Destino", to, toSearch, setToSearch, setTo, toData?.aerodromos)}
        </div>
        <div className="grid grid-cols-2 gap-3">
          {field("Preço combustível / litro", fuelPrice, setFuelPrice)}
          {field("Horas voadas / ano", hoursYear, setHoursYear, "h/ano")}
        </div>
        <div>
          <span className="eyebrow mb-2 block">Tipo de piloto</span>
          <div className="grid grid-cols-2 gap-2">
            {(["fixo", "freelance"] as const).map((x) => (
              <button
                key={x}
                type="button"
                onClick={() => setPilotType(x)}
                className={`h-11 rounded-xl border text-sm font-semibold ${pilotType === x ? "border-primary bg-primary/10 text-primary" : "border-border"}`}
              >
                {x === "fixo" ? "Fixo" : "Free Lance"}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {field(
            pilotType === "fixo" ? "Salário mensal do piloto" : "Custo do piloto por hora",
            crew,
            setCrew,
          )}
          {field("Hangaragem mensal", hangar, setHangar)}
          {field("Manutenção por hora", maintenance, setMaintenance)}
          {field("TNAE / DECEA (voo)", decea, setDecea)}
          {field("Infraero pouso + decolagem", infraero, setInfraero)}
        </div>
        <p className="rounded-xl bg-surface-2 p-3 text-xs leading-relaxed text-muted-foreground">
          Consumo e velocidade vêm do cadastro da aeronave. Tripulação, hangar, manutenção e tarifas
          TNAE/INFRAERO não têm valores estruturados confiáveis no backend: informe-os para uma
          estimativa completa (campos iniciam em zero).
        </p>
      </section>
      <aside className="panel h-fit space-y-4 p-4 sm:sticky sm:top-6 sm:p-6">
        <p className="eyebrow">Resultado estimado</p>
        <div className="rounded-2xl bg-sky/10 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-sky">
            Custo total do voo
          </p>
          <p className="num mt-1 text-3xl font-bold text-sky">{brl(total)}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {brl(flight ? total / flight : 0)} / hora
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {[
            ["Tempo", flight ? `${Math.floor(flight)}h ${Math.round((flight % 1) * 60)}m` : "—"],
            ["Distância", distance ? `${Math.round(distance)} NM` : "—"],
            ["Cruzeiro", speed ? `${speed} kt` : "—"],
          ].map(([l, v]) => (
            <div key={l} className="rounded-xl bg-surface-2 p-3 text-center">
              <p className="text-[10px] uppercase text-muted-foreground">{l}</p>
              <p className="mt-1 text-sm font-semibold">{v}</p>
            </div>
          ))}
        </div>
        <div>
          <div className="mb-2 flex justify-between text-sm">
            <span>Custos fixos</span>
            <strong>{brl(fixed)}</strong>
          </div>
          <div className="mb-1 h-2 overflow-hidden rounded-full bg-surface-2">
            <div
              className="h-full bg-primary"
              style={{ width: `${total ? (fixed / total) * 100 : 0}%` }}
            />
          </div>
          <div className="mb-3 flex justify-between text-xs text-muted-foreground">
            <span>Custos variáveis</span>
            <span>{brl(variable)}</span>
          </div>
        </div>
        <div className="space-y-3 border-t border-border pt-3">
          <p className="eyebrow">Detalhamento</p>
          {[
            ["Tripulação", crewCost],
            ["Hangaragem", hangarCost],
            ["Manutenção", maintenanceCost],
            ["Combustível", fuelCost],
            ["DECEA · TNAE", Number(decea || 0)],
            ["INFRAERO", Number(infraero || 0)],
          ].map(([label, value]) => (
            <div key={String(label)} className="flex justify-between text-sm">
              <span className="text-muted-foreground">{label}</span>
              <span className="font-medium">{brl(Number(value))}</span>
            </div>
          ))}
        </div>
        {(!distance || !speed || !burn) && (
          <p className="rounded-lg border border-warning/30 bg-warning/5 p-3 text-xs text-warning">
            {!distance ? "Selecione aeródromos com coordenadas ICAO. " : ""}
            {!speed ? "Velocidade de cruzeiro não cadastrada. " : ""}
            {!burn ? "Consumo não cadastrado." : ""}
          </p>
        )}
        <p className="text-[10px] leading-relaxed text-muted-foreground">
          Distância de grande círculo (Haversine); tempo não considera vento, táxi ou reserva. Não
          substitui cotação operacional nem tarifas oficiais.
        </p>
      </aside>
    </div>
  );
}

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

function Diario() {
  const { data: res, isLoading, error } = useDiario();
  if (isLoading) return <Skeleton className="h-64" />;
  if (error)
    return (
      <div className="panel">
        <Empty icon={BookOpen} title="Diário de bordo indisponível" text={mensagemErro(error)} />
      </div>
    );
  const voos = res?.voos ?? [];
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
          <Empty icon={BookOpen} title="Nenhum voo nos últimos 12 meses" />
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
