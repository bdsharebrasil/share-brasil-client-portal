const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const brlCompact = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", notation: "compact", maximumFractionDigits: 1 });

export const centavos = (v: unknown) => brl.format(Number(v || 0) / 100);
export const reais = (v: unknown) => brl.format(Number(v || 0));
export const compactoCentavos = (v: unknown) => brlCompact.format(Number(v || 0) / 100);

export function data(value: unknown, opts: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit", year: "numeric" }) {
  const s = String(value || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return "—";
  return new Date(`${s}T12:00:00`).toLocaleDateString("pt-BR", opts);
}

export function hora(value: unknown) {
  const s = String(value || "");
  const m = s.match(/(\d{2}):(\d{2})/);
  return m ? `${m[1]}:${m[2]}` : "—";
}

export function horaBrasilia(value: unknown) {
  const s = String(value || "").trim();
  if (!s) return "—";

  const dataHora = s.match(
    /^(\d{4}-\d{2}-\d{2})[T ](\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/i,
  );
  if (dataHora) {
    const normalizada = s.includes("T") ? s : s.replace(" ", "T");
    const instantanea = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(normalizada)
      ? normalizada
      : `${normalizada}Z`;
    const data = new Date(instantanea);
    if (Number.isNaN(data.getTime())) return "—";
    return new Intl.DateTimeFormat("pt-BR", {
      timeZone: "America/Sao_Paulo",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(data);
  }

  const horario = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!horario) return "—";
  const minutosUtc = Number(horario[1]) * 60 + Number(horario[2]);
  const minutosBrasilia = (minutosUtc - 180 + 1440) % 1440;
  const horas = Math.floor(minutosBrasilia / 60);
  const minutos = minutosBrasilia % 60;
  return `${String(horas).padStart(2, "0")}:${String(minutos).padStart(2, "0")}`;
}

export function horas(value: unknown) {
  const n = Number(value || 0);
  const h = Math.floor(n);
  const m = Math.round((n - h) * 60);
  return `${h}h${String(m).padStart(2, "0")}`;
}

export function mesLabel(ym: string, long = false) {
  const [y = 2000, m = 1] = ym.split("-").map(Number);
  const d = new Date(y, m - 1, 1);
  return d.toLocaleDateString("pt-BR", { month: long ? "long" : "short", year: long ? "numeric" : "2-digit" }).replace(".", "");
}

export function ultimosMeses(n: number) {
  const out: string[] = [];
  const now = new Date();
  for (let i = 0; i < n; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }
  return out;
}

export const mesAtual = (): string => ultimosMeses(1)[0] ?? "";

export function saudacao() {
  const h = new Date().getHours();
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

export function diasAte(value: unknown) {
  const s = String(value || "").slice(0, 10);
  if (!s) return null;
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  return Math.round((new Date(`${s}T00:00:00`).getTime() - hoje.getTime()) / 86_400_000);
}

export function imagemAeronave(url: unknown) {
  const s = String(url || "").trim();
  if (!s) return null;
  if (/^https?:\/\//i.test(s)) return s;
  return `https://share-brasil.com/${s.replace(/^\/+/, "")}`;
}
