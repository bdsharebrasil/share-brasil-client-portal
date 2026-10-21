import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ptBR } from "date-fns/locale";
import {
  ArrowRightLeft,
  BookOpen,
  CalendarClock,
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
import { Calendar } from "@/components/ui/calendar";
import { SearchableCombobox, type ComboboxItem } from "@/components/ui/searchable-combobox";
import { api, mensagemErro } from "@/lib/api";
import { data, hora, horaBrasilia, horas } from "@/lib/format";
import { useDiario, useDisponibilidade, useSolicitacoes } from "@/lib/queries";

type Tab = "agendar" | "historico" | "diario";

export const Route = createFileRoute("/_portal/agendamento")({
  validateSearch: (s: Record<string, unknown>): { tab?: Tab | undefined } => {
    const t = s["tab"];
    return { tab: t === "historico" || t === "diario" || t === "agendar" ? t : undefined };
  },
  head: () => ({
    meta: [
      { title: "Agendamento de voo · Portal Cliente Share Brasil" },
      { name: "description", content: "Agende voos da sua aeronave, acompanhe solicitações e consulte o diário de bordo." },
      { property: "og:title", content: "Agendamento de voo · Portal Cliente Share Brasil" },
      { property: "og:description", content: "Agende voos da sua aeronave, acompanhe solicitações e consulte o diário de bordo." },
    ],
  }),
  component: Agendamento,
});

function Agendamento() {
  const { tab = "agendar" } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <div className="animate-rise">
      <PageHeader eyebrow="Operações" title="Agendamento de voo" description="Solicite um voo, acompanhe o status e consulte seu diário de bordo." />
      <div className="px-4 sm:px-8">
        <Tabs
          value={tab}
          onChange={(v) => navigate({ search: { tab: v }, replace: true })}
          items={[
            { value: "agendar", label: "Agendar" },
            { value: "historico", label: "Minhas solicitações" },
            { value: "diario", label: "Diário de bordo" },
          ]}
        />
      </div>
      <div className="px-4 py-5 sm:px-8 sm:py-6">
        {tab === "agendar" && <NovoAgendamento onDone={() => navigate({ search: { tab: "historico" } })} />}
        {tab === "historico" && <Historico />}
        {tab === "diario" && <Diario />}
      </div>
    </div>
  );
}

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function AerodromoInput({ label, value, selectedLabel, onChange }: { label: string; value: string; selectedLabel: string; onChange: (v: string, label: string) => void }) {
  const [q, setQ] = useState("");
  const { data: res, isLoading } = useQuery({
    queryKey: ["aerodromos", q],
    queryFn: () => api<{ aerodromos: { id: string; nome: string; designativo_icao: string }[] }>(`aerodromos?q=${encodeURIComponent(q)}`),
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
        emptyMessage={q.trim().length < 2 ? "Digite ao menos 2 caracteres para buscar." : "Nenhum aeródromo encontrado."}
        loadingMessage="Buscando aeródromos na base..."
        icon={<MapPin className="size-4" />}
        clearable
      />
    </div>
  );
}

function Contador({ label, icon: Icon, value, onChange, min, max }: { label: string; icon: typeof Users; value: number; onChange: (n: number) => void; min: number; max: number }) {
  return (
    <div>
      <label className="eyebrow mb-1.5 block">{label}</label>
      <div className="flex h-12 items-center justify-between rounded-xl border border-input bg-background/40 px-1.5">
        <button type="button" onClick={() => onChange(Math.max(min, value - 1))} className="grid size-9 place-items-center rounded-lg hover:bg-surface-2" aria-label="Diminuir">
          <Minus className="size-4" />
        </button>
        <span className="num flex items-center gap-2 text-sm font-semibold">
          <Icon className="size-4 text-muted-foreground" />
          {value}
        </span>
        <button type="button" onClick={() => onChange(Math.min(max, value + 1))} className="grid size-9 place-items-center rounded-lg hover:bg-surface-2" aria-label="Aumentar">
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
      for (let i = 0; i < (r.dias_duracao || 1); i++) set.add(iso(new Date(start.getTime() + i * 86_400_000)));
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
      toast.success("Solicitação enviada", { description: "A coordenação vai confirmar seu voo em breve." });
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
  if (!disp?.aeronaves.length) return <div className="panel"><Empty icon={Plane} title="Nenhuma aeronave ativa disponível" text="Fale com a Share Brasil caso precise agendar um voo." /></div>;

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
          <AerodromoInput label="Origem" value={origem} selectedLabel={origemLabel} onChange={(value, label) => { setOrigem(value); setOrigemLabel(label); }} />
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
          <AerodromoInput label="Destino" value={destino} selectedLabel={destinoLabel} onChange={(value, label) => { setDestino(value); setDestinoLabel(label); }} />
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <label className="eyebrow">Data do voo</label>
            <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1"><span className="size-2 rounded-full bg-destructive/70" /> Ocupado</span>
              <span className="flex items-center gap-1"><span className="size-2 rounded-full bg-primary" /> Selecionado</span>
            </div>
          </div>
          <div className="@container rounded-2xl border border-border bg-background/30 p-2 sm:p-3">
            <Calendar
              mode="single"
              locale={ptBR}
              selected={dia ? new Date(`${dia}T12:00:00`) : undefined}
              onSelect={(selected) => setDia(selected ? iso(selected) : "")}
              defaultMonth={new Date(`${de}T12:00:00`)}
              startMonth={new Date(`${de}T12:00:00`)}
              endMonth={new Date(`${ate}T12:00:00`)}
              disabled={(date) => iso(date) < de || iso(date) > ate || ocupados.has(iso(date))}
              modifiers={{ ocupado: (date) => ocupados.has(iso(date)) }}
              modifiersClassNames={{ ocupado: "text-destructive line-through opacity-60" }}
              className="mx-auto w-full max-w-md p-0 [--cell-size:min(2.75rem,calc(100cqw/7))]"
              classNames={{
                root: "w-full",
                month: "flex w-full flex-col gap-3",
                weekdays: "flex w-full",
                weekday: "flex-1 text-center text-xs font-medium capitalize text-muted-foreground",
                week: "mt-1 flex w-full",
                day: "group/day relative aspect-square h-full w-full select-none p-0 text-center",
              }}
            />
          </div>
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
              <input type="time" value={horario} onChange={(e) => setHorario(e.target.value)} className="w-full bg-transparent text-base font-semibold outline-none [color-scheme:dark] sm:text-sm" />
            </div>
          </div>
          <Contador label="Duração (dias)" icon={CalendarClock} value={dias} onChange={setDias} min={1} max={30} />
          <Contador label="Passageiros" icon={Users} value={pax} onChange={setPax} min={1} max={20} />
        </div>

        <div>
          <label className="eyebrow mb-1.5 block">Observações</label>
          <textarea value={obs} onChange={(e) => setObs(e.target.value)} rows={3} maxLength={800} placeholder="Escalas, preferências, bagagem…" className="w-full resize-none rounded-xl border border-input bg-background/40 px-3.5 py-3 text-base outline-none focus:border-primary sm:text-sm" />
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
        <button type="submit" disabled={enviando} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-60">
          {enviando ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
          Solicitar voo
        </button>
        <p className="text-[11px] leading-relaxed text-muted-foreground">A solicitação fica pendente até a confirmação da coordenação de voo da Share Brasil.</p>
      </aside>
    </form>
  );
}

function Historico() {
  const { data: lista, isLoading } = useSolicitacoes();
  const [filtro, setFiltro] = useState<"proximos" | "todos">("proximos");
  const hoje = iso(new Date());
  const itens = (lista ?? []).filter((s) => filtro === "todos" || s.data_agendada.slice(0, 10) >= hoje);

  if (isLoading) return <Skeleton className="h-64" />;
  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {(["proximos", "todos"] as const).map((f) => (
          <button key={f} onClick={() => setFiltro(f)} className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${filtro === f ? "bg-foreground text-background" : "bg-surface text-muted-foreground"}`}>
            {f === "proximos" ? "Próximos" : "Todos"}
          </button>
        ))}
      </div>
      {itens.length === 0 ? (
        <div className="panel"><Empty icon={CalendarClock} title="Nenhuma solicitação" text="Seus agendamentos aparecem aqui assim que forem enviados." /></div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {itens.map((s) => (
            <article key={s.id} className="panel space-y-3 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">{s.numero_voo ? `Voo ${s.numero_voo}` : s.matricula_registro}</span>
                <StatusBadge status={s.status} />
              </div>
              <div className="flex items-center gap-3">
                <span className="font-display text-xl font-semibold">{s.origem}</span>
                <span className="h-px flex-1 bg-border" />
                <span className="font-display text-xl font-semibold">{s.destino}</span>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span className="capitalize">{data(s.data_agendada, { weekday: "short", day: "2-digit", month: "short", year: "numeric" })}</span>
                <span>{hora(s.horario_previsto_agendamento)}</span>
                <span>{s.numero_passageiros} pax</span>
                {s.dias_duracao > 1 && <span>{s.dias_duracao} dias</span>}
              </div>
              {s.piloto_nome && <p className="text-xs text-muted-foreground">Comandante: <span className="text-foreground">{s.piloto_nome}</span></p>}
              {s.motivo_rejeicao && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">{s.motivo_rejeicao}</p>}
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
  if (error) return <div className="panel"><Empty icon={BookOpen} title="Diário de bordo indisponível" text={mensagemErro(error)} /></div>;
  const voos = res?.voos ?? [];
  const totalHoras = voos.reduce((a, v) => a + Number(v.tempo_voo || v.tempo_total || 0), 0);
  const totalPousos = voos.reduce((a, v) => a + Number(v.pousos_total || 0), 0);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <div className="panel p-4"><p className="eyebrow">Voos</p><p className="num mt-1 text-xl font-semibold">{voos.length}</p></div>
        <div className="panel p-4"><p className="eyebrow">Horas</p><p className="num mt-1 text-xl font-semibold">{horas(totalHoras)}</p></div>
        <div className="panel p-4"><p className="eyebrow">Pousos</p><p className="num mt-1 text-xl font-semibold">{totalPousos}</p></div>
      </div>
      <p className="px-1 text-xs text-muted-foreground">Horários de decolagem e pouso no fuso de Brasília (UTC−3).</p>
      {voos.length === 0 ? (
        <div className="panel"><Empty icon={BookOpen} title="Nenhum voo nos últimos 12 meses" /></div>
      ) : (
        <>
          {/* Mobile */}
          <ul className="space-y-2 md:hidden">
            {voos.map((v) => (
              <li key={v.id} className="panel flex items-center gap-3 p-3.5">
                <div className="w-12 shrink-0 text-center">
                  <p className="num text-lg font-semibold leading-none">{data(v.data_registro, { day: "2-digit" })}</p>
                  <p className="text-[10px] uppercase text-muted-foreground">{data(v.data_registro, { month: "short" }).replace(".", "")}</p>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{v.aerodromo_partida} → {v.aerodromo_chegada}</p>
                  <p className="truncate text-xs text-muted-foreground">{horaBrasilia(v.tempo_dep)}–{horaBrasilia(v.tempo_pou)} · {v.pic_nome || "—"}</p>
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
                  {["Data", "Voo", "Trecho", "Decolagem", "Pouso", "Tempo", "Pousos", "Comandante", "Aeronave"].map((h) => (
                    <th key={h} className="px-4 py-3 font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {voos.map((v) => (
                  <tr key={v.id} className="hover:bg-surface-2/50">
                    <td className="num px-4 py-3">{data(v.data_registro)}</td>
                    <td className="px-4 py-3 text-muted-foreground">{v.numero_voo || "—"}</td>
                    <td className="px-4 py-3 font-medium">{v.aerodromo_partida} → {v.aerodromo_chegada}</td>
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
