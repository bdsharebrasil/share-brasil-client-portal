import {
  createFileRoute,
  Link,
  Outlet,
  redirect,
  useNavigate,
  useRouterState,
} from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  CalendarClock,
  Home,
  LogOut,
  Loader2,
  MoreHorizontal,
  Plane,
  Settings,
  Wallet,
  Wrench,
  X,
} from "lucide-react";
import icon from "@/assets/share-icon.png";
import { api, ApiError, ensureSession, mensagemErro } from "@/lib/api";
import { toast } from "sonner";
import { getSession, setSession } from "@/lib/session";
import { nomeCliente, useContexto, usePortalMe } from "@/lib/queries";

export const Route = createFileRoute("/_portal")({
  ssr: false,
  beforeLoad: async () => {
    if (!(await ensureSession())) throw redirect({ to: "/" });
  },
  component: PortalLayout,
});

const NAV = [
  { to: "/inicio", label: "Início", short: "Início", icon: Home, feature: null },
  {
    to: "/agendamento",
    label: "Agendamento de voo",
    short: "Voos",
    icon: CalendarClock,
    feature: "agendamento",
  },
  {
    to: "/financeiro",
    label: "Financeiro",
    short: "Financeiro",
    icon: Wallet,
    feature: "financeiro",
  },
  { to: "/aeronave", label: "Sua Aeronave", short: "Aeronave", icon: Plane, feature: "aeronave" },
  {
    to: "/manutencao",
    label: "Manutenção",
    short: "Manutenção",
    icon: Wrench,
    feature: "manutencao",
  },
  {
    to: "/configuracoes",
    label: "Configurações",
    short: "Ajustes",
    icon: Settings,
    feature: null,
    primaryOnly: true,
  },
] as const;

