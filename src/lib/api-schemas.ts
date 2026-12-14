import { z } from "zod";

const numeric = z.union([z.number(), z.string().regex(/^-?\d+(?:\.\d+)?$/)]).transform(Number);
export const integerCents = numeric.pipe(z.number().int().safe());

// Adaptador do contrato legado: valor_total/valor_unitario chegam em REAIS.
// Novas respostas devem preferir campos explícitos *_centavos.
export function reaisParaCentavos(value: unknown): number {
  const text = z
    .union([z.number().finite(), z.string().regex(/^-?\d+(?:\.\d{1,2})?$/)])
    .parse(value)
    .toString();
  const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) throw new Error("valor_monetario_invalido");
  const cents = Number(
    (BigInt(match[2]!) * 100n + BigInt((match[3] ?? "").padEnd(2, "0"))) * (match[1] ? -1n : 1n),
  );
  return integerCents.parse(cents);
}
const record = z.object({}).passthrough();
const expense = z
  .object({
    id: z.string(),
    status: z.string(),
    valor_rateado_centavos: integerCents,
    valor_pago_real_centavos: integerCents,
  })
  .passthrough();
const summary = z
  .object({
    totalCentavos: integerCents,
    pagoCentavos: integerCents,
    abertoCentavos: integerCents,
  })
  .passthrough();
