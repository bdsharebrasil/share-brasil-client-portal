import { getSession, setSession, type PortalSession } from "./session";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
  ) {
    super(code);
  }
}

const MENSAGENS: Record<string, string> = {
  credenciais_invalidas: "Login ou senha incorretos.",
  login_e_senha_obrigatorios: "Informe login e senha.",
  muitas_tentativas: "Muitas tentativas. Aguarde um minuto e tente novamente.",
  vinculo_usuario_invalido: "Seu acesso ainda não está vinculado a um cotista. Fale com a Share Brasil.",
  portal_login_indisponivel: "Login indisponível no momento. Tente novamente em instantes.",
  aeronave_indisponivel_no_periodo: "A aeronave já possui reserva nesse período.",
  aeronave_indisponivel: "Aeronave indisponível para reserva.",
  data_agendada_invalida: "Escolha uma data a partir de hoje.",
  horario_previsto_invalido: "Horário inválido.",
  baixa_ja_solicitada: "Já existe um comprovante aguardando conferência para este lançamento.",
  tipo_arquivo_nao_permitido: "Envie PDF, JPG, PNG ou WEBP.",
  arquivo_muito_grande: "O arquivo deve ter até 10 MB.",
  rota_indisponivel: "Este recurso será liberado em breve pela Share Brasil.",
};

export function mensagemErro(error: unknown) {
  if (error instanceof ApiError) return MENSAGENS[error.code] ?? "Não foi possível concluir. Tente novamente.";
  return "Falha de conexão. Verifique sua internet.";
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const session = getSession();
  const headers = new Headers(init.headers);
  if (session) headers.set("authorization", `Bearer ${session.token}`);
  if (init.body && !(init.body instanceof FormData) && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }
  const res = await fetch(`/api/portal/${path}`, { ...init, headers });
  if (res.status === 401 && session && path !== "login") {
    setSession(null);
    if (typeof window !== "undefined") window.location.href = "/";
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    const code = res.status === 404 && !body.error ? "rota_indisponivel" : (body.error ?? `http_${res.status}`);
    throw new ApiError(res.status, code === "Not Found" ? "rota_indisponivel" : code);
  }
  return (await res.json()) as T;
}

export async function apiBlobUrl(path: string) {
  const session = getSession();
  const res = await fetch(`/api/portal/${path}`, {
    headers: session ? { authorization: `Bearer ${session.token}` } : {},
  });
  if (!res.ok) throw new ApiError(res.status, "arquivo_nao_encontrado");
  return URL.createObjectURL(await res.blob());
}

export async function login(login: string, senha: string) {
  const data = await api<PortalSession>("login", {
    method: "POST",
    body: JSON.stringify({ login, senha }),
  });
  setSession(data);
  return data;
}
