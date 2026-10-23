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
export type PortalSession = { expires_at?: string; user: PortalUser };
const listeners = new Set<() => void>();
let cache: PortalSession | null = null;
export function getSession() {
  return cache;
}
export function setSession(session: PortalSession | null) {
  cache = session;
  // Remove o token legado. A sessão nova existe somente no cookie httpOnly.
  try {
    window.localStorage.removeItem("share-portal-session");
  } catch {
    /* armazenamento bloqueado */
  }
  listeners.forEach((fn) => fn());
}
export function useSession() {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    getSession,
    () => null,
  );
}
