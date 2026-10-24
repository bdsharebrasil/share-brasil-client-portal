import { adicionarDias } from "./clock";

type SolicitacaoRastreavel = {
  status: string;
  data_agendada: string;
  dias_duracao: number;
};

type CoordenadaAeronave = { lat: number; lon: number };

export function vooConfirmadoAtivo(solicitacao: SolicitacaoRastreavel, hoje: string) {
  const status = solicitacao.status.trim().toLocaleLowerCase("pt-BR");
  if (
    !["aprovada", "confirmada", "decolado", "em_voo", "em voo", "em_rota", "em rota"].includes(
      status,
    )
  ) {
    return false;
  }
  const inicio = solicitacao.data_agendada.slice(0, 10);
  const duracao = Math.max(1, Number(solicitacao.dias_duracao) || 1);
  const fim = adicionarDias(inicio, duracao - 1);
  return inicio <= hoje && hoje <= fim;
}

export function urlMapaRastreio(posicao: CoordenadaAeronave) {
  const { lat, lon } = posicao;
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    return null;
  }

  const margem = 0.15;
  const bbox = [
    Math.max(-180, lon - margem),
    Math.max(-90, lat - margem),
    Math.min(180, lon + margem),
    Math.min(90, lat + margem),
  ]
    .map((coordenada) => coordenada.toFixed(5))
    .join(",");
  const marker = `${lat.toFixed(5)},${lon.toFixed(5)}`;
  const query = new URLSearchParams({ bbox, layer: "mapnik", marker });
  return `https://www.openstreetmap.org/export/embed.html?${query.toString()}`;
}
