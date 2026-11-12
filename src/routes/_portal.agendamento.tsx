import { adicionarDias, hojeBrasilia, usePortalClock, TIME_ZONE } from "@/lib/clock";
import { centavos } from "@/lib/format";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  ArrowRightLeft,
  BookOpen,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Clock,
  Folder,
  Loader2,
  MapPin,
  Minus,
  Plane,
  PlaneLanding,
  PlaneTakeoff,
  Plus,
  Users,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import {
  AircraftImage,
  Empty,
  PageHeader,
  Skeleton,
  StatusBadge,
  Tabs,
} from "@/components/portal/ui";
import { SearchableCombobox, type ComboboxItem } from "@/components/ui/searchable-combobox";
import { api, ApiError, mensagemErro } from "@/lib/api";
import { data, hora, horaBrasilia, horas, mesLabel } from "@/lib/format";
import { urlMapaRastreio, vooConfirmadoAtivo } from "@/lib/flight-tracking";
import {
  useAeronaveRastreio,
  useContexto,
  useDiario,
  useDisponibilidade,
  useSolicitacoes,
} from "@/lib/queries";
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
          "Agende voos da sua aeronave, acompanhe histórico e consulte o diário de bordo.",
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
    <div className="animate-rise agendamento-page">
      <PageHeader
        eyebrow="Operações"
        title="Agendamento de voo"
        description="Solicite um voo, acompanhe o status e consulte seu diário de bordo."
      />
      <div className="agendamento-tabs w-full px-2 sm:px-8">
        <Tabs
          value={tab}
          onChange={(v) => navigate({ search: { tab: v }, replace: true })}
          items={[
            { value: "agendar", label: "Agendar" },
            { value: "historico", label: "Histórico" },
            { value: "diario", label: "Diário" },
            { value: "simulador", label: "Simular" },
          ]}
        />
      </div>
      <div className="w-full px-4 py-4 sm:px-8 sm:py-6">
        {tab === "agendar" && (
          <NovoAgendamento onDone={() => navigate({ search: { tab: "historico" } })} />
        )}
        {tab === "historico" && <Historico />}
        {tab === "diario" && <DiarioBordo />}
        {tab === "simulador" && <SimuladorVoo />}
      </div>
    </div>
  );
}

