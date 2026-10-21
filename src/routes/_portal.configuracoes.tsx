import { createFileRoute } from "@tanstack/react-router";
import { Settings } from "lucide-react";
import { EmBreve } from "@/components/portal/EmBreve";

export const Route = createFileRoute("/_portal/configuracoes")({
  head: () => ({
    meta: [
      { title: "Configurações · Portal Cliente Share Brasil" },
      { name: "description", content: "Dados de acesso, senha e preferências da sua conta." },
      { property: "og:title", content: "Configurações · Portal Cliente Share Brasil" },
      { property: "og:description", content: "Dados de acesso, senha e preferências da sua conta." },
    ],
  }),
  component: () => <EmBreve eyebrow="Portal Cliente" title="Configurações" icon={Settings} text="Dados de acesso, senha e preferências da sua conta. Esta área será liberada na próxima fase do portal." />,
});
