import { useState, type ComponentType } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRightLeft, Fuel, Info, Loader2, Plane, RotateCcw } from "lucide-react";
import { api, mensagemErro } from "@/lib/api";
import { useAeronaveSelecionada } from "@/lib/aeronave-selecionada";
import { centavos } from "@/lib/format";
import { duracaoCusto, type EstimativaVooIndividual } from "@/lib/custos-portal";
import "./simulador-voo-individual.css";

type Aeroporto = { code: string; label: string };
type CampoRota = ComponentType<{
  label: string;
  value: Aeroporto | null;
  onChange: (value: Aeroporto | null) => void;
  excluded?: string | undefined;
}>;

/**
 * Simulador de voo INDIVIDUAL, não do custo fixo anual/mensal da cota.
 * Apenas origem/destino: ida e volta na mesma rota, sem pernoite.
 * A API calcula o combustível por trecho + manutenção/reservas e taxas
 * cadastradas para a aeronave. Não é uma cobrança adicional.
 */
export function SimuladorCustosVoo({ CampoAerodromo }: { CampoAerodromo: CampoRota }) {
  const { aeronaveId, aeronave } = useAeronaveSelecionada();
  const [origem, setOrigem] = useState<Aeroporto | null>(null);
  const [destino, setDestino] = useState<Aeroporto | null>(null);
  const mesmaLocalidade = Boolean(origem && destino && origem.code === destino.code);
  const rotaValida = Boolean(aeronaveId && origem && destino && !mesmaLocalidade);

  const estimativa = useQuery({
    queryKey: ["custo-voo-ida-volta", aeronaveId, origem?.code, destino?.code],
    queryFn: ({ signal }) =>
      api<EstimativaVooIndividual>("simulador/voo", {
        method: "POST",
        body: JSON.stringify({
          aeronave_id: aeronaveId,
          origem: origem!.code,
          destino: destino!.code,
          ida_e_volta: true,
          dias_fora: 0,
          // Sem incluir_estrutura e sem horas_ano: custo de uma viagem real,
          // não rateio hipotético de custos administrativos do ano.
        }),
        signal,
      }),
    enabled: rotaValida,
    retry: false,
    staleTime: 60_000,
  });
  const resposta = rotaValida ? estimativa.data : undefined;
  const completo = Boolean(resposta && resposta.aviso !== "estimativa parcial");
  const disponibilidade = resposta?.componentes_disponiveis;

  return (
    <section className="simulador-voo-individual" aria-label="Custo estimado do voo de ida e volta">
      <header className="svi-header">
        <div>
          <p className="svi-eyebrow">Planejamento de voo</p>
          <h2>Quanto custaria essa viagem?</h2>
          <p>Escolha a origem e o destino. A estimativa considera a ida e a volta da {aeronave?.matricula_registro ?? "sua aeronave"}.</p>
        </div>
        <div className="svi-route-type"><ArrowRightLeft size={15} aria-hidden="true" /> Ida e volta</div>
      </header>
      <div className="svi-grid">
        <div className="svi-panel svi-form">
          <div className="svi-inputs">
            <CampoAerodromo label="Origem" value={origem} onChange={setOrigem} excluded={destino?.code} />
            <button
              type="button"
              className="svi-swap"
              aria-label="Inverter origem e destino"
              title="Inverter origem e destino"
              disabled={!origem && !destino}
              onClick={() => { setOrigem(destino); setDestino(origem); }}
            ><ArrowRightLeft size={17} aria-hidden="true" /></button>
            <CampoAerodromo label="Destino" value={destino} onChange={setDestino} excluded={origem?.code} />
          </div>
          <div className="svi-explanation">
            <Info size={16} aria-hidden="true" />
            <span>O cálculo usa os dados da aeronave e os preços cadastrados, não uma média anual de utilização ou a mensalidade dos cotistas.</span>
          </div>
          {origem && destino && (
            <button className="svi-refresh" type="button" onClick={() => void estimativa.refetch()} disabled={!rotaValida || estimativa.isFetching}>
              <RotateCcw size={14} aria-hidden="true" /> Atualizar estimativa
            </button>
          )}
        </div>

        <div className="svi-panel svi-result" aria-live="polite" aria-busy={rotaValida && estimativa.isFetching}>
          {!rotaValida ? (
            <div className="svi-empty">
              <Plane size={28} aria-hidden="true" />
              <h3>Simule seu próximo voo</h3>
              <p>{mesmaLocalidade ? "Escolha aeródromos diferentes para a rota." : "Informe origem e destino para calcular automaticamente o custo estimado de ida e volta."}</p>
            </div>
          ) : estimativa.isLoading || estimativa.isFetching && !resposta ? (
            <div className="svi-empty" role="status"><Loader2 className="svi-spin" size={26} aria-hidden="true" /><h3>Calculando ida e volta…</h3></div>
          ) : estimativa.isError ? (
            <div className="svi-empty" role="alert">
              <h3>Não foi possível calcular esta rota</h3>
              <p>{mensagemErro(estimativa.error)}</p>
              <button type="button" className="svi-refresh" onClick={() => void estimativa.refetch()}>Tentar novamente</button>
            </div>
          ) : resposta ? (
            <>
              <div className="svi-summary">
                <div className="svi-estimate-label">
                  <span>Estimativa do voo completo</span>
                  <span className={completo ? "svi-pill" : "svi-pill svi-partial"}>
                    {completo ? "Estimado" : "Parcial"}
                  </span>
                </div>
                <strong className="svi-amount">{centavos(resposta.total_centavos)}</strong>
                <p className="svi-muted">{origem!.code} → {destino!.code} → {origem!.code}</p>
                <div className="svi-facts">
                  <div><small>Tempo total de voo</small><strong>{duracaoCusto(resposta.tempo_voo_minutos)}</strong></div>
                  <div><small>Distância ida e volta</small><strong>{Math.round(resposta.distancia_nm * 2).toLocaleString("pt-BR")} NM</strong></div>
                </div>
              </div>
              <div className="svi-costs">
                <h3>Composição estimada da viagem</h3>
                <dl>
                  <div><dt><Fuel size={14} aria-hidden="true" /> Combustível</dt><dd>{centavos(resposta.componentes.combustivel_centavos)}</dd></div>
                  <div><dt>Manutenção e reservas por hora</dt><dd>{disponibilidade?.manutencao_reservas === false ? "Não cadastrada" : centavos(resposta.componentes.manutencao_reservas_centavos)}</dd></div>
                  <div><dt>Taxas aeroportuárias cadastradas</dt><dd>{disponibilidade?.taxas === false ? "Não cadastradas" : centavos(resposta.componentes.taxas_centavos)}</dd></div>
                </dl>
                {!completo && (
                  <p className="svi-warning">Este valor considera apenas os componentes disponíveis. Taxas ou manutenção sem cadastro podem aumentar o custo real.</p>
                )}
              </div>
              <p className="svi-disclaimer">
                Valor aproximado para planejamento, sujeito a condições de voo, preço do combustível e tarifas reais.
                Não é uma nova cobrança: as despesas efetivas continuam compondo o balanço mensal da aeronave e dos cotistas.
              </p>
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
}
