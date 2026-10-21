import { createFileRoute, Link, Outlet, redirect, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { CalendarClock, Home, LogOut, MoreHorizontal, Plane, Settings, Wallet, Wrench, X } from "lucide-react";
import icon from "@/assets/share-icon.png.asset.json";
import { getSession, setSession } from "@/lib/session";
import { nomeCliente, useContexto } from "@/lib/queries";

export const Route = createFileRoute("/_portal")({
  ssr: false,
  beforeLoad: () => {
    if (!getSession()) throw redirect({ to: "/" });
  },
  component: PortalLayout,
});

const NAV = [
  { to: "/inicio", label: "Início", short: "Início", icon: Home },
  { to: "/agendamento", label: "Agendamento de voo", short: "Voos", icon: CalendarClock },
  { to: "/financeiro", label: "Financeiro", short: "Financeiro", icon: Wallet },
  { to: "/aeronave", label: "Sua Aeronave", short: "Aeronave", icon: Plane },
  { to: "/manutencao", label: "Manutenção", short: "Manutenção", icon: Wrench },
  { to: "/configuracoes", label: "Configurações", short: "Ajustes", icon: Settings },
] as const;

function PortalLayout() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { data: ctx } = useContexto();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [mais, setMais] = useState(false);
  const nome = nomeCliente(ctx);

  async function sair() {
    await qc.cancelQueries();
    qc.clear();
    setSession(null);
    navigate({ to: "/", replace: true });
  }

  const ativo = (to: string) => path === to || path.startsWith(`${to}/`);

  return (
    <div className="min-h-dvh bg-sidebar lg:flex lg:gap-3 lg:p-3">
      {/* Sidebar desktop */}
      <aside className="sticky top-3 hidden h-[calc(100dvh-1.5rem)] w-64 shrink-0 flex-col rounded-3xl border border-sidebar-border bg-sidebar p-4 lg:flex xl:w-72">
        <div className="flex items-center gap-3 px-2 pb-8 pt-3">
          <img src={icon.url} alt="Share Brasil" className="size-10 object-contain" />
          <div className="leading-tight">
            <p className="font-display text-base font-semibold">Portal Cliente</p>
            <p className="text-[11px] text-muted-foreground">Share Brasil</p>
          </div>
        </div>
        <nav className="flex flex-1 flex-col gap-1">
          {NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                ativo(item.to) ? "bg-sidebar-accent text-foreground" : "text-sidebar-foreground/70 hover:bg-foreground/5 hover:text-foreground"
              }`}
            >
              <item.icon className={`size-[18px] ${ativo(item.to) ? "text-primary" : ""}`} />
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="mt-4 flex items-center gap-3 rounded-2xl border border-sidebar-border p-3">
          <div className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/15 text-sm font-semibold text-primary">
            {nome.slice(0, 1).toUpperCase() || "·"}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{nome || "Carregando…"}</p>
            <p className="truncate text-[11px] text-muted-foreground">{ctx?.user.login}</p>
          </div>
          <button onClick={sair} className="rounded-lg p-2 text-muted-foreground hover:bg-foreground/5 hover:text-foreground" aria-label="Sair">
            <LogOut className="size-4" />
          </button>
        </div>
      </aside>

      {/* Conteúdo */}
      <div className="min-w-0 flex-1 bg-background lg:rounded-3xl lg:border lg:border-border">
        {/* Topo mobile */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-background/95 px-4 pb-3 pt-[max(env(safe-area-inset-top),0.75rem)] lg:hidden">
          <div className="flex items-center gap-2.5">
            <img src={icon.url} alt="" className="size-8 object-contain" />
            <span className="font-display text-sm font-semibold">Portal Cliente</span>
          </div>
          <div className="grid size-8 place-items-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
            {nome.slice(0, 1).toUpperCase() || "·"}
          </div>
        </header>
        <main className="pb-28 lg:pb-0">
          <Outlet />
        </main>
      </div>

      {/* Barra inferior mobile */}
      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-border bg-sidebar lg:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-5">
          {NAV.slice(0, 4).map((item) => (
            <Link key={item.to} to={item.to} className={`flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium ${ativo(item.to) ? "text-primary" : "text-muted-foreground"}`}>
              <item.icon className="size-5" />
              {item.short}
            </Link>
          ))}
          <button onClick={() => setMais(true)} className="flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium text-muted-foreground">
            <MoreHorizontal className="size-5" />
            Mais
          </button>
        </div>
      </nav>

      {mais && (
        <div className="fixed inset-0 z-50 lg:hidden" onClick={() => setMais(false)}>
          <div className="absolute inset-0 bg-background/70" />
          <div className="safe-bottom absolute inset-x-0 bottom-0 rounded-t-3xl border-t border-border bg-surface p-4 animate-rise" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-foreground/20" />
            <div className="mb-3 flex items-center justify-between px-1">
              <p className="truncate text-sm font-semibold">{nome}</p>
              <button onClick={() => setMais(false)} aria-label="Fechar" className="p-1 text-muted-foreground">
                <X className="size-4" />
              </button>
            </div>
            {NAV.slice(4).map((item) => (
              <Link key={item.to} to={item.to} onClick={() => setMais(false)} className="flex items-center gap-3 rounded-xl px-3 py-3.5 text-sm hover:bg-foreground/5">
                <item.icon className="size-5 text-muted-foreground" />
                {item.label}
              </Link>
            ))}
            <button onClick={sair} className="flex w-full items-center gap-3 rounded-xl px-3 py-3.5 text-sm text-destructive hover:bg-foreground/5">
              <LogOut className="size-5" />
              Sair
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
