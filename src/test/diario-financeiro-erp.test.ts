import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import financeiro from "../routes/_portal.financeiro.tsx?raw";
import agendamento from "../routes/_portal.agendamento.tsx?raw";

const erpCss = readFileSync("src/routes/financeiro-erp.css", "utf8");
const agendaCss = readFileSync("src/routes/agendamento-compacto.css", "utf8");

describe("Diário de bordo — visual escuro consistente", () => {
  it("corrige somente o glider do seletor Voos realizados/Empréstimos", () => {
    expect(agendamento).toContain('className="diario-bordo space-y-3"');
    expect(agendamento).toContain('className="diario-bordo-controles');
    expect(agendaCss).toContain(".diario-bordo .glass-radio-glider");
    expect(agendaCss).toContain("background: #23384a");
    expect(agendaCss).toContain(".diario-bordo .glass-radio button.is-active");
  });
});

describe("Financeiro — Balanço separado da Análise", () => {
  const start = financeiro.indexOf('{tab === "balanco" && (');
  const next = financeiro.indexOf('{tab === "graficos" && (', start);
  const end = financeiro.indexOf('{tab === "abastecimentos" && (', next);
  it("limita o Balanço a posição da cota, participantes e rateios", () => {
    const balanco = financeiro.slice(start, next);
    expect(balanco).toContain("Sua posição no fechamento");
    expect(balanco).toContain('title="Entre cotistas"');
    expect(balanco).not.toContain("<CustosBalanco");
    expect(balanco).not.toContain("Ticket médio");
  });
  it("reserva as análises de custos, médias, categorias e tickets para Análise", () => {
    const analise = financeiro.slice(next, end);
    expect(analise).toContain("<CustosBalanco");
    expect(analise).toContain("Média por mês");
    expect(analise).toContain("Ticket médio · combustível");
    expect(analise).toContain("Gastos por categoria");
    expect(analise).not.toContain("<CostChart");
  });
  it("mantém Balanço e Lançamentos na mesma tabela ERP com valores do backend", () => {
    expect(financeiro).toContain("tab === \"balanco\" ? selectedBalance : orderedExpenses");
    expect(financeiro).toContain("sf-erp-table");
    for (const campo of ["Emissão", "Descrição", "Categoria", "Rateio", "Pago", "Em aberto", "Situação"]) {
      expect(financeiro).toContain(`>${campo}<`);
    }
    expect(financeiro).toContain("restante(d)");
    expect(financeiro).toContain("d.valor_rateado_centavos");
    expect(financeiro).toContain("d.valor_pago_real_centavos");
    expect(financeiro).toContain("onClick={() => onSelect(d)}");
  });
  it("mantém cartões, títulos, controles e tabela com a mesma paleta compacta", () => {
    expect(financeiro).toContain('<style>{ERP_STYLES}</style>');
    expect(erpCss).toContain(".sf.sf-erp .sf-stat");
    expect(erpCss).toContain(".sf.sf-erp .sf-owner");
    expect(erpCss).toContain(".sf.sf-erp .sf-panel");
    expect(erpCss).toContain(".sf.sf-erp .sf-erp-table");
    expect(erpCss).toContain("min-width: 1040px");
    expect(erpCss).toContain("background: #172015");
    expect(erpCss).toContain(".sf.sf-erp .custos-portal");
    expect(erpCss).toContain("@media (max-width: 720px)");
  });
});
