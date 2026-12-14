export type Participacao = {
  id: string;
  aeronave_id: string;
  percentual_sociedade: number;
  modelo_aeronave: string | null;
  matricula_registro: string | null;
  fabricante: string | null;
  modelo: string | null;
  status: string | null;
  ano: string | null;
  base: string | null;
  url_imagem: string | null;
  tipo_aeronave: string | null;
};

export type Contexto = {
  user: { nome_exibicao: string | null; login: string };
  cliente: { razao_social: string | null; cnpj: string | null; holding: number } | null;
  socio: { nome: string } | null;
  participacoes: Participacao[];
};

export type Despesa = {
  id: string;
  aeronave_id: string;
  data_emissao: string | null;
  data_vencimento: string | null;
  data_pagamento: string | null;
  descricao_despesa: string | null;
  categoria_nome: string | null;
  valor_rateado_centavos: number;
  valor_pago_real_centavos: number;
  status: string;
  tipo: "CLIENTE" | "HOLDING";
  matricula_registro: string | null;
};

export type Financeiro = {
  tipo: "CLIENTE" | "HOLDING";
  despesas: Despesa[];
  resumo: {
    totalCentavos: number;
    pagoCentavos: number;
    abertoCentavos: number;
    abertas: number;
    pagas: number;
  };
};

export type Overview = {
  proximoVoo: {
    id: string;
    origem: string;
    destino: string;
    data_agendada: string;
    horario_previsto_agendamento: string | null;
    status: string;
    matricula_registro: string | null;
  } | null;
  voosRecentes: Array<{
    id: string;
    data_registro: string;
    aerodromo_partida: string;
    aerodromo_chegada: string;
    tempo_total: number;
    tempo_voo: number;
    matricula_registro: string | null;
    custo_centavos: number;
  }>;
  resumo: {
    totalCentavos: number;
    pagoCentavos: number;
    abertoCentavos: number;
    mesCentavos: number;
    abertas: number;
  };
};

export type Solicitacao = {
  id: string;
  aeronave_id: string;
  origem: string;
  destino: string;
  data_agendada: string;
  horario_previsto_agendamento: string | null;
  dias_duracao: number;
  numero_passageiros: number;
  status: string;
  motivo_rejeicao: string | null;
  numero_voo: string | null;
  matricula_registro: string | null;
  modelo: string | null;
  piloto_nome: string | null;
  tempo_voo_minutos: number | null;
  mensagem_confirmacao: string | null;
  criado_em: string;
};

export type Disponibilidade = {
  aeronaves: Array<{
    id: string;
    matricula_registro: string;
    fabricante: string;
    modelo: string;
    consumo_combustivel?: number | string | null;
    velocidade_cruzeiro?: number | string | null;
    velocidade_cruzeiro_kt?: number | string | null;
    tipo_aeronave?: string | null;
    peso_maximo_decolagem?: number | string | null;
    preco_hora?: number | string | null;
  }>;
  reservas: Array<{
    aeronave_id: string;
    data_agendada: string;
    dias_duracao: number;
    status: string;
  }>;
};

export type VooDiario = {
  id: string;
  aeronave_id?: string | null;
  numero_voo: string | null;
  data_registro: string;
  aerodromo_partida: string;
  aerodromo_chegada: string;
  pic_nome: string | null;
  tempo_dep: string | null;
  tempo_pou: string | null;
  tempo_voo: number | null;
  tempo_total: number | null;
  pousos_total: number | null;
  distancia_nm: number | null;
  litros_combustivel_abastecido: number | null;
  matricula_registro: string | null;
  utilizado_por?: string | null;
};

export type AeronaveDashboard = {
  aeronave: {
    id: string;
    cotista_id: string;
    percentual_sociedade: number;
    matricula_registro: string | null;
    fabricante: string | null;
    modelo: string | null;
    tipo_aeronave: string | null;
    ano: string | null;
    base: string | null;
    status: string | null;
    url_imagem: string | null;
  };
  ano: number;
  estatisticas: {
    voos: number;
    etapasRegistradas: number;
    pousos: number;
    horas: number;
    tempoVooHoras: number;
    destinoMaisVisitado: string;
    custoHoraCentavos: number;
    custoTotalCentavos: number;
    /** Custos e tempo operacional AC–COR, mesma apuração do Fechamento Share. */
    custoTotalAeronaveCentavos: number;
    custoCotistaCentavos: number;
    custoHoraAeronaveCentavos: number | null;
    custoHoraCotistaCentavos: number | null;
    horasOperacionaisAeronave: number;
    horasOperacionaisCotista: number;
    /** Tempo de voo DEP–POU, sem confundir com tempo operacional. */
    horasVooAeronave: number;
    horasVooCotista: number;
    vooMaisLongo: { data: string; origem: string; destino: string; horas: number } | null;
  };
  destinosMaisVisitados: Array<{ destino: string; quantidade: number }>;
  usoCota: {
    percentualSociedade: number;
    horasCotista: number;
    etapasCotista: number;
    pousosCotista: number;
    percentualUso: number;
    diferencaPontos: number;
  };
  mensal: Array<{ mes: string; valorCentavos: number; horas: number; custoHoraCentavos: number }>;
  projecaoCustos: {
    fixoCentavos: number;
    variavelPorVooCentavos: number;
    variavelPorHoraCentavos: number;
    extraCentavos: number;
    combustivelCentavos: number;
    naoClassificadosCentavos?: number;
  };
  categorias: Array<{ categoria: string; valorCentavos: number }>;
};

