import { useEffect, useState, type ComponentType, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Loader2 } from "lucide-react";
import { api, mensagemErro } from "@/lib/api";
import { useAeronaveSelecionada } from "@/lib/aeronave-selecionada";
import { hojeBrasilia } from "@/lib/clock";
import { centavos, mesLabel, ultimosMeses } from "@/lib/format";
import {
  duracaoCusto,
  type CustosPortal,
  type SimulacaoCustos,
} from "@/lib/custos-portal";
import "./custos-portal.css";

type Aeroporto = { code: string; label: string };
type Pedido = {
  aeronave_id: string;
  origem: string;
  destino: string;
  ida_e_volta: boolean;
  dias_jornada: number;
  dias_fora: number;
  passageiros: number;
  horas_ano: number;
  incluir_estrutura: true;
  quantidade_cotas?: number;
};
export function SimuladorCustosVoo({
  CampoAerodromo,
}: {
  CampoAerodromo: ComponentType<{
    label: string;
    value: Aeroporto | null;
    onChange: (v: Aeroporto | null) => void;
    excluded?: string | undefined;
  }>;
}) {
  const { aeronaveId, aeronave } = useAeronaveSelecionada();
  const [origem, setOrigem] = useState<Aeroporto | null>(null);
  const [destino, setDestino] = useState<Aeroporto | null>(null);
  const [horas, setHoras] = useState<number | null>(null);
  const [cotas, setCotas] = useState("real");
  const [dias, setDias] = useState(1);
  const [passageiros, setPassageiros] = useState(1);
  const [idaVolta, setIdaVolta] = useState(true);
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const mesAnterior = ultimosMeses(2, hojeBrasilia())[1]!;
  const meses = ultimosMeses(12, `${mesAnterior}-01`).sort();
  const mesesChave = meses.join(",");
  const base = useQuery({
    queryKey: ["financeiro-custos", aeronaveId, mesesChave],
    queryFn: ({ signal }) =>
      api<CustosPortal>(
        `financeiro/custos?${new URLSearchParams({ aeronave_id: aeronaveId, meses: mesesChave })}`,
        { signal },
      ),
    enabled: Boolean(aeronaveId),
    retry: false,
    staleTime: 60_000,
  });
  const horasObservadas = base.data
    ? Math.round(base.data.resumo.cotista.minutos_voo / 60)
    : 0;
  const horasAno = horas ?? (horasObservadas > 0 ? horasObservadas : 0);
  const percentual =
    cotas === "real"
      ? base.data?.vinculo.percentual_sociedade
      : 100 / Number(cotas);
  const atual: Pedido = {
    aeronave_id: aeronaveId,
    origem: origem?.code ?? "",
    destino: destino?.code ?? "",
    ida_e_volta: idaVolta,
    dias_jornada: dias,
    dias_fora: dias - 1,
    passageiros,
    horas_ano: horasAno,
    incluir_estrutura: true,
    ...(cotas !== "real" ? { quantidade_cotas: Number(cotas) } : {}),
  };
  const atualizado =
    pedido !== null && JSON.stringify(pedido) === JSON.stringify(atual);
  const simulacao = useQuery({
    queryKey: ["simulador-custos-voo", pedido],
    queryFn: ({ signal }) =>
      api<SimulacaoCustos>("simulador/voo", {
        method: "POST",
        body: JSON.stringify(pedido),
        signal,
      }),
    enabled: atualizado,
    retry: false,
    staleTime: 60_000,
  });
  useEffect(() => {
    setPedido(null);
    setHoras(null);
    setCotas("real");
  }, [aeronaveId]);
  const resultado = atualizado ? simulacao.data : undefined;
  const p = resultado?.projecao;
  const calcular = (e: FormEvent) => {
    e.preventDefault();
    if (origem && destino && horasAno > 0) setPedido(atual);
  };
  const valor = (v: number | null) =>
    v === null ? "Não informado" : centavos(v);
  return (
    <section className="custos-portal" aria-label="Simulador de custo de voo">
      <header className="cp-intro">
        <h2>O custo, antes do embarque.</h2>
        <p className="cp-muted">
          Mude a rota e o uso anual para entender as três camadas de custo da{" "}
          {aeronave?.matricula_registro || "sua aeronave"}.
        </p>
      </header>
      <div className="cp-simulator">
        <form className="cp-panel cp-form" onSubmit={calcular}>
          <div className="cp-form-grid">
            <CampoAerodromo
              label="Origem"
              value={origem}
              onChange={setOrigem}
              excluded={destino?.code}
            />
            <CampoAerodromo
              label="Destino"
              value={destino}
              onChange={setDestino}
              excluded={origem?.code}
            />
          </div>
          <label className="cp-field">
            Seu uso anual planejado
            <strong>
              {horasAno
                ? `${horasAno} horas por cotista`
                : "Informe quantas horas pretende voar"}
            </strong>
            <input
              aria-label="Horas anuais planejadas"
              type="range"
              min={1}
              max={Math.max(400, horasAno)}
              step={1}
              value={horasAno || 1}
              onChange={(e) => setHoras(Number(e.target.value))}
            />
            <input
              aria-label="Informar horas anuais"
              type="number"
              min={1}
              max={2000}
              required
              value={horasAno || ""}
              onChange={(e) => setHoras(Number(e.target.value))}
            />
          </label>
          <p className="cp-muted">
            Os custos fixos se distribuem pelas suas horas de uso.{" "}
            {horas === null && horasObservadas > 0
              ? "Valor inicial: suas horas registradas nos últimos 12 meses completos."
              : "Ajuste seu planejamento para comparar o custo por hora."}
          </p>
          <div className="cp-form-grid">
            <label className="cp-field">
              Quantidade de cotas
              <select
                aria-label="Quantidade de cotas da simulação"
                value={cotas}
                onChange={(e) => setCotas(e.target.value)}
              >
                <option value="real">
                  {base.data
                    ? `${base.data.vinculo.quantidade_cotas} cotas ativas · sua participação real`
                    : "Carregando participação real…"}
                </option>
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? "cota" : "cotas iguais"} · cenário
                  </option>
                ))}
              </select>
            </label>
            <label className="cp-field">
              Dias de jornada
              <input
                type="number"
                min={1}
                max={31}
                required
                value={dias}
                onChange={(e) => setDias(Number(e.target.value))}
              />
            </label>
          </div>
          <p className="cp-muted">
            {cotas === "real"
              ? `Participação cadastrada: ${percentual?.toLocaleString("pt-BR", { maximumFractionDigits: 2 }) ?? "—"}%.`
              : `Cenário hipotético: ${percentual?.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}% dos custos fixos. Seu cadastro e rateio permanecem os mesmos.`}
          </p>
          <label className="cp-field">
            Passageiros
            <input
              type="number"
              min={1}
              max={20}
              required
              value={passageiros}
              onChange={(e) => setPassageiros(Number(e.target.value))}
            />
          </label>
          <label className="cp-check">
            <input
              type="checkbox"
              checked={idaVolta}
              onChange={(e) => setIdaVolta(e.target.checked)}
            />
            Ida e volta na mesma rota
          </label>
          <button
            className="cp-button cp-primary"
            type="submit"
            aria-label="Calcular minha simulação"
            disabled={
              !aeronaveId ||
              !origem ||
              !destino ||
              origem.code === destino.code ||
              horasAno < 1 ||
              base.isLoading ||
              Boolean(base.error) ||
              (atualizado && simulacao.isFetching)
            }
          >
            {atualizado && simulacao.isFetching ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <>
                Calcular minha simulação <ArrowUpRight size={16} />
              </>
            )}
          </button>
          {base.error && (
            <div role="alert">
              <p>{mensagemErro(base.error)}</p>
              <button
                className="cp-button"
                type="button"
                onClick={() => void base.refetch()}
              >
                Recarregar dados da aeronave
              </button>
            </div>
          )}
        </form>
        <div
          className="cp-panel cp-result"
          aria-live="polite"
          aria-busy={atualizado && simulacao.isFetching}
        >
          {p && resultado ? (
            <>
              <p className="cp-route">
                {origem?.code} → {destino?.code}
                {idaVolta ? ` → ${origem?.code}` : ""}
              </p>
              <strong className="cp-result-total">
                {centavos(
                  p.total_alocado_centavos ?? p.subtotal_conhecido_centavos,
                )}
              </strong>
              <p className="cp-muted">
                {p.completo
                  ? "Custo alocado à viagem"
                  : "Estimativa parcial · subtotal dos custos conhecidos"}{" "}
                · {duracaoCusto(resultado.tempo_voo_minutos)} estimadas
                <br />
                {Math.round(
                  resultado.distancia_nm * 1.852 * (idaVolta ? 2 : 1),
                ).toLocaleString("pt-BR")}{" "}
                km · {p.dias} dia(s) · {p.passageiros} passageiro(s)
              </p>
              <dl className="cp-layers">
                <div>
                  <dt>
                    Curto prazo<small>Combustível e despesas de viagem</small>
                  </dt>
                  <dd>{valor(p.curto_prazo_centavos)}</dd>
                </div>
                <div>
                  <dt>
                    Médio prazo<small>Sua parcela da estrutura fixa</small>
                  </dt>
                  <dd>{valor(p.medio_prazo_centavos)}</dd>
                </div>
                <div>
                  <dt>
                    Longo prazo
                    <small>
                      {p.fontes.reservas === "manutencao_e_reservas_cadastradas"
                        ? "Manutenção e reservas por hora cadastradas"
                        : "Reserva para manutenção futura"}
                    </small>
                  </dt>
                  <dd>{valor(p.longo_prazo_centavos)}</dd>
                </div>
              </dl>
              <p className="cp-muted">
                Curto prazo é o desembolso estimado da viagem. Médio e longo
                prazo alocam estrutura e reserva; não são cobranças adicionais.
              </p>
              <div className="cp-result-indicators">
                <div>
                  <small>Por hora</small>
                  <strong>{valor(p.custo_hora_centavos)}</strong>
                </div>
                <div>
                  <small>Por passageiro</small>
                  <strong>{valor(p.por_passageiro_centavos)}</strong>
                </div>
                <div>
                  <small>Sua parcela fixa mensal</small>
                  <strong>{valor(p.fixo_mensal_cotista_centavos)}</strong>
                </div>
              </div>
              {p.pendencias.length > 0 && (
                <div className="cp-notice" role="status">
                  <strong>Premissas pendentes</strong>
                  <ul>
                    {p.pendencias.map((text) => (
                      <li key={text}>{text}</li>
                    ))}
                  </ul>
                </div>
              )}
              <details className="cp-assumptions">
                <summary>Origem dos valores e premissas</summary>
                <p>
                  Base: {mesLabel(p.meses_base[0]!, true)} a{" "}
                  {mesLabel(p.meses_base[p.meses_base.length - 1]!, true)} ·{" "}
                  {p.meses_observados} mês(es) com despesas. Fixos: média dos
                  meses observados, anualizada, multiplicada pela sua
                  participação e dividida pelas horas planejadas.
                </p>
                <p>
                  Combustível: consumo e velocidade cadastrados; preço da base
                  de fornecedores ou histórico de abastecimentos. Rota estimada
                  por coordenadas, com 5% sobre a distância e 9 minutos por
                  trecho.
                </p>
                <p>
                  Taxas:{" "}
                  {p.fontes.taxas === "cadastro_aeronave"
                    ? "valor cadastrado por trecho"
                    : "média histórica por etapa registrada"}
                  . Viagem:{" "}
                  {p.fontes.viagem === "pernoite_cadastrado"
                    ? "valor de pernoite cadastrado × noites fora"
                    : "despesas históricas de viagem ÷ dias com voo registrado × dias planejados"}
                  .
                </p>
                <p>
                  Combustível: {centavos(p.componentes.combustivel_centavos)} ·
                  taxas: {valor(p.componentes.taxas_centavos)} · viagem:{" "}
                  {valor(p.componentes.viagem_centavos)}.
                </p>
              </details>
            </>
          ) : atualizado && simulacao.isFetching ? (
            <p role="status">Calculando sua viagem…</p>
          ) : atualizado && simulacao.error ? (
            <div role="alert">
              <h3>Não foi possível calcular</h3>
              <p>{mensagemErro(simulacao.error)}</p>
              <button
                className="cp-button"
                onClick={() => void simulacao.refetch()}
              >
                Tentar novamente
              </button>
            </div>
          ) : (
            <div>
              <h3>Simule antes de solicitar</h3>
              <p className="cp-muted">
                Escolha a rota, o uso anual e os passageiros. Os valores serão
                calculados com os cadastros e o histórico da sua aeronave.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