function AerodromoInput({
  label,
  value,
  selectedLabel,
  onChange,
  className = "",
  fieldClassName = "",
  labelClassName = "",
  placeholder,
  icon,
}: {
  label: string;
  value: string;
  selectedLabel: string;
  onChange: (v: string, label: string) => void;
  className?: string;
  fieldClassName?: string;
  labelClassName?: string;
  placeholder: string;
  icon: ReactNode;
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
    <div className={`relative min-w-0 ${fieldClassName}`}>
      <label className={`mb-1.5 block text-sm text-muted-foreground ${labelClassName}`}>
        {label}
      </label>
      <SearchableCombobox
        items={items}
        value={value}
        selectedLabel={selectedLabel}
        onChange={onChange}
        onSearchChange={setQ}
        className={className}
        isLoading={isLoading && q.trim().length >= 2}
        placeholder={placeholder}
        searchPlaceholder="Buscar ..."
        emptyMessage={
          q.trim().length < 2
            ? "Digite ao menos 2 caracteres para buscar."
            : "Nenhuma cidade encontrada."
        }
        loadingMessage="Buscando cidades na base..."
        icon={icon}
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
      <label className="eyebrow mx-auto mb-1.5 block text-center">{label}</label>
      <div className="mx-[29px] flex h-12 items-center justify-between rounded-2xl bg-background/60 px-[28px]">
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
  usePortalClock();
  const de = hojeBrasilia();
  const ate = adicionarDias(de, 365);
  const { data: disp, isLoading } = useDisponibilidade(de, ate);
  const { data: ctx } = useContexto();
  const qc = useQueryClient();
  const [aeronave, setAeronave] = useState("");
  const [origem, setOrigem] = useState("");
  const [origemLabel, setOrigemLabel] = useState("");
  const [destino, setDestino] = useState("");
  const [destinoLabel, setDestinoLabel] = useState("");
  const [inicio, setInicio] = useState("");
  const [fim, setFim] = useState("");
  const [horario, setHorario] = useState("09:00");
  const [pax, setPax] = useState(1);
  const [obs, setObs] = useState("");
  const [enviando, setEnviando] = useState(false);

  const aeronaveId = aeronave || disp?.aeronaves[0]?.id || "";
  const imagemAeronave =
    ctx?.participacoes.find((p) => p.aeronave_id === aeronaveId)?.url_imagem ?? null;
  const ocupados = useMemo(() => {
    const set = new Set<string>();
    for (const r of disp?.reservas ?? []) {
      if (r.aeronave_id !== aeronaveId) continue;
      const start = r.data_agendada.slice(0, 10);
      for (let i = 0; i < (r.dias_duracao || 1); i++) set.add(adicionarDias(start, i));
    }
    return set;
  }, [disp, aeronaveId]);
  const dias =
    inicio && fim
      ? Math.round(
          (Date.parse(`${fim}T12:00:00Z`) - Date.parse(`${inicio}T12:00:00Z`)) / 86400000,
        ) + 1
      : 0;

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!aeronaveId || !inicio || !fim || !origem || !destino) {
      toast.error("Selecione a aeronave, a origem, o destino e o período do voo.");
      return;
    }
    if (fim < inicio) {
      toast.error("A data final precisa ser igual ou posterior à data inicial.");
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
          data_agendada: inicio,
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
    <form
      onSubmit={enviar}
      className="mx-auto grid w-full min-w-0 max-w-5xl grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-6"
    >
      <div className="min-w-0 space-y-5 rounded-3xl border border-border bg-surface p-4 shadow-lg sm:p-6">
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

        <div className="relative grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-[13px]">
          <AerodromoInput
            label="Saindo de"
            labelClassName=""
            placeholder="De onde você deseja partir?"
            icon={<PlaneTakeoff className="size-5 shrink-0" />}
            className="h-14"
            value={origem}
            selectedLabel={origemLabel}
            onChange={(value, label) => {
              setOrigem(value);
              setOrigemLabel(label);
            }}
          />
          <AerodromoInput
            label="Indo para"
            fieldClassName=""
            labelClassName=""
            placeholder="Para onde você quer ir?"
            icon={<PlaneLanding className="size-5 shrink-0" />}
            className="h-14"
            value={destino}
            selectedLabel={destinoLabel}
            onChange={(value, label) => {
              setDestino(value);
              setDestinoLabel(label);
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
            className="relative z-10 order-3 mx-auto grid size-9 place-items-center rounded-full border border-[#b7e963] bg-[#b7e963] text-[rgba(43,56,25,1)] shadow-sm transition hover:brightness-110 sm:absolute sm:left-1/2 sm:top-[54px] sm:-translate-x-1/2 sm:-translate-y-1/2"
            aria-label="Inverter origem e destino"
          >
            <ArrowRightLeft className="size-4" />
          </button>
        </div>

        <div className="min-w-0">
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
            start={inicio}
            end={fim}
            onSelect={(date) => {
              if (!inicio || (inicio && fim)) {
                setInicio(date);
                setFim("");
              } else if (date < inicio) {
                setInicio(date);
                setFim(inicio);
              } else {
                setFim(date);
              }
            }}
            minDate={de}
            maxDate={ate}
            occupied={ocupados}
          />
          <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
            <span>Escolha uma data a partir de hoje.</span>
            <span className="ml-auto">Ocupadas ficam desabilitadas.</span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="min-w-0">
            <label className="eyebrow mx-auto mb-1.5 block text-center">Horário previsto · Brasília</label>
            <div className="mx-[29px] flex h-12 items-center gap-2 rounded-2xl bg-background/60 px-[66px] focus-within:ring-1 focus-within:ring-primary">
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
      <aside className="h-fit overflow-hidden rounded-3xl border border-border bg-surface shadow-lg lg:sticky lg:top-6">
        <div className="relative h-44">
          <AircraftImage
            key={aeronaveId}
            url={imagemAeronave}
            alt={
              disp.aeronaves.find((a) => a.id === aeronaveId)?.matricula_registro ??
              "Aeronave selecionada"
            }
            className="absolute inset-0 h-full w-full"
          />
          <div className="absolute inset-0" style={{ background: "var(--gradient-hero-fade)" }} />
          <div className="absolute inset-x-5 bottom-4 flex items-end gap-3">
            <span className="font-display text-3xl font-semibold">{origem || "----"}</span>
            <div className="mb-2 flex flex-1 items-center gap-2 text-foreground/70">
              <span className="h-px flex-1 border-t border-dashed border-foreground/40" />
              <Plane className="size-4 text-primary" />
              <span className="h-px flex-1 border-t border-dashed border-foreground/40" />
            </div>
            <span className="font-display text-3xl font-semibold">{destino || "----"}</span>
          </div>
        </div>
        <div className="space-y-5 px-5 pb-5 pt-3">
          <p className="eyebrow">Resumo da solicitação</p>
          <dl className="space-y-2.5 text-sm">
            {[
              ["Aeronave", disp.aeronaves.find((a) => a.id === aeronaveId)?.matricula_registro],
              [
                "Período",
                inicio && fim
                  ? `${data(inicio)} → ${data(fim)}`
                  : inicio
                    ? `${data(inicio)} → selecione o fim`
                    : "—",
              ],
              ["Horário", horario || "—"],
              ["Duração", dias > 0 ? `${dias} dia(s)` : "—"],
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
            className="flight-submit-button flex h-14 w-full items-center justify-center gap-3 rounded-full bg-primary text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-60"
          >
            Solicitar voo
            <span className="grid size-9 place-items-center rounded-full bg-background text-foreground">
              {enviando ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <ArrowRight className="size-4" />
              )}
            </span>
          </button>
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            A solicitação fica pendente até a confirmação da coordenação de voo da Share Brasil.
          </p>
        </div>
      </aside>
    </form>
  );
}

function MobileDatePicker({
  start,
  end,
  onSelect,
  minDate,
  maxDate,
  occupied,
}: {
  start: string;
  end: string;
  onSelect: (value: string) => void;
  minDate: string;
  maxDate: string;
  occupied: Set<string>;
}) {
  const [month, setMonth] = useState(() => new Date(`${minDate}T12:00:00Z`));
  const first = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth(), 1, 12)),
    offset = (first.getUTCDay() + 6) % 7;
  const days = new Date(
    Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 0, 12),
  ).getUTCDate();
  const title = new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
    timeZone: TIME_ZONE,
  }).format(first);
  const ym = `${first.getUTCFullYear()}-${String(first.getUTCMonth() + 1).padStart(2, "0")}`;
  return (
    <div className="-mx-px rounded-2xl border border-border bg-background/30 px-8 py-3 sm:py-4">
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          aria-label="Mês anterior"
          disabled={ym <= minDate.slice(0, 7)}
          onClick={() =>
            setMonth(new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() - 1, 1, 12)))
          }
          className="grid size-10 place-items-center rounded-xl border border-border disabled:opacity-30"
        >
          <ChevronLeft className="size-4" />
        </button>
        <div className="text-center">
          <p className="font-display text-base font-semibold capitalize">{title}</p>
          <p className="text-[11px] text-muted-foreground">Selecione início e fim</p>
        </div>
        <button
          type="button"
          aria-label="Próximo mês"
          disabled={ym >= maxDate.slice(0, 7)}
          onClick={() =>
            setMonth(new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 1, 12)))
          }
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
          const date = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), i + 1, 12)),
            key = date.toISOString().slice(0, 10),
            busy = occupied.has(key),
            blocked = key < minDate || key > maxDate || busy,
            active = key === start || key === end;
          const inRange = Boolean(start && end && key > start && key < end);
          return (
            <button
              key={key}
              type="button"
              disabled={blocked}
              aria-pressed={active}
              onClick={() => onSelect(key)}
              className={`relative mx-auto grid aspect-square w-full max-w-12 place-items-center rounded-2xl text-sm font-semibold transition ${active ? "bg-primary text-primary-foreground shadow-lg" : inRange ? "bg-primary/20 text-primary" : blocked ? "text-muted-foreground/40" : "hover:bg-surface-2 active:scale-95"}`}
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

function simulationDuration(hours: number): string {
  const minutes = Math.max(1, Math.round(hours * 60));
  return minutes < 60
    ? `${minutes} min`
    : `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")} min`;
}

type RouteAirport = { code: string; label: string };

function AerodromoRota({
  label,
  value,
  onChange,
  excluded,
}: {
  label: string;
  value: RouteAirport | null;
  onChange: (value: RouteAirport | null) => void;
  excluded?: string | undefined;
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
  const items: ComboboxItem[] = (res?.aerodromos ?? [])
    .filter((a) => a.designativo_icao !== excluded)
    .map((a) => ({
      id: a.designativo_icao,
      label: `${a.designativo_icao} · ${a.nome}`,
      descricao: a.nome,
    }));
  return (
    <div className="relative">
      <label className="eyebrow mb-1.5 block">{label}</label>
      <SearchableCombobox
        items={items}
        value={value?.code ?? ""}
        selectedLabel={value?.label ?? ""}
        onChange={(code, text) => onChange(code ? { code, label: text } : null)}
        onSearchChange={setQ}
        isLoading={isLoading && q.trim().length >= 2}
        placeholder="Selecione a cidade"
        searchPlaceholder="Buscar por ICAO ou nome..."
        emptyMessage={
          q.trim().length < 2
            ? "Digite ao menos 2 caracteres para buscar."
            : "Nenhuma cidade encontrada."
        }
        loadingMessage="Buscando cidades na base..."
        icon={<MapPin className="size-4" />}
        clearable
      />
    </div>
  );
}

function SimuladorVoo() {
  const [period] = useState(() => ({
    de: hojeBrasilia(),
    ate: adicionarDias(hojeBrasilia(), 365),
  }));
  const availability = useDisponibilidade(period.de, period.ate);
  const aeronaves = availability.data?.aeronaves ?? [];
  const [aircraftPick, setAircraftPick] = useState("");
  const aircraft = aeronaves.find((a) => a.id === aircraftPick) ?? aeronaves[0];
  const [origin, setOrigin] = useState<RouteAirport | null>(null);
  const [destination, setDestination] = useState<RouteAirport | null>(null);
  const [idaEVolta, setIdaEVolta] = useState(false);
  const [diasFora, setDiasFora] = useState(0);
  const hasRoute = Boolean(origin && destination && origin.code !== destination.code);

  const simulation = useQuery({
    queryKey: ["simulador-voo", aircraft?.id, origin?.code, destination?.code, idaEVolta, diasFora],
    queryFn: () =>
      api<{
        total_centavos: number;
        distancia_nm: number;
        tempo_voo_minutos: number;
        ida_e_volta: boolean;
        aviso: string | null;
        componentes: {
          combustivel_centavos: number;
          manutencao_reservas_centavos: number;
          taxas_centavos: number;
          pernoite_centavos: number;
        };
      }>("simulador/voo", {
        method: "POST",
        body: JSON.stringify({
          aeronave_id: aircraft!.id,
          origem: origin!.code,
          destino: destination!.code,
          ida_e_volta: idaEVolta,
          dias_fora: idaEVolta ? diasFora : 0,
        }),
      }),
    enabled: hasRoute && Boolean(aircraft),
    staleTime: 60_000,
    retry: false,
  });

  const waiting = hasRoute && (availability.isLoading || simulation.isFetching);
  const ready = hasRoute && !waiting && !simulation.isError && Boolean(simulation.data);
  const hours = (simulation.data?.tempo_voo_minutos ?? 0) / 60;

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <div className="panel space-y-4 p-5">
        <h3 className="font-display text-lg font-semibold">Sua rota</h3>

        {aeronaves.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {aeronaves.map((a) => (
              <button
                type="button"
                key={a.id}
                onClick={() => setAircraftPick(a.id)}
                className={`rounded-xl border px-4 py-2.5 text-left text-sm ${aircraft?.id === a.id ? "border-primary bg-primary/10" : "border-border hover:bg-surface-2"}`}
              >
                <span className="block font-semibold">{a.matricula_registro}</span>
                <span className="text-xs text-muted-foreground">{a.modelo}</span>
              </button>
            ))}
          </div>
        )}

        <AerodromoRota
          label="Origem"
          value={origin}
          onChange={setOrigin}
          excluded={destination?.code}
        />
        <div className="flex items-center gap-3">
          <span className="h-px flex-1 bg-border" />
          <button
            type="button"
            aria-label="Inverter origem e destino"
            disabled={!origin && !destination}
            onClick={() => {
              setOrigin(destination);
              setDestination(origin);
            }}
            className="grid size-9 place-items-center rounded-full border border-border bg-background text-muted-foreground hover:bg-surface-2 disabled:opacity-40"
          >
            <ArrowRightLeft className="size-4" />
          </button>
          <span className="h-px flex-1 bg-border" />
        </div>
        <AerodromoRota
          label="Destino"
          value={destination}
          onChange={setDestination}
          excluded={origin?.code}
        />
        <div className="grid gap-3 rounded-xl bg-surface-2 p-3.5 sm:grid-cols-[1fr_auto] sm:items-center">
          <div>
            <p className="text-sm font-semibold">Tipo de rota</p>
            <p className="text-xs text-muted-foreground">
              Inclua o retorno e os dias fora da base.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <button
              type="button"
              aria-pressed={!idaEVolta}
              onClick={() => {
                setIdaEVolta(false);
                setDiasFora(0);
              }}
              className={`rounded-lg border px-3 py-2 ${!idaEVolta ? "border-primary bg-primary/10 text-primary" : "border-border"}`}
            >
              Só ida
            </button>
            <button
              type="button"
              aria-pressed={idaEVolta}
              onClick={() => setIdaEVolta(true)}
              className={`rounded-lg border px-3 py-2 ${idaEVolta ? "border-primary bg-primary/10 text-primary" : "border-border"}`}
            >
              Ida e volta
            </button>
          </div>
          {idaEVolta && (
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <span>Dias fora</span>
              <input
                type="number"
                min={0}
                max={30}
                value={diasFora}
                onChange={(event) =>
                  setDiasFora(Math.min(30, Math.max(0, Number(event.target.value) || 0)))
                }
                className="w-20 rounded-lg border border-border bg-surface px-2 py-2 text-center"
              />
            </label>
          )}
        </div>

        {availability.isError && (
          <button
            type="button"
            onClick={() => void availability.refetch()}
            className="text-sm font-semibold text-primary hover:underline"
          >
            Não foi possível carregar sua aeronave. Tentar novamente
          </button>
        )}
      </div>

      <div className="panel flex min-h-72 flex-col justify-center p-5" aria-busy={waiting}>
        {ready ? (
          <div className="space-y-5">
            <div>
              <p className="eyebrow">Valor estimado do voo</p>
              <p className="num mt-1 font-display text-4xl font-semibold">
                {centavos(simulation.data!.total_centavos)}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {origin?.code} → {destination?.code}
              </p>
            </div>
            <dl className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-surface p-3.5">
                <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Clock className="size-3.5" aria-hidden="true" /> Tempo de voo
                </dt>
                <dd className="num mt-1 font-semibold">{simulationDuration(hours)}</dd>
              </div>
              <div className="rounded-xl bg-surface p-3.5">
                <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <MapPin className="size-3.5" aria-hidden="true" /> Distância
                </dt>
                <dd className="num mt-1 font-semibold">
                  {Math.max(1, Math.round(simulation.data!.distancia_nm))} NM
                </dd>
              </div>
            </dl>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 border-t border-border pt-4 text-sm">
              <dt className="text-muted-foreground">Combustível</dt>
              <dd className="num text-right font-semibold">
                {centavos(simulation.data!.componentes.combustivel_centavos)}
              </dd>
              <dt className="text-muted-foreground">Manutenção e reservas</dt>
              <dd className="num text-right font-semibold">
                {centavos(simulation.data!.componentes.manutencao_reservas_centavos)}
              </dd>
              <dt className="text-muted-foreground">Taxas</dt>
              <dd className="num text-right font-semibold">
                {centavos(simulation.data!.componentes.taxas_centavos)}
              </dd>
              <dt className="text-muted-foreground">Pernoite</dt>
              <dd className="num text-right font-semibold">
                {centavos(simulation.data!.componentes.pernoite_centavos)}
              </dd>
            </dl>
            <p className="text-xs text-muted-foreground">
              {simulation.data!.aviso === "estimativa parcial"
                ? "Estimativa parcial: apenas os custos cadastrados estão incluídos."
                : "Valor estimado, sujeito a variações."}
            </p>
          </div>
        ) : waiting ? (
          <div className="flex flex-col items-center gap-2 text-center">
            <Loader2 className="size-6 animate-spin text-muted-foreground" aria-hidden="true" />
            <p className="font-semibold">Calculando…</p>
          </div>
        ) : hasRoute ? (
          <div className="flex flex-col items-center gap-3 text-center">
            <p className="font-semibold">Não foi possível estimar esta rota.</p>
            <p className="text-sm text-muted-foreground">
              {simulation.error instanceof ApiError
                ? simulation.error.code
                : "Falha de conexão. Verifique sua internet."}
            </p>
            {simulation.isError && (
              <button
                type="button"
                onClick={() => void simulation.refetch()}
                className="h-9 rounded-xl border border-border px-4 text-sm font-semibold hover:bg-surface-2"
              >
                Tentar novamente
              </button>
            )}
          </div>
        ) : (
          <Empty
            icon={Plane}
            title="Simule antes de solicitar"
            text="Escolha origem e destino para ver o valor estimado."
          />
        )}
      </div>
    </div>
  );
}
function Historico() {
  usePortalClock();
  const { data: lista, isLoading } = useSolicitacoes();
  const [filtro, setFiltro] = useState<"proximos" | "todos">("proximos");
  const [pastaAberta, setPastaAberta] = useState<string | null>(null);
  const hoje = hojeBrasilia();
  const itens = (lista ?? []).filter(
    (s) => filtro === "todos" || s.data_agendada.slice(0, 10) >= hoje,
  );

  if (isLoading) return <Skeleton className="h-64" />;

  const renderCard = (s: (typeof itens)[number]) => (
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
      {vooConfirmadoAtivo(s, hoje) && <RastreioVoo aeronaveId={s.aeronave_id} />}
    </article>
  );

  const porMes = new Map<string, typeof itens>();
  if (filtro === "todos") {
    for (const s of itens) {
      const ym = s.data_agendada.slice(0, 7);
      porMes.set(ym, [...(porMes.get(ym) ?? []), s]);
    }
  }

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
      ) : filtro === "todos" ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[...porMes].map(([ym, grupo]) => {
              const aberta = pastaAberta === ym;
              return (
                <button
                  key={ym}
                  type="button"
                  aria-expanded={aberta}
                  onClick={() => setPastaAberta(aberta ? null : ym)}
                  className={`panel flex flex-col items-center gap-1 p-5 text-center transition hover:border-primary/60 ${aberta ? "border-primary" : ""}`}
                >
                  <Folder className="size-14 fill-sky-400 text-sky-500" strokeWidth={1.25} aria-hidden="true" />
                  <span className="mt-2 font-semibold first-letter:uppercase">
                    {mesLabel(ym, true).split(" de ")[0]}
                  </span>
                  <span className="text-xs text-muted-foreground">{ym.slice(0, 4)}</span>
                  <span className="text-xs text-muted-foreground">
                    {grupo.length} {grupo.length === 1 ? "solicitação" : "solicitações"}
                  </span>
                </button>
              );
            })}
          </div>
          {pastaAberta && porMes.get(pastaAberta) && (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {porMes.get(pastaAberta)?.map(renderCard)}
            </div>
          )}
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{itens.map(renderCard)}</div>
      )}
    </div>
  );
}

