import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

const agendamento = readFileSync(new URL("../routes/_portal.agendamento.tsx", import.meta.url), "utf8");
const simulador = readFileSync(new URL("../components/portal/SimuladorCustosVoo.tsx", import.meta.url), "utf8");
const estilo = readFileSync(new URL("../routes/agendamento-compacto.css", import.meta.url), "utf8");

describe("Agendamento compacto sem perda de dados", () => {
  it("mantém calendário e resumo em cards compactos com layout de 2 colunas", () => {
    expect(agendamento).toContain("agendamento-formulario");
    expect(agendamento).toContain("agendamento-grade");
    expect(agendamento).toContain("agendamento-resumo");
    expect(estilo).toContain(".agendamento-calendario");
    expect(estilo).toContain("grid-template-columns: minmax(0, 1.1fr)");
    expect(estilo).toContain(".agendamento-dia");
  });
  it("não permite selecionar data de retorno que atravesse outra reserva", () => {
    expect(agendamento).toContain("O período inclui um dia ocupado");
    expect(agendamento).toContain("Existe uma reserva confirmada dentro do período escolhido.");
  });
});

describe("Simulador de voo único, sem médias anuais", () => {
  it("só exige origem e destino, sempre envia ida e volta e não envia estrutura anual", () => {
    expect(simulador).toContain('label="Origem"');
    expect(simulador).toContain('label="Destino"');
    expect(simulador).toContain("ida_e_volta: true");
    expect(simulador).toContain("dias_fora: 0");
    expect(simulador).not.toMatch(/horas_ano\s*:/);
    expect(simulador).not.toMatch(/incluir_estrutura\s*:\s*true/);
    expect(simulador).not.toMatch(/quantidade_cotas\s*:/);
    expect(simulador).toContain("enabled: rotaValida");
    expect(agendamento).not.toContain("SimuladorVooBasico");
  });
  it("mostra os custos da viagem e identifica a estimativa como parcial quando houver cadastro ausente", () => {
    expect(simulador).toContain("resposta.total_centavos");
    expect(simulador).toContain("resposta.componentes.combustivel_centavos");
    expect(simulador).toContain("resposta.componentes.manutencao_reservas_centavos");
    expect(simulador).toContain("resposta.componentes.taxas_centavos");
    expect(simulador).toContain('disponibilidade?.taxas === false');
    expect(simulador).toContain("Não é uma nova cobrança");
  });
});
