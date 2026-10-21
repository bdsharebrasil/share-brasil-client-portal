import { createFileRoute } from "@tanstack/react-router";
import { Plane } from "lucide-react";
import { EmBreve } from "@/components/portal/EmBreve";

export const Route = createFileRoute("/_portal/aeronave")({
  head: () => ({
    meta: [
      { title: "Sua Aeronave · Portal Cliente Share Brasil" },
      { name: "description", content: "Dados técnicos, documentos e participação da sua aeronave." },
      { property: "og:title", content: "Sua Aeronave · Portal Cliente Share Brasil" },
      { property: "og:description", content: "Dados técnicos, documentos e participação da sua aeronave." },
    ],
  }),
  component: () => <EmBreve eyebrow="Portal Cliente" title="Sua Aeronave" icon={Plane} text="Dados técnicos, documentos e participação da sua aeronave. Esta área será liberada na próxima fase do portal." />,
});