function RastreioVoo({ aeronaveId }: { aeronaveId: string }) {
  const rastreio = useAeronaveRastreio(aeronaveId);
  const posicao = rastreio.data?.posicao;
  const mapa = posicao ? `https://www.google.com/maps?q=${posicao.lat},${posicao.lon}` : null;
  const mapaEmbutido = posicao ? urlMapaRastreio(posicao) : null;
  return (
    <section className="rounded-xl border border-border/70 bg-surface/70 p-3.5" aria-live="polite">
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <MapPin className="size-4 text-primary" aria-hidden="true" /> Rastreio ao vivo
        </p>
        {rastreio.data?.status === "em_voo" && (
          <span className="rounded-full bg-success/12 px-2.5 py-1 text-xs font-medium text-success">
            Em voo
          </span>
        )}
      </div>
      {rastreio.isLoading && (
        <p className="mt-2 text-xs text-muted-foreground">Consultando posição…</p>
      )}
      {rastreio.isError && (
        <div className="mt-2 flex items-center justify-between gap-3 text-xs text-muted-foreground">
          <span>Não foi possível consultar a posição agora.</span>
          <button
            type="button"
            className="min-h-10 text-primary underline"
            onClick={() => void rastreio.refetch()}
          >
            Tentar novamente
          </button>
        </div>
      )}
      {!rastreio.isLoading && !rastreio.isError && rastreio.data?.status === "sem_voo" && (
        <p className="mt-2 text-xs text-muted-foreground">A aeronave ainda não está em voo.</p>
      )}
      {rastreio.data?.status === "em_voo" && !posicao && (
        <p className="mt-2 text-xs text-muted-foreground">
          Voo confirmado; sinal de posição ainda indisponível.
        </p>
      )}
      {mapaEmbutido && (
        <div className="mt-3 overflow-hidden rounded-lg border border-border">
          <iframe
            className="block h-56 w-full"
            src={mapaEmbutido}
            title="Mapa da posição atual da aeronave"
            loading="lazy"
            referrerPolicy="no-referrer"
          />
        </div>
      )}
      {posicao && (
        <div className="mt-2 space-y-1.5 text-xs text-muted-foreground">
          <p>Posição atualizada há {Math.max(0, Math.round(posicao.atualizado_ha_s))} s.</p>
          <p>
            Altitude:{" "}
            {posicao.altitude_ft == null
              ? "indisponível"
              : `${Math.round(posicao.altitude_ft).toLocaleString("pt-BR")} ft`}
            {" · "}Velocidade:{" "}
            {posicao.velocidade_kt == null
              ? "indisponível"
              : `${Math.round(posicao.velocidade_kt)} kt`}
            {posicao.rumo_graus == null ? "" : ` · Rumo: ${Math.round(posicao.rumo_graus)}°`}
          </p>
          {mapa && (
            <a
              className="inline-flex min-h-10 items-center gap-1.5 font-medium text-primary underline underline-offset-4"
              href={mapa}
              target="_blank"
              rel="noreferrer"
            >
              Abrir posição no mapa
            </a>
          )}
        </div>
      )}
    </section>
  );
}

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
  const anoAtualDiario = Number(hojeBrasilia().slice(0, 4));
  const anosDiario = Array.from({ length: 6 }, (_, index) => anoAtualDiario - index);
  const [subTab, setSubTab] = useState<"voos" | "emprestimos">("voos");
  const [ano, setAno] = useState(anoAtualDiario);
  const [mes, setMes] = useState<number | null>(Number(hojeBrasilia().slice(5, 7)));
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
      {subTab === "voos" ? <Diario ano={ano} mes={mes} /> : <VoosEmprestimo ano={ano} mes={mes} />}
    </div>
  );
}

