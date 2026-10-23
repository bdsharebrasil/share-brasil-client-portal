import { afterEach, describe, expect, it, vi } from "vitest";
import { adicionarDias, hojeBrasilia, syncServerClock } from "@/lib/clock";
import { diasAte, mesAtual, saudacao, ultimosMeses } from "@/lib/format";
afterEach(() => vi.restoreAllMocks());
describe("calendário de Brasília", () => {
  it("usa o dia anterior em Brasília na virada do mês UTC", () => {
    expect(hojeBrasilia(new Date("2026-11-01T02:30:00Z"))).toBe("2026-10-31");
  });
  it("corrige o relógio errado do dispositivo com a referência do servidor", () => {
    vi.spyOn(performance, "now").mockReturnValue(100);
    syncServerClock(String(Date.parse("2026-11-01T02:30:00Z")));
    vi.spyOn(Date, "now").mockReturnValue(Date.parse("2038-05-06T12:00:00Z"));
    expect(mesAtual()).toBe("2026-10");
    expect(ultimosMeses(2)).toEqual(["2026-10", "2026-09"]);
    expect(diasAte("2026-11-01")).toBe(1);
    expect(diasAte("2026-10-30")).toBe(-1);
    expect(saudacao()).toBe("Boa noite");
    vi.mocked(performance.now).mockReturnValue(100 + 60 * 60 * 1000);
    expect(hojeBrasilia()).toBe("2026-11-01");
  });
  it("soma dias civis em viradas de mês e ano bissexto", () => {
    expect(adicionarDias("2028-02-28", 1)).toBe("2028-02-29");
    expect(adicionarDias("2026-12-31", 1)).toBe("2027-01-01");
  });
});
