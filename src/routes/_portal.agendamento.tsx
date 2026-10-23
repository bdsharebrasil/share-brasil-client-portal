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
  Fuel,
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

type Tab = "agendar" | "historico" | "diario" | "emprestimos" | "simulador";

export const Route = createFileRoute("/_portal/agendamento")({
  validateSearch: (s: Record<string, unknown>): { tab?: Tab | undefined } => {
    const t = s["tab"];
    return {
      tab:
        t === "historico" ||
        t === "diario" ||
        t === "emprestimos" ||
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
            { value: "emprestimos", label: "Voos de empréstimo" },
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
        {tab === "emprestimos" && <VoosEmprestimo />}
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
  const fetchAerodromes = (q: string) =>
    api<{
      aerodromos: {
        id: string;
        label?: string;
        nome?: string;
        designativo_icao?: string;
        coordenadas: string | null;
      }[];
    }>(`aerodromos?q=${encodeURIComponent(q)}`);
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
  const origin = fromData?.aerodromos.find((a) => (a.designativo_icao || a.id) === from),
    destination = toData?.aerodromos.find((a) => (a.designativo_icao || a.id) === to);
  const fuelType = aircraft?.tipo_aeronave === "PISTAO" ? "AVGAS" : "JET";
  const { data: fuel } = useQuery({
    queryKey: ["simulador-combustivel", from, fuelType],
    queryFn: () =>
      api<{
        preco_medio: number | null;
        fonte: string;
        amostras: number;
        tipo: string;
        icao: string;
      }>(`simulador/combustivel?icao=${encodeURIComponent(from)}&tipo=${fuelType}`),
    enabled: /^[A-Z]{4}$/.test(from),
    staleTime: 5 * 60_000,
  });
  const coords = (v?: string | null): [number, number] | null => {
    if (!v) return null;
    const n = v.match(/-?\d+(?:\.\d+)?/g)?.map(Number);
    return n && n.length >= 2 && n[0] !== undefined && n[1] !== undefined ? [n[0], n[1]] : null;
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
  const speed = numeric(aircraft?.velocidade_cruzeiro_kt || aircraft?.velocidade_cruzeiro);
  const burn = numeric(aircraft?.consumo_combustivel);
  const mtowKg = numeric(aircraft?.peso_maximo_decolagem);
  const flight = speed > 0 ? distance / speed : 0;
  const annualHours = 400;
  const crewRatePerHour = (15_000 * 12) / annualHours;
  const crewCost = crewRatePerHour * flight;
  const hangarCost = distance > 0 ? 375 : 0;
  const category = aircraft?.tipo_aeronave || "PISTAO";
  const maintenanceRate = category === "JATO" ? 2_400 : category === "TURBOELICE" ? 1_200 : 600;
  const maintenanceCost = maintenanceRate * flight;
  const fuelPrice = numeric(fuel?.preco_medio);
  const fuelCost = flight * burn * fuelPrice;
  const mtowTon =
    mtowKg > 0 ? mtowKg / 1000 : category === "JATO" ? 8 : category === "TURBOELICE" ? 4 : 1.5;
  const band = (limits: number[], values: number[]) => {
    const index = limits.findIndex((limit) => mtowTon <= limit);
    return values[index < 0 ? values.length - 1 : index] ?? 0;
  };
  const tanByWeight = band(
    [1, 2, 4, 6, 12, 24, 48, 100, 200, 300],
    [49.91, 71.33, 111.5, 147.69, 295.75, 591.93, 1183.52, 2219.21, 4438.64, 8440.09, 10268.96],
  );
  const tnaDistanceFactor = Math.max(0.5, distance / 100);
  const tnaAdrByWeight = band(
    [1, 2, 4, 6, 12, 24, 48, 100, 200, 300],
    [6.55, 9.65, 14.82, 23.64, 58.85, 118.21, 176.71, 236.06, 294.93, 369.13, 594.32],
  );
  const deceaCost = distance > 0 ? tanByWeight * tnaDistanceFactor + 2 * tnaAdrByWeight : 0;
  const infraeroPerMovement = band(
    [1, 2, 4, 6, 12, 24, 48, 100, 200, 300],
    [
      180.18, 180.18, 218.74, 442.51, 576.34, 1309.08, 3359.24, 3976.47, 6490.16, 10245.62,
      17124.23,
    ],
  );
  const infraeroCost = distance > 0 ? infraeroPerMovement * 2 : 0;
  const fixed = crewCost + hangarCost + maintenanceCost;
  const variable = fuelCost + deceaCost + infraeroCost;
  const total = fixed + variable;
  const brl = (n: number) =>
    new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
      Number.isFinite(n) ? n : 0,
    );
  const priceSource =
    fuel?.fonte === "fornecedores_combustivel_icao"
      ? `média de ${fuel.amostras} fornecedor(es) em ${fuel.icao}`
      : fuel?.fonte === "fornecedores_combustivel_media_banco"
        ? `média de ${fuel.amostras} fornecedores cadastrados`
        : fuel?.fonte === "abastecimentos_historico_12m"
          ? `histórico de abastecimentos (${fuel.amostras} registros)`
          : "sem preço encontrado na base";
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
        placeholder="Buscar por ICAO ou nome"
        className="h-12 w-full rounded-xl border border-input bg-background/40 px-3 text-base"
      />
      {query.length >= 2 && (
        <select
          aria-label={`Selecionar ${label}`}
          value={value}
          onChange={(e) => set(e.target.value)}
          className="mt-1 w-full rounded-lg bg-surface p-2 text-sm"
        >
          <option value="">Selecione o aeródromo</option>
          {items?.map((x) => (
            <option key={x.id} value={x.designativo_icao || x.id}>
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
          <h2 className="mt-1 font-display text-xl font-semibold">Estimativa de voo só de ida</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Informe apenas origem e destino. Os demais parâmetros vêm do cadastro e de médias do
            banco.
          </p>
        </div>
        {disp.aeronaves.length > 1 && (
          <label className="block">
            <span className="eyebrow mb-1.5 block">Aeronave do cotista</span>
            <select
              value={aircraft?.id || ""}
              onChange={(e) => setAircraftId(e.target.value)}
              className="h-12 w-full rounded-xl border border-input bg-background px-3 text-base"
            >
              {disp.aeronaves.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.matricula_registro} · {x.modelo}
                </option>
              ))}
            </select>
          </label>
        )}
        {disp.aeronaves.length === 1 && (
          <div className="flex items-center gap-3 rounded-xl bg-surface-2 p-3">
            <Plane className="size-5 text-primary" />
            <div>
              <p className="text-sm font-semibold">
                {aircraft?.matricula_registro} · {aircraft?.modelo}
              </p>
              <p className="text-xs text-muted-foreground">Aeronave vinculada ao seu perfil</p>
            </div>
          </div>
        )}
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
        <div className="rounded-xl border border-border bg-background/30 p-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="eyebrow">Combustível · {fuelType}</p>
              <p className="mt-1 text-lg font-semibold">
                {fuelPrice > 0 ? `${brl(fuelPrice)} / litro` : "Buscando média…"}
              </p>
            </div>
            <Fuel className="size-5 text-primary" />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">{priceSource}</p>
        </div>
        <div className="rounded-xl bg-surface-2 p-3 text-xs leading-relaxed text-muted-foreground">
          Premissas automáticas: piloto fixo de R$ 15.000/mês rateado por 400 h/ano; hangar/rampa de
          R$ 375 por voo; manutenção estimada por categoria. DECEA e tarifa aeroportuária são
          aproximações por peso e rota. Não é necessário informar esses valores.
        </div>
      </section>
      <aside className="panel h-fit space-y-4 p-4 sm:sticky sm:top-6 sm:p-6">
        <p className="eyebrow">Resultado estimado · somente ida</p>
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
            [
              "Tempo de voo",
              flight ? `${Math.floor(flight)}h ${Math.round((flight % 1) * 60)}m` : "—",
            ],
            ["Distância", distance ? `${Math.round(distance)} NM` : "—"],
            ["Cruzeiro", speed ? `${speed} kt` : "—"],
          ].map(([l, v]) => (
            <div key={l} className="rounded-xl bg-surface-2 p-3 text-center">
              <p className="text-[10px] uppercase text-muted-foreground">{l}</p>
              <p className="mt-1 text-sm font-semibold">{v}</p>
            </div>
          ))}
        </div>
        <p className="rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
          Tempo calculado pela velocidade de cruzeiro da performance cadastrada (
          {speed > 0 ? `${speed} kt` : "sem velocidade cadastrada"}); distância direta entre as
          coordenadas ICAO, em NM.
        </p>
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
            ["Tripulação fixa · R$ 15 mil/mês", crewCost],
            ["Hangaragem / rampa", hangarCost],
            ["Manutenção estimada", maintenanceCost],
            ["Combustível · média do banco", fuelCost],
            ["DECEA · TNAE estimada", deceaCost],
            ["Infraero · 2 movimentos", infraeroCost],
          ].map(([label, value]) => (
            <div key={String(label)} className="flex justify-between gap-3 text-sm">
              <span className="text-muted-foreground">{label}</span>
              <span className="shrink-0 font-medium">{brl(Number(value))}</span>
            </div>
          ))}
        </div>
        {(!distance || !speed || !burn || !fuelPrice || !mtowKg) && (
          <p className="rounded-lg border border-warning/30 bg-warning/5 p-3 text-xs text-warning">
            {!distance ? "Selecione origem e destino com coordenadas. " : ""}
            {!speed ? "Velocidade não cadastrada. " : ""}
            {!burn ? "Consumo não cadastrado. " : ""}
            {!fuelPrice ? "Média de combustível indisponível; parcela combustível zerada. " : ""}
            {!mtowKg ? "Peso máximo não cadastrado; usamos a referência da categoria. " : ""}
          </p>
        )}
        <p className="text-[10px] leading-relaxed text-muted-foreground">
          Cálculo de ida em linha direta, sem vento, desvios, táxi ou subida/descida. Custos de
          manutenção, DECEA e tarifa aeroportuária são estimativas; tarifas aeroportuárias variam
          por aeroporto. Valores não substituem cotação operacional.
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

function VoosEmprestimo() {
  const { data: res, isLoading, error } = useDiario();
  if (isLoading) return <Skeleton className="h-64" />;
  if (error)
    return (
      <div className="panel">
        <Empty icon={BookOpen} title="Banco de horas indisponível" text={mensagemErro(error)} />
      </div>
    );
  const voos = res?.voos_emprestimo ?? [];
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
