const QUITADOS = new Set(["PAGO", "PAGO_DIRETAMENTE", "REEMBOLSADO"]);

export function estaPago(status: unknown): boolean {
  return typeof status === "string" && QUITADOS.has(status.trim().toUpperCase());
}
