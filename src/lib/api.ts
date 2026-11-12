import { getSession, setSession, type PortalSession } from "./session";
import { syncServerClock } from "./clock";
import { parseApiResponse } from "./api-schemas";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
  ) {
    super(code);
  }
}

const MENSAGENS: Record<string, string> = {
  resposta_api_invalida:
    "O servidor retornou dados inválidos. Tente novamente ou contate a Share Brasil.",
  logout_nao_confirmado:
    "Você saiu deste aparelho, mas o servidor não confirmou a revogação da sessão.",
  credenciais_invalidas: "Login ou senha incorretos.",
  login_e_senha_obrigatorios: "Informe login e senha.",
  muitas_tentativas: "Muitas tentativas. Aguarde um minuto e tente novamente.",
  vinculo_usuario_invalido:
    "Seu acesso ainda não está vinculado a um cotista. Fale com a Share Brasil.",
  portal_login_indisponivel:
    "Login indisponível no momento. Tente novamente em instantes.",
  aeronave_indisponivel_no_periodo:
    "A aeronave já possui reserva nesse período.",
  aeronave_nao_vinculada: "Esta aeronave não está vinculada ao seu acesso.",
  aeronave_indisponivel: "Aeronave indisponível para reserva.",
  preco_combustivel_indisponivel:
    "Não há preço de combustível cadastrado para estimar este trecho.",
  participacao_sociedade_indisponivel:
    "A participação da sua cota não está cadastrada. Fale com a Share Brasil.",
  tipo_combustivel_indisponivel:
    "O tipo de combustível da aeronave não está cadastrado.",
  parametros_invalidos: "Confira os campos da simulação e tente novamente.",
  dados_aeronave_indisponiveis:
    "Faltam dados de consumo ou velocidade da aeronave para estimar este trecho.",
  coordenadas_aerodromo_indisponiveis:
    "Não há coordenadas cadastradas para um dos aeródromos selecionados.",
  data_agendada_invalida: "Escolha uma data a partir de hoje.",
  horario_previsto_invalido: "Horário inválido.",
  baixa_ja_solicitada:
    "Já existe um comprovante aguardando conferência para este lançamento.",
  tipo_arquivo_nao_permitido: "Envie PDF, JPG, PNG ou WEBP.",
  arquivo_muito_grande: "O arquivo deve ter até 10 MB.",
  rota_indisponivel: "Este recurso será liberado em breve pela Share Brasil.",
  portal_feature_forbidden: "Este módulo não está liberado para o seu login.",
  portal_configuracoes_restritas:
    "Somente o login principal pode acessar as configurações.",
  login_ja_em_uso: "Este login já está sendo utilizado. Escolha outro.",
  dados_acesso_invalidos: "Confira o nome e o login informado.",
  dados_perfil_invalidos: "Confira os dados do perfil e tente novamente.",
  emails_invalidos:
    "Informe endereços de e-mail válidos, separados por vírgulas ou linhas.",
  permissoes_invalidas: "Selecione módulos válidos para este acesso.",
  senha_deve_ter_entre_12_e_128_caracteres:
    "A senha deve ter entre 12 e 128 caracteres.",
  acesso_nao_encontrado:
    "Este acesso não foi encontrado. Atualize a página e tente novamente.",
  portal_migracao_acessos_pendente:
    "As configurações estão aguardando uma atualização do banco de dados. Tente novamente mais tarde.",
};

export function mensagemErro(error: unknown) {
  if (error instanceof ApiError)
    return (
      MENSAGENS[error.code] ?? "Não foi possível concluir. Tente novamente."
    );
  return "Falha de conexão. Verifique sua internet.";
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const session = getSession();
  const headers = new Headers(init.headers);
  headers.delete("authorization");
  if (
    init.body &&
    !(init.body instanceof FormData) &&
    !headers.has("content-type")
  ) {
    headers.set("content-type", "application/json");
  }
  const res = await fetch(`/api/portal/${path}`, {
    ...init,
    headers,
    credentials: "same-origin",
    cache: "no-store",
  });
  syncServerClock(res.headers.get("x-portal-time"));
  if (res.status === 401 && session && path !== "login") {
    setSession(null);
    if (typeof window !== "undefined") window.location.href = "/";
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    const code =
      res.status === 404 && !body.error
        ? "rota_indisponivel"
        : (body.error ?? `http_${res.status}`);
    throw new ApiError(
      res.status,
      code === "Not Found" ? "rota_indisponivel" : code,
    );
  }
  if (res.status === 204) return undefined as T;
  try {
    return parseApiResponse(path, await res.json()) as T;
  } catch {
    throw new ApiError(502, "resposta_api_invalida");
  }
}

export async function apiBlob(path: string, signal?: AbortSignal) {
  const res = await fetch(`/api/portal/${path}`, {
    credentials: "same-origin",
    cache: "no-store",
    ...(signal ? { signal } : {}),
  });
  syncServerClock(res.headers.get("x-portal-time"));
  if (!res.ok) throw new ApiError(res.status, "arquivo_nao_encontrado");
  const blob = await res.blob();
  if (
    !["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(
      blob.type.split(";")[0]!,
    )
  ) {
    throw new ApiError(415, "tipo_arquivo_nao_permitido");
  }
  return blob;
}

export async function ensureSession() {
  if (getSession()) return getSession();
  try {
    const data = await api<PortalSession>("me");
    setSession(data);
    return data;
  } catch {
    setSession(null);
    return null;
  }
}

export async function login(login: string, senha: string) {
  const data = await api<PortalSession>("login", {
    method: "POST",
    body: JSON.stringify({ login, senha }),
  });
  setSession(data);
  return data;
}
