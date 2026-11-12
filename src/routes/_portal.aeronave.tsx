import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Plane, BookOpen, Sparkles } from "lucide-react";
import { AeronaveDashboard } from "@/components/portal/AeronaveDashboard";
import { DiarioBordo } from "@/routes/_portal.agendamento";
import { useDiario } from "@/lib/queries";
import { useMemo } from "react";

export const Route = createFileRoute("/_portal/aeronave")({
  validateSearch: (
    search: Record<string, unknown>,
  ): {
    tab?: "panorama" | "projecao" | "diario" | "curiosidades" | undefined;
    ano?: number | undefined;
  } => {
    const tab = search["tab"];
    const ano = Number(search["ano"]);
    return {
      tab:
        tab === "projecao" || tab === "panorama" || tab === "diario" || tab === "curiosidades"
          ? tab
          : undefined,
      ano: Number.isInteger(ano) && ano >= 2000 && ano <= 2100 ? ano : undefined,
    };
  },
  head: () => ({
    meta: [
      { title: "Sua Aeronave · Portal Cliente Share Brasil" },
      {
        name: "description",
        content: "Dados técnicos, documentos e participação da sua aeronave.",
      },
      { property: "og:title", content: "Sua Aeronave · Portal Cliente Share Brasil" },
      {
        property: "og:description",
        content: "Dados técnicos, documentos e participação da sua aeronave.",
      },
    ],
  }),
  component: AeronavePage,
});

function AeronavePage() {
  const [tab, setTab] = useState<"aeronave" | "diario" | "curiosidades">("aeronave");
  const tabs = [
    { id: "aeronave" as const, label: "Aeronave", icon: Plane },
    { id: "diario" as const, label: "Diário de bordo", icon: BookOpen },
    { id: "curiosidades" as const, label: "Seu período em voo", icon: Sparkles },
  ];
  return (
    <div className="space-y-5">
      <nav className="flex flex-wrap gap-2 px-4 pt-4 sm:px-8" aria-label="Seções da aeronave">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            aria-current={tab === item.id ? "page" : undefined}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors ${tab === item.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface text-muted-foreground hover:bg-surface-2"}`}
          >
            <item.icon size={16} />
            {item.label}
          </button>
        ))}
      </nav>
      {tab === "aeronave" ? (
        <AeronaveDashboard />
      ) : tab === "diario" ? (
        <div className="px-4 sm:px-8">
          <DiarioBordo />
        </div>
      ) : (
        <FlightCuriosities />
      )}
    </div>
  );
}
function FlightCuriosities() {
  const { data, isLoading, isError } = useDiario();
  const flights = data?.voos ?? [];
  const stats = {
    hours: flights.reduce(
      (total, flight) => total + Number(flight.tempo_voo ?? flight.tempo_total ?? 0),
      0,
    ),
    distance: flights.reduce((total, flight) => total + Number(flight.distancia_nm ?? 0), 0),
    landings: flights.reduce((total, flight) => total + Number(flight.pousos_total ?? 0), 0),
    destinations: new Set(flights.map((flight) => flight.aerodromo_chegada).filter(Boolean)).size,
  };
  return (
    <section className="panel mx-4 space-y-4 p-6 sm:mx-8">
      <p className="eyebrow">Seu período em voo</p>
      <h1 className="text-xl font-semibold">Curiosidades da sua jornada</h1>
      <p className="text-sm text-muted-foreground">
        Uma visão das etapas registradas no seu Diário de bordo.
      </p>
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Carregando suas curiosidades…</p>
      ) : isError ? (
        <p className="text-sm text-muted-foreground">
          Não foi possível carregar seus dados de voo agora.
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            [
              "Horas registradas",
              `${Math.floor(stats.hours)}h ${String(Math.round((stats.hours % 1) * 60)).padStart(2, "0")}min`,
            ],
            [
              "Distância acumulada",
              `${stats.distance.toLocaleString("pt-BR", { maximumFractionDigits: 0 })} NM`,
            ],
            ["Pousos", stats.landings.toLocaleString("pt-BR")],
            ["Destinos visitados", stats.destinations.toLocaleString("pt-BR")],
          ].map(([label, value]) => (
            <div key={label} className="panel-inset p-4">
              <p className="text-xs text-muted-foreground">{label}</p>
              <strong className="mt-2 block text-2xl font-semibold">{value}</strong>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