export type LancamentoBalanco = {
  id: string;
  mes: string;
  data_emissao: string | null;
  data_vencimento: string | null;
  descricao_despesa: string | null;
  categoria_nome: string | null;
  tipo_rateio: string | null;
  percentual_sociedade: number | null;
  percentual_uso: number | null;
  valor_total_centavos: number;
  valor_rateado_centavos: number;
  valor_pago_real_centavos: number;
  pago_por: string | null;
  pago_diretamente: number | null;
  status: string | null;
  matricula_registro: string | null;
  fornecedor?: string | null;
};

export type CotistaBalanco = {
  cotista_id: string;
  nome: string;
  percentual_sociedade: number | null;
  matricula_registro: string | null;
  eu: number;
  total_centavos: number;
  pago_centavos: number;
  lancamentos: number;
};

export type Balanco = {
  tipo: string;
  meses: string[];
  lancamentos: LancamentoBalanco[];
  cotistas: CotistaBalanco[];
  /** Conciliação pelo mesmo motor do Financeiro Share; saldos pessoais, sem eventos de terceiros. */
  conciliacao?: {
    status: "PRELIMINAR";
    avisos: string[];
    custoTotalCentavos: number;
    devidoCentavos: number;
    pagoPessoalCentavos: number;
    saldoPessoalCentavos: number;
    aporteCentavos: number;
    posicaoHoldingCentavos: number | null;
    cotistaId?: string;
    compensacoes?: Array<{
      deId: string;
      paraId: string;
      deNome: string;
      paraNome: string;
      valorCentavos: number;
    }>;
  } | null;
};

export type Abastecimento = {
  id: string;
  data: string;
  tipo_combustivel: string | null;
  trecho: string | null;
  local: string | null;
  numero_comanda: string | null;
  numero_nf: string | null;
  litros: number | null;
  valor_unitario_centavos: number | null;
  valor_total_centavos: number | null;
  status: string | null;
  forma_pagamento: string | null;
  data_vencimento_boleto: string | null;
  tem_comanda: number;
  tem_nota: number;
  tem_boleto: number;
  baixa_solicitada: number;
  fornecedor: string | null;
  matricula_registro: string | null;
  voo_data: string | null;
  voo_origem: string | null;
  voo_destino: string | null;
  voo_numero: string | null;
};

export type PortalFeature = "agendamento" | "financeiro" | "aeronave" | "manutencao";
export type PortalAcessoSecundario = {
  id: string;
  login: string;
  nome: string | null;
  permissoes: PortalFeature[] | null;
  criado_em: string | null;
};
export type PortalConfiguracoes = {
  tipo: "cliente" | "socio";
  login_principal: string;
  perfil: {
    nome: string | null;
    endereco: string | null;
    cidade: string | null;
    uf: string | null;
    telefone_financeiro: string | null;
    contato_financeiro: string | null;
    emails: string[];
  };
  acessos: PortalAcessoSecundario[];
};

export type ManutencaoAeronave = {
  aeronave_id: string;
  matricula_registro: string | null;
  fabricante: string | null;
  modelo: string | null;
  ano: string | null;
  horas_atual: number | null;
  proxima_revisao_horas: number | null;
  horas_restantes: number | null;
  modo_celula: string | null;
  diario_ano: number | null;
  diario_mes: number | null;
};
export type ManutencaoRegistro = {
  id: string;
  aeronave_id: string;
  matricula_registro: string | null;
  numero: string | null;
  tipo_manutencao: string;
  objetivo: string | null;
  descricao: string | null;
  data_entrada: string;
  data_saida: string | null;
  horas_celula_entrada: number | null;
  horas_celula_saida: number | null;
  status: string | null;
  mes: number;
  ano: number;
};
export type Manutencao = { aeronaves: ManutencaoAeronave[]; manutencoes: ManutencaoRegistro[] };