const user = z.object({ id: z.string(), login: z.string() }).passthrough();
const costSummary = z.object({
  total_centavos: integerCents,
  minutos_voo: z.number().int().nonnegative(),
  minutos_operacionais: z.number().int().nonnegative().optional(),
  etapas_atribuidas: z.number().int().nonnegative().optional(),
  etapas_sem_tempo: z.number().int().nonnegative(),
  etapas_sem_tempo_voo: z.number().int().nonnegative().optional(),
  custo_hora_centavos: integerCents.nullable(),
  grupos: z.object(
    Object.fromEntries(
      ["fixos", "variaveis", "reservas", "extras", "nao_classificados"].map((key) => [
        key,
        z.object({
          valor_centavos: integerCents,
          percentual: z.number().finite(),
        }),
      ]),
    ),
  ),
});
const schemas: Record<string, z.ZodTypeAny> = {
  "financeiro/custos": z.object({
    aeronave_id: z.string(),
    meses: z.array(z.string()),
    resumo: z.object({ aeronave: costSummary, cotista: costSummary }),
    mensal: z.array(
      z.object({
        mes: z.string(),
        aeronave: costSummary,
        cotista: costSummary,
      }),
    ),
    fontes: z.object({ custos: z.boolean(), voos: z.boolean() }),
    vinculo: z.object({
      cotista_id: z.string(),
      percentual_sociedade: numeric,
      matricula_registro: z.string(),
      quantidade_cotas: numeric,
    }),
    premissas: z.object({
      meses_observados: z.number().int().nonnegative(),
      fixo_anual_centavos: integerCents.nullable(),
      reserva_hora_centavos: integerCents.nullable(),
      taxas_trecho_centavos: integerCents.nullable(),
      viagem_dia_centavos: integerCents.nullable(),
      nao_classificados_centavos: integerCents,
    }),
  }),
  login: z.object({ user, expires_at: z.string() }).passthrough(),
  me: z.object({ user }).passthrough(),
  financeiro: z
    .object({
      despesas: z.array(expense),
      resumo: z
        .object({
          totalCentavos: integerCents,
          pagoCentavos: integerCents,
          abertoCentavos: integerCents,
          abertas: z.number().int().nonnegative(),
          pagas: z.number().int().nonnegative(),
        })
        .passthrough(),
    })
    .passthrough(),
  overview: z
    .object({
      proximoVoo: record.nullable(),
      voosRecentes: z.array(z.object({ custo_centavos: integerCents }).passthrough()),
      resumo: summary.extend({
        mesCentavos: integerCents,
        abertas: z.number().int().nonnegative(),
      }),
    })
    .passthrough(),
  balanco: z
    .object({
      meses: z.array(z.string()),
      lancamentos: z.array(
        expense.omit({ status: true }).extend({ valor_total_centavos: integerCents }),
      ),
      cotistas: z.array(
        z.object({ total_centavos: integerCents, pago_centavos: integerCents }).passthrough(),
      ),
      conciliacao: z
        .object({
          status: z.literal("PRELIMINAR"),
          avisos: z.array(z.string()),
          custoTotalCentavos: integerCents,
          devidoCentavos: integerCents,
          pagoPessoalCentavos: integerCents,
          saldoPessoalCentavos: integerCents,
          aporteCentavos: integerCents,
          posicaoHoldingCentavos: integerCents.nullable(),
          cotistaId: z.string().optional(),
          compensacoes: z
            .array(
              z.object({
                deId: z.string(),
                paraId: z.string(),
                deNome: z.string(),
                paraNome: z.string(),
                valorCentavos: integerCents,
              }),
            )
            .optional(),
        })
        .nullable()
        .optional(),
    })
    .passthrough(),
  abastecimentos: z
    .object({
      abastecimentos: z.array(z.object({ id: z.string() }).passthrough()),
    })
    .passthrough(),
  "simulador/voo": z
    .object({
      total_centavos: integerCents.pipe(z.number().nonnegative()),
      distancia_nm: z.number().positive(),
      tempo_voo_minutos: z.number().positive(),
      projecao: z
        .object({
          curto_prazo_centavos: integerCents.nullable(),
          medio_prazo_centavos: integerCents.nullable(),
          longo_prazo_centavos: integerCents.nullable(),
          total_alocado_centavos: integerCents.nullable(),
          subtotal_conhecido_centavos: integerCents,
          custo_hora_centavos: integerCents.nullable(),
          por_passageiro_centavos: integerCents.nullable(),
          fixo_mensal_cotista_centavos: integerCents.nullable(),
          completo: z.boolean(),
          dias: z.number().int().positive(),
          passageiros: z.number().int().positive(),
          componentes: z.object({
            combustivel_centavos: integerCents,
            taxas_centavos: integerCents.nullable(),
            viagem_centavos: integerCents.nullable(),
          }),
          meses_base: z.array(z.string()).min(1),
          meses_observados: z.number().int().nonnegative(),
          percentual_participacao: z.number().positive().max(100),
          cotas_hipoteticas: z.number().int().positive().nullable(),
          pendencias: z.array(z.string()),
          fontes: z.object({
            fixos: z.string(),
            taxas: z.string(),
            viagem: z.string(),
            reservas: z.string(),
          }),
        })
        .optional(),
    })
    .passthrough(),
};
function normalizeMoney(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(normalizeMoney);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      /(?:_centavos|Centavos)$/.test(key) && item != null
        ? integerCents.parse(item)
        : normalizeMoney(item),
    ]),
  );
}
export function parseApiResponse(path: string, value: unknown): unknown {
  const route = path.split("?")[0]!;
  const parsed = schemas[route]?.parse(value) ?? record.or(z.array(z.unknown())).parse(value);
  if (route === "diario-bordo") {
    const result = parsed as Record<string, unknown>;
    const normalizeFlight = (flight: unknown) => {
      if (!flight || typeof flight !== "object" || Array.isArray(flight)) return flight;
      const row = flight as Record<string, unknown>;
      const raw = row["distancia_nm"] ?? row["distanciaNm"] ?? row["distancia"];
      const distance = typeof raw === "string" ? Number(raw.trim().replace(",", ".")) : Number(raw);
      return {
        ...row,
        distancia_nm: Number.isFinite(distance) && distance > 0 ? distance : null,
      };
    };
    for (const key of ["voos", "voos_emprestimo"]) {
      if (Array.isArray(result[key])) result[key] = (result[key] as unknown[]).map(normalizeFlight);
    }
  }
  if (route === "abastecimentos") {
    const result = parsed as { abastecimentos: Record<string, unknown>[] };
    result.abastecimentos = result.abastecimentos.map(
      ({ valor_total, valor_unitario, ...item }) => ({
        ...item,
        valor_total_centavos:
          item["valor_total_centavos"] ??
          (valor_total == null ? null : reaisParaCentavos(valor_total)),
        valor_unitario_centavos:
          item["valor_unitario_centavos"] ??
          (valor_unitario == null ? null : reaisParaCentavos(valor_unitario)),
      }),
    );
  }
  return normalizeMoney(parsed);
}