function LancamentoCard({
  icon: Icon,
  eyebrow,
  aside,
  title,
  rows,
}: {
  icon: LucideIcon;
  eyebrow: string;
  aside: string;
  title: string;
  rows: { label: string; value: string }[];
}) {
  return (
    <li className="panel p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2 text-primary">
          <Icon className="size-4 shrink-0" />
          <span className="truncate text-xs font-semibold uppercase tracking-wider">{eyebrow}</span>
        </div>
        <span className="num shrink-0 text-xs font-semibold text-muted-foreground">{aside}</span>
      </div>
      <p className="text-sm font-semibold">{title}</p>
      <div className="mt-3 space-y-1.5 border-t border-border/60 pt-3">
        {rows.map((row) => (
          <div key={row.label} className="flex justify-between gap-3 text-xs">
            <span className="shrink-0 text-muted-foreground">{row.label}</span>
            <span className="min-w-0 break-words text-right font-medium">{row.value}</span>
          </div>
        ))}
      </div>
    </li>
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
  const totalDistancia = voos.reduce((a, v) => a + Number(v.distancia_nm || 0), 0);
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
          <p className="eyebrow">Distância</p>
          <p className="num mt-1 text-xl font-semibold">
            {Math.round(totalDistancia).toLocaleString("pt-BR")} NM
          </p>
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
          <ul className="space-y-3 md:hidden">
            {voos.map((v) => (
              <LancamentoCard
                key={v.id}
                icon={Plane}
                eyebrow={data(v.data_registro, { day: "2-digit", month: "2-digit" })}
                aside={horas(v.tempo_voo || v.tempo_total)}
                title={`${v.aerodromo_partida} → ${v.aerodromo_chegada}`}
                rows={[
                  { label: "Voo", value: v.numero_voo || "—" },
                  {
                    label: "Decolagem / pouso",
                    value: `${horaBrasilia(v.tempo_dep)} – ${horaBrasilia(v.tempo_pou)}`,
                  },
                  {
                    label: "Distância",
                    value: v.distancia_nm ? `${v.distancia_nm} NM` : "—",
                  },
                  { label: "Comandante", value: v.pic_nome || "—" },
                ]}
              />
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
                    "Distância",
                    "Comandante",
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
                    <td className="num px-4 py-3">
                      {data(v.data_registro, { day: "2-digit", month: "2-digit" })}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{v.numero_voo || "—"}</td>
                    <td className="px-4 py-3 font-medium">
                      {v.aerodromo_partida} → {v.aerodromo_chegada}
                    </td>
                    <td className="num px-4 py-3">{horaBrasilia(v.tempo_dep)}</td>
                    <td className="num px-4 py-3">{horaBrasilia(v.tempo_pou)}</td>
                    <td className="num px-4 py-3">{horas(v.tempo_voo || v.tempo_total)}</td>
                    <td className="num px-4 py-3">
                      {v.distancia_nm ? `${v.distancia_nm} NM` : "—"}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{v.pic_nome || "—"}</td>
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
  const voos = (res?.voos_emprestimo ?? []).filter((voo) => noPeriodo(voo.data_registro, ano, mes));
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
          <ul className="space-y-3 md:hidden">
            {voos.map((voo) => (
              <LancamentoCard
                key={voo.id}
                icon={ArrowRightLeft}
                eyebrow={data(voo.data_registro)}
                aside={horas(voo.tempo_total || voo.tempo_voo)}
                title={`${voo.aerodromo_partida} → ${voo.aerodromo_chegada}`}
                rows={[
                  { label: "Voo", value: voo.numero_voo || "—" },
                  {
                    label: "Utilizado por",
                    value: voo.utilizado_por || voo.pic_nome || "Não identificado",
                  },
                  { label: "Aeronave", value: voo.matricula_registro || "—" },
                ]}
              />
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