function PortalLayout() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { data: ctx } = useContexto();
  const {
    data: identity,
    isLoading: validatingIdentity,
    isError: identityError,
    refetch,
  } = usePortalMe();
  const user = identity?.user;
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [mais, setMais] = useState(false);
  const nome = nomeCliente(ctx);
  const principal = Boolean(user && !user.principal_id);
  const canSee = (feature: (typeof NAV)[number]["feature"]) =>
    !feature ||
    Boolean(user && (principal || user.permissoes == null || user.permissoes.includes(feature)));
  const visibleNav = NAV.filter(
    (item) => canSee(item.feature) && (!("primaryOnly" in item) || principal),
  );
  const requestedItem = NAV.find((item) => path === item.to || path.startsWith(`${item.to}/`));
  const blocked = Boolean(
    requestedItem &&
    (!canSee(requestedItem.feature) || ("primaryOnly" in requestedItem && !principal)),
  );

  useEffect(() => {
    if (!identity?.user) return;
    const session = getSession();
    if (session) setSession({ ...session, user: identity.user });
  }, [identity]);

  async function sair() {
    try {
      await api("logout", { method: "POST" });
    } catch (error) {
      toast.error(mensagemErro(error));
      // Sem resposta do proxy, não há confirmação de remoção do cookie httpOnly.
      if (!(error instanceof ApiError) || error.code !== "logout_nao_confirmado") return;
    }
    await qc.cancelQueries();
    qc.clear();
    setSession(null);
    navigate({ to: "/", replace: true });
  }

  const ativo = (to: string) => path === to || path.startsWith(`${to}/`);

  return (
    <div className="min-h-dvh bg-sidebar pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] lg:flex lg:gap-3 lg:p-3">
      {/* Sidebar desktop */}
      <aside className="sticky top-3 hidden h-[calc(100dvh-1.5rem)] w-64 shrink-0 flex-col rounded-3xl border border-sidebar-border bg-sidebar p-4 lg:flex xl:w-72">
        <div className="flex items-center gap-3 px-2 pb-8 pt-3">
          <img src={icon} alt="Share Brasil" className="size-10 object-contain" />
          <div className="leading-tight">
            <p className="font-display text-base font-semibold">Portal Cliente</p>
            <p className="text-[11px] text-muted-foreground">Share Brasil</p>
          </div>
        </div>
        <nav className="flex flex-1 flex-col gap-1">
          {visibleNav.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                ativo(item.to)
                  ? "bg-sidebar-accent text-foreground"
                  : "text-sidebar-foreground/70 hover:bg-foreground/5 hover:text-foreground"
              }`}
            >
              <item.icon className={`size-[18px] ${ativo(item.to) ? "text-primary" : ""}`} />
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="mt-4 flex items-center gap-2 rounded-2xl border border-sidebar-border p-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{nome || "Carregando…"}</p>
          </div>
          <button
            onClick={sair}
            className="rounded-lg p-2 text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
            aria-label="Sair"
          >
            <LogOut className="size-4" />
          </button>
        </div>
      </aside>

      {/* Conteúdo */}
      <div className="min-w-0 flex-1 bg-background lg:rounded-3xl lg:border lg:border-border">
        {/* Topo mobile */}
        <header className="sticky top-0 z-30 flex items-center justify-start border-b border-border bg-background/95 px-4 pb-3 pt-[max(env(safe-area-inset-top),0.75rem)] lg:hidden">
          <div className="flex items-center gap-2.5">
            <img src={icon} alt="" className="size-8 object-contain" />
            <span className="font-display text-sm font-semibold">Portal Cliente</span>
          </div>
        </header>
        <main className="pb-28 lg:pb-0">
          {!identity ? (
            <section className="mx-4 my-8 flex flex-col items-center gap-3 rounded-2xl border border-border bg-surface p-8 text-center sm:mx-8">
              {identityError ? (
                <h1 className="text-lg font-semibold">Não foi possível validar seu acesso</h1>
              ) : (
                <Loader2 className="size-6 animate-spin text-primary" />
              )}
              <p className="text-sm text-muted-foreground">
                {identityError
                  ? "Atualize as permissões da sua sessão para continuar."
                  : validatingIdentity
                    ? "Validando acesso…"
                    : "Carregando…"}
              </p>
              {identityError && (
                <button
                  onClick={() => void refetch()}
                  className="rounded-xl border border-border px-4 py-2 text-sm font-medium hover:bg-surface-2"
                >
                  Tentar novamente
                </button>
              )}
            </section>
          ) : blocked ? (
            <section className="mx-4 my-8 rounded-2xl border border-border bg-surface p-6 text-center sm:mx-8">
              <h1 className="text-lg font-semibold">Acesso não autorizado</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                Este módulo não está liberado para o seu login. Fale com o titular do acesso se
                precisar de permissão.
              </p>
              <Link
                to="/inicio"
                className="mt-4 inline-flex rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
              >
                Voltar ao início
              </Link>
            </section>
          ) : (
            <Outlet />
          )}
        </main>
      </div>

      {/* Barra inferior mobile */}
      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-border bg-sidebar lg:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-5">
          {visibleNav
            .filter((item) => item.to !== "/configuracoes")
            .slice(0, 4)
            .map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium ${ativo(item.to) ? "text-primary" : "text-muted-foreground"}`}
              >
                <item.icon className="size-5" />
                {item.short}
              </Link>
            ))}
          <button
            onClick={() => setMais(true)}
            className="flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium text-muted-foreground"
          >
            <MoreHorizontal className="size-5" />
            Mais
          </button>
        </div>
      </nav>

      {mais && (
        <div className="fixed inset-0 z-50 lg:hidden" onClick={() => setMais(false)}>
          <div className="absolute inset-0 bg-background/70" />
          <div
            className="safe-bottom absolute inset-x-0 bottom-0 rounded-t-3xl border-t border-border bg-surface p-4 animate-rise"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-foreground/20" />
            <div className="mb-3 flex items-center justify-between px-1">
              <p className="truncate text-sm font-semibold">{nome}</p>
              <button
                onClick={() => setMais(false)}
                aria-label="Fechar"
                className="p-1 text-muted-foreground"
              >
                <X className="size-4" />
              </button>
            </div>
            {visibleNav
              .filter(
                (item) =>
                  item.to === "/configuracoes" ||
                  visibleNav.filter((entry) => entry.to !== "/configuracoes").indexOf(item) >= 4,
              )
              .map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMais(false)}
                  className="flex items-center gap-3 rounded-xl px-3 py-3.5 text-sm hover:bg-foreground/5"
                >
                  <item.icon className="size-5 text-muted-foreground" />
                  {item.label}
                </Link>
              ))}
            <button
              onClick={sair}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-3.5 text-sm text-destructive hover:bg-foreground/5"
            >
              <LogOut className="size-5" />
              Sair
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
