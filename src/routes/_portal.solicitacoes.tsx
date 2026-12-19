import { createFileRoute } from "@tanstack/react-router";
import { Bell } from "lucide-react";
import { PageHeader } from "@/components/portal/ui";
import { Historico } from "@/routes/_portal.agendamento";

export const Route = createFileRoute("/_portal/solicitacoes")({
  head: () => ({
    meta: [
      { title: "Solicitações · Portal Cliente Share Brasil" },
      { name: "description", content: "Acompanhe o status das suas solicitações de voo." },
    ],
  }),
  component: Solicitacoes,
});

function Solicitacoes() {
  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow="Relacionamento"
        title="Notificações e solicitações"
        description="Acompanhe as atualizações e o histórico das solicitações de voo da aeronave selecionada."
      />
      <section className="space-y-4 px-4 pb-8 sm:px-8">
        <div className="flex items-start gap-3 rounded-xl border border-border bg-surface p-3 text-sm">
          <Bell className="mt-0.5 size-4 shrink-0 text-primary" />
          <p className="text-muted-foreground">
            Atualizações de status recebidas durante o uso do portal também aparecem como
            notificações nesta sessão.
          </p>
        </div>
        <Historico />
      </section>
    </div>
  );
}
