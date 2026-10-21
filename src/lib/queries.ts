import { useQuery } from "@tanstack/react-query";
import { api } from "./api";
import type { Abastecimento, Balanco, Contexto, Disponibilidade, Financeiro, Manutencao, Overview, Solicitacao, VooDiario } from "./portal-types";

export const useContexto = () => useQuery({ queryKey: ["contexto"], queryFn: () => api<Contexto>("contexto"), staleTime: 5 * 60_000 });
export const useOverview = () => useQuery({ queryKey: ["overview"], queryFn: () => api<Overview>("overview") });
export const useFinanceiro = () => useQuery({ queryKey: ["financeiro"], queryFn: () => api<Financeiro>("financeiro") });
export const useSolicitacoes = () => useQuery({ queryKey: ["solicitacoes"], queryFn: () => api<Solicitacao[]>("solicitacoes") });
export const useDiario = () => useQuery({ queryKey: ["diario"], queryFn: () => api<{ voos: VooDiario[] }>("diario-bordo"), retry: false });
export const useManutencao = () => useQuery({ queryKey: ["manutencao"], queryFn: () => api<Manutencao>("manutencao"), retry: false, staleTime: 60_000 });
export const useBaixas = () => useQuery({ queryKey: ["baixas"], queryFn: () => api<{ ids: string[] }>("baixas"), retry: false });

export const useDisponibilidade = (de: string, ate: string) =>
  useQuery({ queryKey: ["disponibilidade", de, ate], queryFn: () => api<Disponibilidade>(`disponibilidade?de=${de}&ate=${ate}`) });

export const useBalanco = (meses: string[]) =>
  useQuery({
    queryKey: ["balanco", [...meses].sort().join(",")],
    queryFn: () => api<Balanco>(`balanco?meses=${[...meses].sort().join(",")}`),
    retry: false,
    enabled: meses.length > 0,
  });

export const useAbastecimentos = (meses: string[]) =>
  useQuery({
    queryKey: ["abastecimentos", [...meses].sort().join(",")],
    queryFn: () => api<{ abastecimentos: Abastecimento[] }>(`abastecimentos?meses=${[...meses].sort().join(",")}`),
    retry: false,
    enabled: meses.length > 0,
  });

export function nomeCliente(ctx?: Contexto) {
  return ctx?.cliente?.razao_social || ctx?.socio?.nome || ctx?.user.nome_exibicao || ctx?.user.login || "";
}
