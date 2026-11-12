import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Eye,
  EyeOff,
  Loader2,
  Lock,
  User,
  ArrowRight,
} from "lucide-react";

import logo from "@/assets/logo-share-branco.png";
import sky from "@/assets/hero-aircraft.jpg";

import { login, mensagemErro } from "@/lib/api";
import { getSession } from "@/lib/session";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Entrar · Portal Cliente Share Brasil" },
      {
        name: "description",
        content:
          "Acesse o Portal Cliente Share Brasil para agendar voos e acompanhar o financeiro da sua cota.",
      },
      {
        property: "og:title",
        content: "Entrar · Portal Cliente Share Brasil",
      },
      {
        property: "og:description",
        content:
          "Acesse o Portal Cliente Share Brasil para agendar voos e acompanhar o financeiro da sua cota.",
      },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();

  const [usuario, setUsuario] = useState("");
  const [senha, setSenha] = useState("");
  const [verSenha, setVerSenha] = useState(false);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [acessoConcedido, setAcessoConcedido] = useState(false);

  const redirectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (getSession()) {
      navigate({ to: "/inicio", replace: true });
    }

    return () => {
      if (redirectTimer.current) {
        clearTimeout(redirectTimer.current);
      }
    };
  }, [navigate]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (loading) return;

    setErro(null);
    setLoading(true);

    try {
      await login(usuario.trim(), senha);

      setAcessoConcedido(true);

      redirectTimer.current = setTimeout(() => {
        navigate({ to: "/inicio", replace: true });
      }, 1200);
    } catch (err) {
      setErro(mensagemErro(err));
      setLoading(false);
    }
  }

  return (
    <main className="relative isolate flex min-h-dvh w-full items-center justify-center overflow-x-hidden bg-[#071522] px-4 py-6 max-sm:p-0 sm:px-6 sm:py-10">
      {/* Imagem e iluminação de fundo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -left-32 -top-32 h-80 w-80 rounded-full bg-sky-500/10 blur-3xl" />

        <div className="absolute -bottom-40 -right-24 h-96 w-96 rounded-full bg-blue-400/10 blur-3xl" />

        <div className="absolute inset-0 bg-gradient-to-b from-[#071522] via-[#0a2033] to-[#06111d]" />
      </div>

      {/* Área central */}
      <div
        className={`relative z-10 flex w-full max-w-[430px] flex-col items-center transition-all duration-700 ${
          acessoConcedido
            ? "scale-[0.98] opacity-80"
            : "scale-100 opacity-100"
        }`}
      >
        {/* Moldura externa da janela */}
        <div className="w-full rounded-[2.5rem] border border-white/20 bg-white/[0.08] p-2 shadow-[0_30px_100px_rgba(0,0,0,0.45)] backdrop-blur-xl max-sm:rounded-none max-sm:border-0 max-sm:bg-transparent max-sm:p-0 max-sm:shadow-none max-sm:backdrop-blur-none sm:rounded-[3rem] sm:p-3">
          {/* Janela interna */}
          <section className="relative isolate w-full overflow-hidden rounded-[2rem] border border-white/15 bg-[#102b40] max-sm:rounded-none max-sm:border-0 sm:rounded-[2.5rem]">
            {/* Imagem da aeronave */}
            <img
              src={sky}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full object-cover object-[68%_50%]"
            />

            {/* Camada para garantir a leitura dos textos */}
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-b from-[#061725]/60 via-[#071725]/80 to-[#06111d]/95"
            />

            {/* Textura discreta na janela */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-20"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(180deg, transparent 0px, transparent 35px, rgba(255,255,255,0.04) 36px)",
              }}
            />

            {/* Conteúdo */}
            <div className="relative z-10 flex min-h-dvh flex-col justify-center px-6 pb-[calc(env(safe-area-inset-bottom)+2rem)] pt-[calc(env(safe-area-inset-top)+2rem)] sm:min-h-[600px] sm:px-10 sm:py-12">
              {/* Logo dentro da janela */}
              <header className="mb-8 flex flex-col items-center text-center sm:mb-10">
                <img
                  src={logo}
                  alt="Share Brasil"
                  className="mb-7 h-auto max-h-16 w-48 max-w-[85%] object-contain drop-shadow-lg sm:mb-8 sm:w-56"
                />

                <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.08] px-3 py-1.5">
                  <span className="size-1.5 rounded-full bg-sky-300" />
                  <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-white/80">
                    Portal do cotista
                  </span>
                </div>

                <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                  Bem-vindo a bordo
                </h1>

                <p className="mt-3 max-w-[280px] text-sm leading-relaxed text-white/70">
                  Acesse sua conta para acompanhar seus voos e gerenciar sua
                  participação.
                </p>
              </header>

              {/* Formulário */}
              <form onSubmit={onSubmit} className="flex flex-col gap-4">
                {/* Usuário */}
                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="usuario"
                    className="ml-1 text-xs font-medium text-white/85"
                  >
                    Login
                  </label>

                  <div className="group flex h-12 min-w-0 items-center gap-3 rounded-xl border border-white/15 bg-black/20 px-4 transition-all duration-200 focus-within:border-sky-300/70 focus-within:bg-black/30 focus-within:ring-2 focus-within:ring-sky-300/10">
                    <User
                      aria-hidden="true"
                      className="size-[18px] shrink-0 text-white/55 transition-colors group-focus-within:text-sky-200"
                    />

                    <input
                      id="usuario"
                      name="username"
                      type="text"
                      value={usuario}
                      onChange={(e) => setUsuario(e.target.value)}
                      placeholder="Digite seu login"
                      autoComplete="username"
                      autoCapitalize="none"
                      spellCheck={false}
                      required
                      disabled={loading}
                      className="h-full min-w-0 flex-1 bg-transparent text-base text-white outline-none placeholder:text-white/40 disabled:opacity-60 sm:text-sm"
                    />
                  </div>
                </div>

                {/* Senha */}
                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="senha"
                    className="ml-1 text-xs font-medium text-white/85"
                  >
                    Senha
                  </label>

                  <div className="group flex h-12 min-w-0 items-center gap-3 rounded-xl border border-white/15 bg-black/20 px-4 transition-all duration-200 focus-within:border-sky-300/70 focus-within:bg-black/30 focus-within:ring-2 focus-within:ring-sky-300/10">
                    <Lock
                      aria-hidden="true"
                      className="size-[18px] shrink-0 text-white/55 transition-colors group-focus-within:text-sky-200"
                    />

                    <input
                      id="senha"
                      name="password"
                      type={verSenha ? "text" : "password"}
                      value={senha}
                      onChange={(e) => setSenha(e.target.value)}
                      placeholder="Digite sua senha"
                      autoComplete="current-password"
                      required
                      disabled={loading}
                      className="h-full min-w-0 flex-1 bg-transparent text-base text-white outline-none placeholder:text-white/40 disabled:opacity-60 sm:text-sm"
                    />

                    <button
                      type="button"
                      onClick={() => setVerSenha((atual) => !atual)}
                      disabled={loading}
                      aria-label={
                        verSenha ? "Ocultar senha" : "Mostrar senha"
                      }
                      aria-pressed={verSenha}
                      className="flex size-8 shrink-0 items-center justify-center rounded-lg text-white/55 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 disabled:opacity-50"
                    >
                      {verSenha ? (
                        <EyeOff className="size-[18px]" />
                      ) : (
                        <Eye className="size-[18px]" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Mensagem de erro */}
                {erro && (
                  <div
                    id="login-error"
                    role="alert"
                    className="rounded-xl border border-red-300/20 bg-red-500/10 px-4 py-3 text-center text-xs leading-relaxed text-red-100"
                  >
                    {erro}
                  </div>
                )}

                {/* Botão de acesso */}
                <button
                  type="submit"
                  disabled={loading || acessoConcedido}
                  className="group mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-lg shadow-black/10 transition-all duration-200 hover:brightness-110 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:ring-offset-2 focus-visible:ring-offset-[#102b40] disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {loading ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      <span>
                        {acessoConcedido
                          ? "Acessando o portal..."
                          : "Verificando acesso..."}
                      </span>
                    </>
                  ) : (
                    <>
                      <span>Entrar no portal</span>
                      <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                    </>
                  )}
                </button>
              </form>

              {/* Rodapé interno da janela */}
              <div className="mt-8 border-t border-white/10 pt-5 text-center sm:mt-9">
                <p className="text-[10px] leading-relaxed text-white/55 sm:text-xs">
                  A sua experiência de voo começa aqui.
                </p>
              </div>
            </div>
          </section>
        </div>

        {/* Rodapé externo */}
        <footer className="mt-5 px-3 text-center max-sm:hidden">
          <p className="text-[10px] tracking-wide text-white/50 sm:text-xs">
            Share Brasil · Compartilhamento de aeronaves
          </p>
        </footer>
      </div>
    </main>
  );
}
