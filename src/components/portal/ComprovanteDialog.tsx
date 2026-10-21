import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { FileUp, Loader2, Paperclip } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { api, mensagemErro } from "@/lib/api";

export type AlvoComprovante = { tipo: "rateio" | "abastecimento"; id: string; titulo: string; valor: string };

export function ComprovanteDialog({ alvo, onClose }: { alvo: AlvoComprovante | null; onClose: () => void }) {
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [obs, setObs] = useState("");
  const [enviando, setEnviando] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const qc = useQueryClient();

  function fechar() {
    setArquivo(null);
    setObs("");
    onClose();
  }

  async function enviar() {
    if (!alvo || !arquivo) return;
    setEnviando(true);
    try {
      const fd = new FormData();
      fd.set("tipo", alvo.tipo);
      fd.set("referencia_id", alvo.id);
      fd.set("observacao", obs);
      fd.set("arquivo", arquivo);
      await api("comprovantes", { method: "POST", body: fd });
      toast.success("Comprovante enviado", { description: "A Share Brasil vai conferir e dar baixa no lançamento." });
      qc.invalidateQueries({ queryKey: ["baixas"] });
      qc.invalidateQueries({ queryKey: ["abastecimentos"] });
      fechar();
    } catch (e) {
      toast.error(mensagemErro(e));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open={!!alvo} onOpenChange={(o) => !o && fechar()}>
      <DialogContent className="max-w-md rounded-3xl border-border bg-surface">
        <DialogHeader>
          <DialogTitle className="font-display">Enviar comprovante</DialogTitle>
          <DialogDescription>Anexe o comprovante para solicitar a baixa deste lançamento.</DialogDescription>
        </DialogHeader>
        {alvo && (
          <div className="panel-inset flex items-center justify-between gap-3 p-3.5">
            <p className="min-w-0 truncate text-sm">{alvo.titulo}</p>
            <p className="num shrink-0 text-sm font-semibold">{alvo.valor}</p>
          </div>
        )}
        <input ref={input} type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => setArquivo(e.target.files?.[0] ?? null)} />
        <button
          onClick={() => input.current?.click()}
          className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-input px-4 py-7 text-center transition-colors hover:border-primary/60"
        >
          {arquivo ? <Paperclip className="size-5 text-primary" /> : <FileUp className="size-5 text-muted-foreground" />}
          <span className="max-w-full truncate text-sm font-medium">{arquivo ? arquivo.name : "Selecionar arquivo"}</span>
          <span className="text-[11px] text-muted-foreground">PDF, JPG, PNG ou WEBP · até 10 MB</span>
        </button>
        <textarea
          value={obs}
          onChange={(e) => setObs(e.target.value)}
          maxLength={500}
          rows={2}
          placeholder="Observação (opcional)"
          className="w-full resize-none rounded-xl border border-input bg-background/50 px-3.5 py-2.5 text-sm outline-none focus:border-primary"
        />
        <div className="flex gap-2">
          <button onClick={fechar} className="h-11 flex-1 rounded-xl border border-border text-sm font-medium hover:bg-surface-2">
            Cancelar
          </button>
          <button
            onClick={enviar}
            disabled={!arquivo || enviando}
            className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            {enviando && <Loader2 className="size-4 animate-spin" />}
            Solicitar baixa
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
