import { useSyncExternalStore } from "react";

export type PortalUser = {
  id: string;
  login: string;
  nome_exibicao: string | null;
  url_avatar: string | null;
  cliente_id: string | null;
  socio_id: string | null;
  principal_id: string | null;
  permissoes: Array<"agendamento" | "financeiro" | "aeronave" | "manutencao"> | null;
};

export type PortalSession = { token: string; expires_at: string; user: PortalUser };

const KEY = "share-portal-session";
const listeners = new Set<() => void>();
let cache: PortalSession | null | undefined;

function read(): PortalSession | null {
  if (typeof window === "undefined") return null;
  if (cache !== undefined) return cache;
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as PortalSession) : null;
    cache = parsed && Date.parse(parsed.expires_at) > Date.now() ? parsed : null;
  } catch {
    cache = null;
  }
  return cache;
}

export function getSession() {
  return read();
}

export function setSession(session: PortalSession | null) {
  cache = session;
  if (session) window.localStorage.setItem(KEY, JSON.stringify(session));
  else window.localStorage.removeItem(KEY);
  listeners.forEach((l) => l());
}

export function useSession() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    read,
    () => null,
  );
}
