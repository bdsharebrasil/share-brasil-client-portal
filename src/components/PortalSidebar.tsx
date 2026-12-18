import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ChevronsLeft, ChevronsRight, LogOut, Plane, X, type LucideIcon } from "lucide-react";
import "./portal-sidebar.css";

export type PortalRoute =
  | "/inicio"
  | "/agendamento"
  | "/financeiro"
  | "/aeronave"
  | "/manutencao"
  | "/configuracoes";

export type PortalNavItem = { to: PortalRoute; label: string; icon: LucideIcon };
export type PortalNavGroup = { label: string; items: PortalNavItem[] };

type Props = {
  groups: PortalNavGroup[];
  path: string;
  nome: string;
  logo: string;
  canSchedule: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onLogout: () => void;
};

const STORAGE_KEY = "portal-sidebar-collapsed";

function readCollapsed() {
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function iniciais(nome: string) {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  return ((partes[0]?.[0] ?? "") + (partes.length > 1 ? partes[partes.length - 1]![0]! : "")).toUpperCase();
}

export function PortalSidebar({
  groups,
  path,
  nome,
  logo,
  canSchedule,
  mobileOpen,
  onCloseMobile,
  onLogout,
}: Props) {
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const ativo = (to: string) => path === to || path.startsWith(`${to}/`);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onCloseMobile();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen, onCloseMobile]);

  const toggle = () =>
    setCollapsed((current) => {
      const next = !current;
      try {
        localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
      } catch {
        /* armazenamento indisponível: o estado vale só nesta sessão */
      }
      return next;
    });

  return (
    <aside
      id="portal-sidebar"
      className="ps"
      aria-label="Menu do portal"
      data-collapsed={collapsed}
      data-open={mobileOpen}
    >
      <div className="ps-head">
        <img src={logo} alt="" className="ps-logo" />
        <div className="ps-brand ps-text">
          <strong>Portal Cliente</strong>
          <span>Share Brasil</span>
        </div>
        <button type="button" className="ps-close" aria-label="Fechar menu" onClick={onCloseMobile}>
          <X size={20} />
        </button>
      </div>

      <nav className="ps-nav" aria-label="Navegação principal">
        {groups.map((group) => (
          <div className="ps-group" key={group.label}>
            <span className="ps-label ps-text">{group.label}</span>
            <ul>
              {group.items.map((item) => {
                const active = ativo(item.to);
                return (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      className="ps-link"
                      data-active={active}
                      aria-current={active ? "page" : undefined}
                      title={collapsed ? item.label : undefined}
                      onClick={onCloseMobile}
                    >
                      <item.icon size={19} strokeWidth={1.8} aria-hidden="true" />
                      <span className="ps-text">{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}

        {canSchedule && (
          <Link
            to="/agendamento"
            className="ps-cta"
            title={collapsed ? "Agendar voo" : undefined}
            onClick={onCloseMobile}
          >
            <Plane size={17} aria-hidden="true" />
            <span className="ps-text">Agendar voo</span>
          </Link>
        )}
      </nav>

      <div className="ps-foot">
        <button
          type="button"
          className="ps-toggle"
          aria-controls="portal-sidebar"
          aria-expanded={!collapsed}
          aria-label={collapsed ? "Expandir menu" : "Recolher menu"}
          onClick={toggle}
        >
          {collapsed ? <ChevronsRight size={18} /> : <ChevronsLeft size={18} />}
          <span className="ps-text">Recolher menu</span>
        </button>

        <div className="ps-account">
          <span className="ps-avatar" aria-hidden="true">
            {iniciais(nome) || "SB"}
          </span>
          <div className="ps-text ps-account-text">
            <strong>{nome || "Carregando…"}</strong>
            <small>Cliente Share Brasil</small>
          </div>
          <button type="button" className="ps-logout" aria-label="Sair da conta" onClick={onLogout}>
            <LogOut size={17} />
          </button>
        </div>
      </div>
    </aside>
  );
}
