import { createFileRoute } from "@tanstack/react-router";
import { Wrench } from "lucide-react";
import { EmBreve } from "@/components/portal/EmBreve";

export const Route = createFileRoute("/_portal/manutencao")({
  head: () => ({
    meta: [
      { title: "Manutenção · Portal Cliente Share Brasil" },
      { name: "description", content: "Histórico de manutenções, inspeções e próximos vencimentos." },
      { property: "og:title", content: "Manutenção · Portal Cliente Share Brasil" },
      { property: "og:description", content: "Histórico de manutenções, inspeções e próximos vencimentos." },
    ],
  }),
  component: () => <EmBreve eyebrow="Portal Cliente" title="Manutenção" icon={Wrench} text="Histórico de manutenções, inspeções e próximos vencimentos. Esta área será liberada na próxima fase do portal." />,
});
