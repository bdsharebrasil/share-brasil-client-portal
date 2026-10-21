import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { Eye, EyeOff, Loader2, Lock, User } from "lucide-react";
import logo from "@/assets/logo-share-branco.png.asset.json";
import sky from "@/assets/hero-aircraft.jpg";
import { login, mensagemErro } from "@/lib/api";
import { getSession } from "@/lib/session";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Entrar · Portal Cliente Share Brasil" },
      { name: "description", content: "Acesse o Portal Cliente Share Brasil para agendar voos e acompanhar o financeiro da sua cota." },
      { property: "og:title", content: "Entrar · Portal Cliente Share Brasil" },
      { property: "og:description", content: "Acesse o Portal Cliente Share Brasil para agendar voos e acompanhar o financeiro da sua cota." },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const [usuario, setUsuario] = useState("");
  const [senha, setSenha] = useState("");
  const [ver, setVer] = useState(false);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aberta, setAberta] = useState(false);

  useEffect(() => {
    if (getSession()) navigate({ to: "/inicio", replace: true });
  }, [navigate]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    setLoading(true);
    try {
      await login(usuario.trim(), senha);
      setAberta(true);
      setTimeout(() => navigate({ to: "/inicio", replace: true }), 1750);
    } catch (err) {
      setErro(mensagemErro(err));
      setLoading(false);
    }
  }

  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-between overflow-hidden bg-sidebar px-5 py-8">
      <header className={`flex flex-col items-center gap-1 transition-opacity duration-500 ${aberta ? "opacity-0" : ""}`}>
        <img src={logo.url} alt="Share Brasil" className="h-10 w-auto sm:h-12" />
        <span className="eyebrow mt-2">Portal Cliente</span>
      </header>

      <div className={aberta ? "animate-window-zoom" : ""}>
        {/* Moldura da janela */}
        <div className="rounded-[46%/34%] bg-surface-2 p-3 shadow-[var(--shadow-panel)] ring-1 ring-border sm:p-4">
          <div className="rounded-[44%/32%] bg-background p-2 ring-1 ring-border">
            <div className="relative h-[min(68dvh,520px)] w-[min(78vw,340px)] overflow-hidden rounded-[42%/30%]">
              <img src={sky} alt="" className="absolute inset-0 h-full w-full object-cover object-[72%_50%]" />

              {/* Persiana */}
              <div
                className={`absolute inset-0 flex flex-col justify-center px-7 ${aberta ? "animate-shade-open" : ""}`}
                style={{ background: "var(--gradient-shade)" }}
              >
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-0 opacity-40"
                  style={{ backgroundImage: "repeating-linear-gradient(180deg, transparent 0 22px, oklch(1 0 0 / 4%) 22px 23px)" }}
                />
                <form onSubmit={onSubmit} className="relative flex flex-col gap-3">
                  <h1 className="text-center text-xl font-semibold text-foreground">Bem-vindo a bordo</h1>
                  <p className="mb-2 text-center text-xs text-muted-foreground">Entre para abrir a janela</p>

                  <label className="flex items-center gap-2.5 rounded-xl border border-input bg-background/60 px-3.5 focus-within:border-primary">
                    <User className="size-4 shrink-0 text-muted-foreground" />
                    <input
                      value={usuario}
                      onChange={(e) => setUsuario(e.target.value)}
                      placeholder="Login"
                      autoComplete="username"
                      autoCapitalize="none"
                      required
                      className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                    />
                  </label>
                  <label className="flex items-center gap-2.5 rounded-xl border border-input bg-background/60 px-3.5 focus-within:border-primary">
                    <Lock className="size-4 shrink-0 text-muted-foreground" />
                    <input
                      value={senha}
                      onChange={(e) => setSenha(e.target.value)}
                      placeholder="Senha"
                      type={ver ? "text" : "password"}
                      autoComplete="current-password"
                      required
                      className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                    />
                    <button type="button" onClick={() => setVer((v) => !v)} className="text-muted-foreground hover:text-foreground" aria-label={ver ? "Ocultar senha" : "Mostrar senha"}>
                      {ver ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </label>

                  {erro && <p className="text-center text-xs font-medium text-destructive">{erro}</p>}

                  <button
                    type="submit"
                    disabled={loading}
                    className="mt-1 flex h-12 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground transition hover:brightness-110 disabled:opacity-70"
                  >
                    {loading ? <Loader2 className="size-4 animate-spin" /> : null}
                    {aberta ? "Abrindo…" : "Entrar"}
                  </button>
                </form>
                {/* Puxador */}
                <div className="absolute bottom-6 left-1/2 h-1.5 w-14 -translate-x-1/2 rounded-full bg-foreground/15" />
              </div>
            </div>
          </div>
        </div>
      </div>

      <footer className={`text-center text-[11px] text-muted-foreground transition-opacity ${aberta ? "opacity-0" : ""}`}>
        Share Brasil · Compartilhamento de aeronaves
      </footer>
    </main>
  );
}
