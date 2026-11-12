import { createFileRoute } from "@tanstack/react-router";
import { AeronaveDashboard } from "@/components/portal/AeronaveDashboard";
import { DiarioBordo } from "@/routes/_portal.agendamento";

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
  return <AeronaveDashboard diarioContent={<DiarioBordo />} />;
}
