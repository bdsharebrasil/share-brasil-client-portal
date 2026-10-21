import { createFileRoute } from "@tanstack/react-router";
import { Wallet } from "lucide-react";
import { EmBreve } from "@/components/portal/EmBreve";

export const Route = createFileRoute("/_portal/financeiro")({
  head: () => ({
    meta: [
      { title: "Financeiro · Portal Cliente Share Brasil" },
      { name: "description", content: "Despesas, balanço, gráficos e abastecimentos da sua cota." },
      { property: "og:title", content: "Financeiro · Portal Cliente Share Brasil" },
      { property: "og:description", content: "Despesas, balanço, gráficos e abastecimentos da sua cota." },
    ],
  }),
  component: () => <EmBreve eyebrow="Portal Cliente" title="Financeiro" icon={Wallet} text="Visão geral, Meu Balanço, Gráficos e Abastecimentos estão em construção." />,
});
