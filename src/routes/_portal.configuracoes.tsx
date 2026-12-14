import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Check,
  Edit3,
  KeyRound,
  Loader2,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Empty, PageHeader, Skeleton } from "@/components/portal/ui";
import { api, mensagemErro } from "@/lib/api";
import { usePortalConfiguracoes } from "@/lib/queries";
import type {
  PortalAcessoSecundario,
  PortalConfiguracoes,
  PortalFeature,
} from "@/lib/portal-types";

export const Route = createFileRoute("/_portal/configuracoes")({
  head: () => ({
    meta: [
      { title: "Configurações · Portal Cliente Share Brasil" },
      { name: "description", content: "Gerencie seu perfil e os acessos ao Portal Cliente." },
      { property: "og:title", content: "Configurações · Portal Cliente Share Brasil" },
      {
        property: "og:description",
        content: "Gerencie seu perfil e os acessos ao Portal Cliente.",
      },
    ],
  }),
  component: Configuracoes,
});

const MODULOS: Array<{ id: PortalFeature; titulo: string; descricao: string }> = [
  { id: "agendamento", titulo: "Agendamento", descricao: "Solicitações de voo e diário de bordo" },
  { id: "financeiro", titulo: "Financeiro", descricao: "Despesas, balanço e abastecimentos" },
  { id: "aeronave", titulo: "Sua Aeronave", descricao: "Dados e informações da aeronave" },
  { id: "manutencao", titulo: "Manutenção", descricao: "Próxima revisão e histórico de serviços" },
];
const TODOS_MODULOS = MODULOS.map((m) => m.id);
type PerfilForm = {
  endereco: string;
  cidade: string;
  uf: string;
  telefone_financeiro: string;
  contato_financeiro: string;
  emails: string[];
};
type AcessoForm = { nome: string; login: string; senha: string; permissoes: PortalFeature[] };
const perfilVazio: PerfilForm = {
  endereco: "",
  cidade: "",
  uf: "",
  telefone_financeiro: "",
  contato_financeiro: "",
  emails: [],
};
const acessoVazio = (): AcessoForm => ({
  nome: "",
  login: "",
  senha: "",
  permissoes: [...TODOS_MODULOS],
});
const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-border bg-background px-3.5 text-base outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15 sm:text-sm";
const labelClass = "block text-xs font-semibold text-muted-foreground";
function emailsDoCadastro(valor: unknown): string[] {
  if (Array.isArray(valor)) return valor.flatMap(emailsDoCadastro);
  if (typeof valor !== "string") return [];
  return valor
    .replace(/[[\]{}"'\\]/g, " ")
    .split(/[\s,;]+/)
    .filter(Boolean);
}

const perfilDoCadastro = (perfil: PortalConfiguracoes["perfil"]): PerfilForm => ({
  endereco: perfil.endereco || "",
  cidade: perfil.cidade || "",
  uf: perfil.uf || "",
  telefone_financeiro: perfil.telefone_financeiro || "",
  contato_financeiro: perfil.contato_financeiro || "",
  emails: emailsDoCadastro(perfil.emails),
});

function Configuracoes() {
  const queryClient = useQueryClient();
  const { data, isLoading, isError, error, refetch, isFetching } = usePortalConfiguracoes();
  const [perfil, setPerfil] = useState<PerfilForm>(perfilVazio);
  const [salvandoPerfil, setSalvandoPerfil] = useState(false);
  const [modoAcesso, setModoAcesso] = useState<"novo" | string | null>(null);
  const [acesso, setAcesso] = useState<AcessoForm>(acessoVazio());
  const [salvandoAcesso, setSalvandoAcesso] = useState(false);
  const [excluindo, setExcluindo] = useState<string | null>(null);
  const [editandoPerfil, setEditandoPerfil] = useState(false);

  useEffect(() => {
    if (!data) return;
    setPerfil(perfilDoCadastro(data.perfil));
  }, [data]);

  async function salvarPerfil(event: FormEvent) {
    event.preventDefault();
    setSalvandoPerfil(true);
    try {
      const emails = perfil.emails.map((email) => email.trim()).filter(Boolean);
      await api("configuracoes/perfil", {
        method: "PUT",
        body: JSON.stringify({ ...perfil, uf: perfil.uf.toUpperCase().slice(0, 2), emails }),
      });
      await queryClient.invalidateQueries({ queryKey: ["portal-configuracoes"] });
      await queryClient.invalidateQueries({ queryKey: ["contexto"] });
      setEditandoPerfil(false);
      toast.success("Perfil atualizado.");
    } catch (err) {
      toast.error(mensagemErro(err));
    } finally {
      setSalvandoPerfil(false);
    }
  }

  function abrirNovoAcesso() {
    setAcesso(acessoVazio());
    setModoAcesso("novo");
  }

  function abrirEdicao(item: PortalAcessoSecundario) {
    setAcesso({
      nome: item.nome || "",
      login: item.login,
      senha: "",
      permissoes: item.permissoes ? [...item.permissoes] : [...TODOS_MODULOS],
    });
    setModoAcesso(item.id);
  }

  async function salvarAcesso(event: FormEvent) {
    event.preventDefault();
    if (modoAcesso === null) return;
    setSalvandoAcesso(true);
    const isNovo = modoAcesso === "novo";
    const body: Record<string, unknown> = {
      nome: acesso.nome.trim(),
      login: acesso.login.trim().toLowerCase(),
      permissoes: acesso.permissoes,
    };
    if (isNovo || acesso.senha) body["senha"] = acesso.senha;
    try {
      await api(
        isNovo
          ? "configuracoes/acessos"
          : `configuracoes/acessos/${encodeURIComponent(modoAcesso)}`,
        {
          method: isNovo ? "POST" : "PUT",
          body: JSON.stringify(body),
        },
      );
      await queryClient.invalidateQueries({ queryKey: ["portal-configuracoes"] });
      toast.success(isNovo ? "Acesso criado." : "Acesso atualizado.");
      setModoAcesso(null);
    } catch (err) {
      toast.error(mensagemErro(err));
    } finally {
      setSalvandoAcesso(false);
    }
  }

  async function removerAcesso(item: PortalAcessoSecundario) {
    if (
      !window.confirm(
        `Remover o acesso “${item.nome || item.login}”? Esse login deixará de entrar no portal.`,
      )
    )
      return;
    setExcluindo(item.id);
    try {
      await api(`configuracoes/acessos/${encodeURIComponent(item.id)}`, { method: "DELETE" });
      await queryClient.invalidateQueries({ queryKey: ["portal-configuracoes"] });
      toast.success("Acesso removido.");
    } catch (err) {
      toast.error(mensagemErro(err));
    } finally {
      setExcluindo(null);
    }
  }

  const togglePermissao = (id: PortalFeature) => {
    setAcesso((current) => ({
      ...current,
      permissoes: current.permissoes.includes(id)
        ? current.permissoes.filter((value) => value !== id)
        : [...current.permissoes, id],
    }));
  };

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow="Conta principal"
        title="Configurações"
        description="Atualize os dados de contato e controle o que outros logins podem consultar no portal."
      />
      <div className="space-y-5 px-4 pb-8 sm:px-8">
        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-80" />
            <Skeleton className="h-64" />
          </div>
        ) : isError || !data ? (
          <section className="panel flex flex-col items-center gap-3 p-8 text-center">
            <ShieldCheck className="size-6 text-warning" />
            <div>
              <h2 className="text-sm font-semibold">Não foi possível abrir as configurações</h2>
              <p className="mt-1 text-sm text-muted-foreground">{mensagemErro(error)}</p>
            </div>
            <button
              onClick={() => void refetch()}
              className="rounded-xl border border-border px-4 py-2 text-sm font-medium hover:bg-surface-2"
            >
              {isFetching ? "Carregando…" : "Tentar novamente"}
            </button>
          </section>
        ) : (
          <>
            <form onSubmit={salvarPerfil} className="panel overflow-hidden">
              <div
                className={`flex items-start justify-between gap-3 px-5 py-4 sm:px-6 ${editandoPerfil ? "border-b border-border" : ""}`}
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                    <UserRound className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-sm font-semibold">
                      Perfil do {data.tipo === "cliente" ? "cliente" : "sócio"}
                    </h2>
                    <p className="mt-1 text-xs text-muted-foreground">
                      A razão social ou o nome estão vinculados ao cadastro e não podem ser
                      alterados aqui.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (editandoPerfil) setPerfil(perfilDoCadastro(data.perfil));
                    setEditandoPerfil(!editandoPerfil);
                  }}
                  className="inline-flex h-9 shrink-0 items-center rounded-xl border border-border px-3 text-xs font-semibold hover:bg-surface-2"
                >
                  {editandoPerfil ? "Cancelar" : "Editar"}
                </button>
              </div>
              {editandoPerfil && (
                <>
                  <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
                    <label className={labelClass}>
                      Razão social / nome
                      <input
                        value={data.perfil.nome || "Não informado"}
                        readOnly
                        className={`${inputClass} cursor-not-allowed bg-surface text-muted-foreground`}
                      />
                    </label>
                    <label className={labelClass}>
                      Endereço
                      <input
                        value={perfil.endereco}
                        onChange={(e) => setPerfil({ ...perfil, endereco: e.target.value })}
                        className={inputClass}
                        autoComplete="street-address"
                      />
                    </label>
                    <label className={labelClass}>
                      Cidade
                      <input
                        value={perfil.cidade}
                        onChange={(e) => setPerfil({ ...perfil, cidade: e.target.value })}
                        className={inputClass}
                        autoComplete="address-level2"
                      />
                    </label>
                    <label className={labelClass}>
                      UF
                      <input
                        value={perfil.uf}
                        onChange={(e) =>
                          setPerfil({ ...perfil, uf: e.target.value.toUpperCase().slice(0, 2) })
                        }
                        className={inputClass}
                        maxLength={2}
                        autoComplete="address-level1"
                      />
                    </label>
                    <label className={labelClass}>
                      Telefone financeiro
                      <input
                        value={perfil.telefone_financeiro}
                        onChange={(e) =>
                          setPerfil({ ...perfil, telefone_financeiro: e.target.value })
                        }
                        className={inputClass}
                        type="tel"
                        autoComplete="tel"
                      />
                    </label>
                    <label className={labelClass}>
                      Contato financeiro
                      <input
                        value={perfil.contato_financeiro}
                        onChange={(e) =>
                          setPerfil({ ...perfil, contato_financeiro: e.target.value })
                        }
                        className={inputClass}
                      />
                    </label>
                    <div className="sm:col-span-2">
                      <p className={labelClass}>E-mails</p>
                      <div className="mt-1.5 space-y-2">
                        {perfil.emails.map((email, index) => (
                          <div key={index} className="flex items-center gap-2">
                            <input
                              value={email}
                              type="email"
                              aria-label={`E-mail ${index + 1}`}
                              onChange={(e) =>
                                setPerfil({
                                  ...perfil,
                                  emails: perfil.emails.map((item, i) =>
                                    i === index ? e.target.value : item,
                                  ),
                                })
                              }
                              className="h-11 min-w-0 flex-1 rounded-xl border border-border bg-background px-3.5 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                              placeholder="financeiro@empresa.com"
                            />
                            <button
                              type="button"
                              aria-label={`Remover e-mail ${index + 1}`}
                              onClick={() =>
                                setPerfil({
                                  ...perfil,
                                  emails: perfil.emails.filter((_, i) => i !== index),
                                })
                              }
                              className="grid size-11 shrink-0 place-items-center rounded-xl border border-border text-muted-foreground transition hover:text-destructive"
                            >
                              <Trash2 className="size-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => setPerfil({ ...perfil, emails: [...perfil.emails, ""] })}
                        className="mt-2 inline-flex h-9 items-center gap-2 rounded-xl border border-dashed border-border px-3 text-xs font-semibold text-primary hover:bg-primary/5"
                      >
                        <Plus className="size-3.5" /> Adicionar e-mail
                      </button>
                      <span className="mt-1.5 block text-xs font-normal text-muted-foreground">
                        Adicione um campo para cada e-mail.
                      </span>
                    </div>
                  </div>
                  <div className="flex justify-end border-t border-border px-5 py-4 sm:px-6">
                    <button
                      type="submit"
                      disabled={salvandoPerfil}
                      className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60"
                    >
                      {salvandoPerfil ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Save className="size-4" />
                      )}{" "}
                      Salvar perfil
                    </button>
                  </div>
                </>
              )}
            </form>

            <section className="panel overflow-hidden">
              <div className="flex min-w-0 flex-col gap-3 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-sky/10 text-sky">
                    <KeyRound className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-sm font-semibold">Acessos adicionais</h2>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Login principal:{" "}
                      <strong className="break-all font-medium text-foreground">
                        {data.login_principal}
                      </strong>
                      . Os acessos adicionais ficam limitados aos módulos selecionados.
                    </p>
                  </div>
                </div>
                {modoAcesso === null && (
                  <button
                    onClick={abrirNovoAcesso}
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-border px-4 text-sm font-semibold hover:bg-surface-2"
                  >
                    <Plus className="size-4" /> Criar acesso
                  </button>
                )}
              </div>

              {modoAcesso !== null && (
                <form
                  onSubmit={salvarAcesso}
                  className="border-b border-border bg-surface/50 p-5 sm:p-6"
                >
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <h3 className="text-sm font-semibold">
                      {modoAcesso === "novo" ? "Novo acesso" : "Editar acesso"}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setModoAcesso(null)}
                      aria-label="Cancelar edição"
                      className="rounded-lg p-2 text-muted-foreground hover:bg-surface-2"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className={labelClass}>
                      Nome para identificar o acesso
                      <input
                        required
                        value={acesso.nome}
                        onChange={(e) => setAcesso({ ...acesso, nome: e.target.value })}
                        className={inputClass}
                        maxLength={100}
                        autoComplete="name"
                      />
                    </label>
                    <label className={labelClass}>
                      Login
                      <input
                        required
                        value={acesso.login}
                        onChange={(e) =>
                          setAcesso({ ...acesso, login: e.target.value.toLowerCase() })
                        }
                        className={inputClass}
                        minLength={3}
                        maxLength={80}
                        pattern="[a-zA-Z0-9._-]{3,80}"
                        autoComplete="username"
                      />
                    </label>
                    <label className={`${labelClass} sm:col-span-2`}>
                      Senha{" "}
                      {modoAcesso !== "novo" && (
                        <span className="font-normal">(deixe em branco para manter a atual)</span>
                      )}
                      <input
                        value={acesso.senha}
                        onChange={(e) => setAcesso({ ...acesso, senha: e.target.value })}
                        className={inputClass}
                        type="password"
                        minLength={12}
                        maxLength={128}
                        required={modoAcesso === "novo"}
                        autoComplete="new-password"
                      />
                      <span className="mt-1 block font-normal">Mínimo de 12 caracteres.</span>
                    </label>
                  </div>
                  <fieldset className="mt-5">
                    <legend className="text-xs font-semibold text-muted-foreground">
                      O que este login poderá ver?
                    </legend>
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      {MODULOS.map((modulo) => (
                        <label
                          key={modulo.id}
                          className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-background p-3.5 hover:bg-surface-2"
                        >
                          <input
                            type="checkbox"
                            checked={acesso.permissoes.includes(modulo.id)}
                            onChange={() => togglePermissao(modulo.id)}
                            className="mt-0.5 size-4 accent-primary"
                          />
                          <span>
                            <span className="block text-sm font-medium text-foreground">
                              {modulo.titulo}
                            </span>
                            <span className="mt-0.5 block text-xs font-normal">
                              {modulo.descricao}
                            </span>
                          </span>
                        </label>
                      ))}
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Sem acessos secundários configurados, o login principal continua com acesso
                      livre a todos os módulos.
                    </p>
                  </fieldset>
                  <div className="mt-5 flex flex-col-reverse justify-end gap-2 sm:flex-row">
                    <button
                      type="button"
                      onClick={() => setModoAcesso(null)}
                      className="h-10 rounded-xl border border-border px-4 text-sm font-medium hover:bg-surface-2"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={salvandoAcesso}
                      className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60"
                    >
                      {salvandoAcesso ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Save className="size-4" />
                      )}{" "}
                      {modoAcesso === "novo" ? "Criar login" : "Salvar alterações"}
                    </button>
                  </div>
                </form>
              )}

              {data.acessos.length === 0 && modoAcesso === null ? (
                <Empty
                  icon={ShieldCheck}
                  title="Nenhum acesso adicional criado"
                  text="Até você criar outro login, o login principal permanece com acesso livre a todos os módulos."
                />
              ) : data.acessos.length > 0 ? (
                <div className="divide-y divide-border">
                  {data.acessos.map((item) => {
                    const permissoes = item.permissoes ?? TODOS_MODULOS;
                    return (
                      <article
                        key={item.id}
                        className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                      >
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-semibold">
                            {item.nome || "Acesso secundário"}
                          </h3>
                          <p className="mt-1 min-w-0 text-xs text-muted-foreground">
                            Login: <span className="break-all font-medium text-foreground">
                              {item.login}
                            </span>
                          </p>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {permissoes.length ? (
                              permissoes.map((id) => (
                                <span
                                  key={id}
                                  className="rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-semibold text-primary"
                                >
                                  {MODULOS.find((item) => item.id === id)?.titulo}
                                </span>
                              ))
                            ) : (
                              <span className="rounded-full bg-warning/10 px-2.5 py-1 text-[10px] font-semibold text-warning">
                                Sem módulos liberados
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            onClick={() => abrirEdicao(item)}
                            disabled={modoAcesso !== null}
                            className="inline-flex h-9 items-center gap-2 rounded-lg border border-border px-3 text-xs font-semibold hover:bg-surface-2 disabled:opacity-50"
                          >
                            <Edit3 className="size-3.5" /> Editar
                          </button>
                          <button
                            onClick={() => void removerAcesso(item)}
                            disabled={excluindo === item.id || modoAcesso !== null}
                            aria-label={`Remover acesso ${item.login}`}
                            className="grid size-9 place-items-center rounded-lg border border-border text-destructive hover:bg-destructive/5 disabled:opacity-50"
                          >
                            {excluindo === item.id ? (
                              <Loader2 className="size-4 animate-spin" />
                            ) : (
                              <Trash2 className="size-4" />
                            )}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : null}
              <div className="flex items-start gap-2 border-t border-border bg-surface/40 px-5 py-3.5 text-xs text-muted-foreground sm:px-6">
                <Check className="mt-0.5 size-4 shrink-0 text-success" /> Somente este login
                principal pode alterar o perfil e administrar os acessos. As permissões também são
                verificadas pelo servidor.
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
