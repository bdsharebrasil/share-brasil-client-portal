/**
 * Estimativa do custo operacional de UMA rota específica (ida e volta).
 * Não representa a mensalidade, crédito ou valor a cobrar ao cotista.
 */
export type EstimativaVooIndividual = {
  total_centavos: number;
  distancia_nm: number;
  tempo_voo_minutos: number;
  ida_e_volta: boolean;
  aviso: string | null;
  modelo_estimativa?: "voo_individual";
  inclui_estrutura_fixa_mensal?: boolean;
  componentes: {
    combustivel_centavos: number;
    manutencao_reservas_centavos: number;
    taxas_centavos: number;
    pernoite_centavos: number;
  };
  componentes_disponiveis?: {
    combustivel: boolean;
    manutencao_reservas: boolean;
    taxas: boolean;
    pernoite: boolean;
  };
  combustivel?: {
    tipo: "JET" | "AVGAS";
    preco_medio: number;
    fonte: string[];
  };
};

export type GrupoCusto =
  "fixos" | "variaveis" | "reservas" | "extras" | "nao_classificados";
export type ResumoCusto = {
  total_centavos: number;
  minutos_voo: number;
  /** Tempo AC–COR usado no custo por hora; DEP–POU permanece separado. */
  minutos_operacionais?: number;
  etapas_atribuidas?: number;
  etapas_sem_tempo: number;
  etapas_sem_tempo_voo?: number;
  custo_hora_centavos: number | null;
  grupos: Record<GrupoCusto, { valor_centavos: number; percentual: number }>;
};
export type CustosPortal = {
  aeronave_id: string;
  meses: string[];
  resumo: { aeronave: ResumoCusto; cotista: ResumoCusto };
  mensal: Array<{ mes: string; aeronave: ResumoCusto; cotista: ResumoCusto }>;
  fontes: { custos: boolean; voos: boolean };
  vinculo: {
    cotista_id: string;
    percentual_sociedade: number;
    matricula_registro: string;
    quantidade_cotas: number;
  };
  premissas: {
    meses_observados: number;
    fixo_anual_centavos: number | null;
    reserva_hora_centavos: number | null;
    taxas_trecho_centavos: number | null;
    viagem_dia_centavos: number | null;
    nao_classificados_centavos: number;
  };
};
export type SimulacaoCustos = {
  distancia_nm: number;
  tempo_voo_minutos: number;
  ida_e_volta: boolean;
  projecao: {
    curto_prazo_centavos: number | null;
    medio_prazo_centavos: number | null;
    longo_prazo_centavos: number | null;
    total_alocado_centavos: number | null;
    subtotal_conhecido_centavos: number;
    custo_hora_centavos: number | null;
    por_passageiro_centavos: number | null;
    fixo_mensal_cotista_centavos: number | null;
    completo: boolean;
    dias: number;
    componentes: {
      combustivel_centavos: number;
      taxas_centavos: number | null;
      viagem_centavos: number | null;
    };
    meses_base: string[];
    meses_observados: number;
    percentual_participacao: number;
    cotas_hipoteticas: number | null;
    passageiros: number;
    pendencias: string[];
    fontes: { fixos: string; taxas: string; viagem: string; reservas: string };
  };
};

export function duracaoCusto(minutos: number): string {
  const total = Math.max(0, Math.round(minutos));
  return `${Math.floor(total / 60)}h ${String(total % 60).padStart(2, "0")}min`;
}

export function percentualCusto(valor: number, total: number): number {
  return total > 0 && Number.isFinite(valor)
    ? Math.max(0, Math.min(100, (valor / total) * 100))
    : 0;
}
