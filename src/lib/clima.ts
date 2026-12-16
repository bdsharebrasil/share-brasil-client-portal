import { TIME_ZONE } from "./clock";

type RespostaClima = { current?: { temperature_2m?: number } };

export async function buscarTemperatura(signal: AbortSignal): Promise<number> {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.search = new URLSearchParams({
    latitude: "-23.55",
    longitude: "-46.63",
    current: "temperature_2m",
    timezone: TIME_ZONE,
  }).toString();

  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Open-Meteo respondeu ${response.status}`);

  const body = (await response.json()) as RespostaClima;
  const temperatura = body.current?.temperature_2m;
  if (typeof temperatura !== "number") throw new Error("Resposta de clima sem temperatura");
  return temperatura;
}
