import { describe, expect, it } from "vitest";
import { horaBrasilia } from "@/lib/format";

describe("horaBrasilia", () => {
  it("converte horário UTC para Brasília", () => {
    expect(horaBrasilia("12:00")).toBe("09:00");
  });

  it("considera a virada de dia ao converter horários próximos da meia-noite UTC", () => {
    expect(horaBrasilia("02:15")).toBe("23:15");
  });

  it("converte timestamps ISO para o fuso de Brasília", () => {
    expect(horaBrasilia("2026-10-21T12:00:00Z")).toBe("09:00");
  });

  it("exibe um traço para valores ausentes ou inválidos", () => {
    expect(horaBrasilia(null)).toBe("—");
    expect(horaBrasilia("horário inválido")).toBe("—");
  });
});
