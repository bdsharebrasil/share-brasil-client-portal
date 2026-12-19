import { useQuery } from "@tanstack/react-query";
import { api } from "./api";
import { buscarTemperatura } from "./clima";
import type {
  Abastecimento,
  AeronaveDashboard,
  Balanco,
  Contexto,
  Disponibilidade,
  Financeiro,
  Manutencao,
  Overview,
  PortalConfiguracoes,
  Solicitacao,
  VooDiario,
} from "./portal-types";
import type { PortalUser } from "./session";

export const usePortalMe = () =>
  useQuery({
    queryKey: ["portal-me"],
    queryFn: () => api<{ user: PortalUser }>("me"),
    staleTime: 30_000,
    refetchOnWindowFocus: true,
    retry: false,
  });

export const useClima = () =>
  useQuery({
    queryKey: ["clima"],
    queryFn: () => buscarTemperatura(),
    staleTime: 10 * 60_000,
    refetchInterval: 10 * 60_000,
    retry: false,
  });

export const useContexto = () =>
  useQuery({
    queryKey: ["contexto"],
    queryFn: () => api<Contexto>("contexto"),
    staleTime: 5 * 60_000,
  });
export const useOverview = () =>
  useQuery({
    queryKey: ["overview"],
    queryFn: () => api<Overview>("overview"),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });
export const useFinanceiro = (enabled = true) =>
  useQuery({ queryKey: ["financeiro"], queryFn: () => api<Financeiro>("financeiro"), enabled });
export const useSolicitacoes = () =>
  useQuery({
    queryKey: ["solicitacoes"],
    queryFn: () => api<Solicitacao[]>("solicitacoes"),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });
export const useDiario = (aeronaveId: string, ano: number, mes: number | null) => {
  const mesInicial = String(mes ?? 1).padStart(2, "0");
  const mesFinal = String(mes ?? 12).padStart(2, "0");
  const ultimoDia = new Date(Date.UTC(ano, mes ?? 12, 0)).getUTCDate();
  const params = new URLSearchParams({
    aeronave_id: aeronaveId,
    de: `${ano}-${mesInicial}-01`,
    ate: `${ano}-${mesFinal}-${ultimoDia}`,
  });
  return useQuery({
    queryKey: ["diario", aeronaveId, ano, mes],
    queryFn: () =>
      api<{ voos: VooDiario[]; voos_emprestimo?: VooDiario[] }>(`diario-bordo?${params}`),
    enabled: Boolean(aeronaveId),
    retry: false,
  });
};
export const useManutencao = (enabled = true) =>
  useQuery({
    queryKey: ["manutencao"],
    queryFn: () => api<Manutencao>("manutencao"),
    enabled,
    retry: false,
    staleTime: 60_000,
  });
export const useAeronaveDashboard = (aeronaveId: string, ano: number, meses: number[] = []) => {
  const mesesKey = [...new Set(meses)].sort((a, b) => a - b).join(",");
  return useQuery({
    queryKey: ["aeronave-dashboard", aeronaveId, ano, mesesKey],
    queryFn: () => {
      const query = new URLSearchParams({ ano: String(ano) });
      if (mesesKey) query.set("meses", mesesKey);
      return api<AeronaveDashboard>(
        `aeronave/${encodeURIComponent(aeronaveId)}/dashboard?${query.toString()}`,
      );
    },
    enabled: Boolean(aeronaveId),
    retry: false,
    staleTime: 60_000,
  });
};
export const useAeronaveRastreio = (aeronaveId: string, enabled = true) =>
  useQuery({
    queryKey: ["aeronave-rastreio", aeronaveId],
    queryFn: () =>
      api<{
        status: "em_voo" | "sem_voo";
        posicao?: {
          lat: number;
          lon: number;
          altitude_ft: number | null;
          velocidade_kt: number | null;
          rumo_graus: number | null;
          atualizado_ha_s: number;
        } | null;
      }>(`aeronave/${encodeURIComponent(aeronaveId)}/rastreio`),
    enabled: Boolean(aeronaveId) && enabled,
    staleTime: 10_000,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
    retry: false,
  });
export const usePortalConfiguracoes = () =>
  useQuery({
    queryKey: ["portal-configuracoes"],
    queryFn: () => api<PortalConfiguracoes>("configuracoes"),
    retry: false,
  });
export const useBaixas = () =>
  useQuery({ queryKey: ["baixas"], queryFn: () => api<{ ids: string[] }>("baixas"), retry: false });

export const useDisponibilidade = (de: string, ate: string) =>
  useQuery({
    queryKey: ["disponibilidade", de, ate],
    queryFn: () => api<Disponibilidade>(`disponibilidade?de=${de}&ate=${ate}`),
  });

export const useBalanco = (meses: string[], aeronaveId: string) =>
  useQuery({
    queryKey: ["balanco", aeronaveId, [...meses].sort().join(",")],
    queryFn: () =>
      api<Balanco>(
        `balanco?${new URLSearchParams({
          aeronave_id: aeronaveId,
          meses: [...meses].sort().join(","),
        })}`,
      ),
    retry: false,
    enabled: Boolean(aeronaveId) && meses.length > 0,
  });

export const useAbastecimentos = (meses: string[]) =>
  useQuery({
    queryKey: ["abastecimentos", [...meses].sort().join(",")],
    queryFn: () =>
      api<{ abastecimentos: Abastecimento[] }>(
        `abastecimentos?meses=${[...meses].sort().join(",")}`,
      ),
    retry: false,
    enabled: meses.length > 0,
  });

export function nomeCliente(ctx?: Contexto) {
  return (
    ctx?.cliente?.razao_social ||
    ctx?.socio?.nome ||
    ctx?.user.nome_exibicao ||
    ctx?.user.login ||
    ""
  );
}
