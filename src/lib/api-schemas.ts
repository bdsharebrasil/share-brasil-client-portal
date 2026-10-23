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
const schemas: Record<string, z.ZodTypeAny> = {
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
    })
    .passthrough(),
  abastecimentos: z
    .object({ abastecimentos: z.array(z.object({ id: z.string() }).passthrough()) })
    .passthrough(),
  "simulador/voo": z
    .object({
      total_centavos: integerCents.pipe(z.number().nonnegative()),
      distancia_nm: z.number().positive(),
      tempo_voo_minutos: z.number().positive(),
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
