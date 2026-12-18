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
    expect(agendaCss).toContain("background: #1b2431");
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
    expect(balanco).toContain("Acertos com outros cotistas");
    expect(balanco).toContain("Você paga");
    expect(balanco).toContain("Você recebe");
    expect(balanco).not.toContain("<CustosBalanco");
    expect(balanco).toContain("{!exclusiva && (");
    expect(balanco).toContain("{Boolean(c.eu) && (");
    expect(balanco).not.toContain("Ticket médio");
  });
  it("reserva custos e médias por categoria para Análise sem cartões repetidos", () => {
    const analise = financeiro.slice(next, end);
    expect(analise).toContain("<CustosBalanco");
    expect(analise).toContain("Despesas por categoria");
    expect(analise).toContain("Relatórios de viagem");
    expect(analise).toContain("Média por lançamento");
    expect(analise).toContain("<UtilizacaoMensal");
    expect(financeiro).toContain("Utilização e médias operacionais por mês");
    expect(analise).toContain("Gastos por categoria da aeronave");
    expect(analise).not.toContain("Média por mês");
    expect(analise).not.toContain("<CostChart");
    expect(financeiro).toContain("H. totais atribuídas");
    expect(financeiro).toContain("Custo/h");
  });
  it("exibe os lançamentos de cada página na tabela ERP com valores do backend", () => {
    const table = financeiro.slice(
      financeiro.indexOf("function ExpenseTable"),
      financeiro.indexOf("function UploadReceipt"),
    );
    expect(financeiro).not.toContain("Detalhamento dos rateios");
    expect(financeiro).toContain(
      'rows={(tab === "balanco" ? selectedBalance : orderedExpenses).slice(',
    );
    expect(financeiro).toContain("selectedBalance.length");
    expect(financeiro).toContain("sf-erp-table");
    expect(table).not.toContain("Aeronave");
    expect(table).not.toContain("Fornecedor");
    expect(financeiro).not.toContain("Fornecedor / responsável");
    expect(financeiro).toContain('tab !== "balanco" && "matricula_registro" in selected');
    for (const campo of [
      "Emissão",
      "Descrição",
      "Categoria",
      "Rateio",
      "Pago",
      "Em aberto",
      "Situação",
    ]) {
      expect(financeiro).toContain(campo);
    }
    expect(financeiro).toContain("restante(d)");
    expect(financeiro).toContain("d.valor_rateado_centavos");
    expect(financeiro).toContain("d.valor_pago_real_centavos");
    expect(financeiro).toContain("onClick={() => onSelect(d)}");
  });
  it("exibe abastecimentos em tabela ordenada por data, com documentos e comprovantes", () => {
    expect(financeiro).toContain("function FuelTable");
    expect(financeiro).toContain("Tabela de abastecimentos por data");
    expect(financeiro).toContain('String(b.data || "").localeCompare(String(a.data || ""))');
    expect(financeiro).toContain('type: "comanda"');
    expect(financeiro).toContain('type: "nota"');
    expect(financeiro).toContain('type: "boleto"');
    expect(financeiro).toContain("Enviar comprovante do abastecimento");
  });
  it("filtra abastecimentos somente pelo ano e mantém visíveis todas as pastas da aeronave", () => {
    expect(financeiro).toContain("monthsOfYear(Number(fuelYear))");
    expect(financeiro).toContain("const fuel = useAbastecimentos(fuelMonths);");
    expect(financeiro).toContain('aria-label="Filtrar abastecimentos por ano"');
    expect(financeiro).toContain(".filter((a) => a.matricula_registro === aeronaveMatricula)");
    expect(financeiro).not.toContain("Fornecedor, aeronave ou voo");
    expect(financeiro).toContain('tab !== "abastecimentos" && (');
  });
  it("mantém a foto da aeronave acima dos cartões da página financeira", () => {
    expect(financeiro).toContain('className="sf-aircraft-hero"');
    expect(financeiro).toContain('className="sf-aircraft-hero-image"');
    expect(financeiro).toContain("sf-balance-stats");
  });
  it("mantém cartões, títulos, controles e tabela com a mesma paleta compacta", () => {
    expect(financeiro).toContain("<style>{ERP_STYLES}</style>");
    expect(erpCss).toContain(".sf.sf-erp .sf-stat");
    expect(erpCss).toContain(".sf.sf-erp .sf-owner");
    expect(erpCss).toContain(".sf.sf-erp .sf-panel");
    expect(erpCss).toContain(".sf.sf-erp .sf-erp-table");
    expect(erpCss).toContain("min-width: 0;");
    expect(erpCss).not.toContain("min-width: 1040px");
    expect(erpCss).toContain("@media (max-width: 1024px)");
    expect(erpCss).toContain("background: #121923");
    expect(erpCss).toContain(".sf.sf-erp .custos-portal");
    expect(erpCss).toContain("@media (max-width: 720px)");
  });
});
