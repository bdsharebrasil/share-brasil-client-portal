import {
  createFileRoute,
  Link,
  Outlet,
  redirect,
  useNavigate,
  useRouterState,
} from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import {
  CalendarClock,
  Home,
  LogOut,
  Loader2,
  Menu,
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
import { ClimaHora } from "@/components/portal/ClimaHora";
import { AeronaveSelecionadaProvider } from "@/lib/aeronave-selecionada";
import { nomeCliente, useContexto, useOverview, usePortalMe, useSolicitacoes } from "@/lib/queries";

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
  const [menuAberto, setMenuAberto] = useState(false);
  const nome = nomeCliente(ctx);
  const principal = Boolean(user && !user.principal_id);
  useRealtimeNotifications(Boolean(identity?.user));
  const canSee = (feature: (typeof NAV)[number]["feature"]) =>
    !feature ||
    Boolean(user && (principal || user.permissoes == null || user.permissoes.includes(feature)));
  const visibleNav = NAV.filter(
    (item) => canSee(item.feature) && (!("primaryOnly" in item) || principal),
  );
  const requestedItem = NAV.find((item) => path === item.to || path.startsWith(`${item.to}/`));
  const ActiveIcon = requestedItem?.icon;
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
    <div className="portal-shell pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
      <aside className={`portal-sidebar ${menuAberto ? "portal-sidebar-open" : ""}`}>
        <div className="brand">
          <img src={icon} alt="" className="size-[38px] rounded-xl object-contain" />
          <div>
            <strong>Portal Cliente</strong>
            <span>Share Brasil</span>
          </div>
          <button
            aria-label="Fechar menu"
            className="close-menu"
            onClick={() => setMenuAberto(false)}
            type="button"
          >
            <X size={21} />
          </button>
        </div>

        <nav className="side-nav" aria-label="Navegação principal">
          <span className="nav-label">MENU PRINCIPAL</span>
          {visibleNav.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={ativo(item.to) ? "active" : ""}
              aria-current={ativo(item.to) ? "page" : undefined}
              onClick={() => setMenuAberto(false)}
            >
              <item.icon size={18} strokeWidth={1.8} />
              <span>{item.label}</span>
              {ativo(item.to) && <i />}
            </Link>
          ))}
        </nav>

        {canSee("agendamento") && (
          <Link to="/agendamento" className="portal-schedule" onClick={() => setMenuAberto(false)}>
            <Plane size={15} /> Agendar voo
          </Link>
        )}

        <div className="account-card">
          <div className="mx-2">
            <strong>{nome || "Carregando…"}</strong>
            <small>Cliente Share Brasil</small>
          </div>
          <button aria-label="Sair da conta" onClick={sair} type="button">
            <LogOut size={17} />
          </button>
        </div>
      </aside>

      {menuAberto && (
        <button
          aria-label="Fechar menu"
          className="menu-backdrop"
          onClick={() => setMenuAberto(false)}
          type="button"
        />
      )}

      <div className="portal-content">
        <header className="mobile-header">
          <button aria-label="Abrir menu" onClick={() => setMenuAberto(true)} type="button">
            <Menu size={22} />
          </button>
          <div className="mobile-brand mobile-brand-centered">
            <img src={icon} alt="" className="size-[30px] rounded-lg object-contain" />
            <strong>Share Brasil</strong>
          </div>
          <ClimaHora />
        </header>

        <header className="portal-topbar">
          <div className="portal-topbar-title">
            <span className="portal-topbar-kicker">
              SHARE BRASIL <i /> PORTAL DO COTISTA
            </span>
            <div className="portal-topbar-current">
              {ActiveIcon && <ActiveIcon aria-hidden="true" />}
              <h1>{requestedItem?.label ?? "Portal do cliente"}</h1>
            </div>
          </div>
          <div className="portal-topbar-meta">
            <span className="portal-topbar-user">{nome || "Cliente Share Brasil"}</span>
            <ClimaHora className="portal-weather" />
          </div>
        </header>

        <main className="min-w-0 overflow-x-clip pb-28 lg:pb-0">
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
            <AeronaveSelecionadaProvider aeronaves={ctx?.participacoes ?? []}>
              <Outlet />
            </AeronaveSelecionadaProvider>
          )}
        </main>
      </div>

      <nav className="bottom-nav" aria-label="Navegação móvel">
        {visibleNav.slice(0, 4).map((item) => (
          <Link
            key={item.to}
            to={item.to}
            className={ativo(item.to) ? "active" : ""}
            aria-current={ativo(item.to) ? "page" : undefined}
            onClick={() => setMenuAberto(false)}
          >
            <item.icon size={19} />
            <span>{item.short}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}

function useRealtimeNotifications(enabled: boolean) {
  const overview = useOverview();
  const solicitacoes = useSolicitacoes();
  const previous = useRef<Map<string, string> | null>(null);
  const previousFlightStatus = useRef<string | null>(null);
  const flightStatus = overview.data?.proximoVoo?.status;
  const flightRoute = overview.data?.proximoVoo
    ? `${overview.data.proximoVoo.origem} → ${overview.data.proximoVoo.destino}`
    : "";

  useEffect(() => {
    if (!enabled || !solicitacoes.data) return;
    const current = new Map(solicitacoes.data.map((item) => [item.id, item.status]));
    if (!previous.current) {
      previous.current = current;
      return;
    }
    for (const item of solicitacoes.data) {
      const oldStatus = previous.current.get(item.id);
      if (oldStatus && oldStatus !== item.status) {
        const route = `${item.origem} → ${item.destino}`;
        toast.info(`Atualização no voo ${route}`, { description: `Status: ${item.status}` });
      }
    }
    const known = previous.current;
    for (const item of solicitacoes.data) {
      if (!known.has(item.id)) {
        toast.success("Nova solicitação de voo", {
          description: `${item.origem} → ${item.destino} foi adicionada ao seu portal.`,
        });
      }
    }
    previous.current = current;
  }, [enabled, solicitacoes.data]);

  useEffect(() => {
    if (!enabled || !flightStatus) return;
    if (previousFlightStatus.current === null) {
      previousFlightStatus.current = flightStatus;
      return;
    }
    const changed = previousFlightStatus.current !== flightStatus;
    previousFlightStatus.current = flightStatus;
    if (!changed) return;
    if (flightStatus === "em_voo" || flightStatus === "EM_VOO") {
      toast.info("Sua aeronave está em voo", { description: flightRoute });
    }
  }, [enabled, flightRoute, flightStatus]);
}
