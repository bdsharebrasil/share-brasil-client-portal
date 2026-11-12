import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { apiBlob, mensagemErro } from "@/lib/api";

// O dialog abre no clique; a requisição inicia depois de montado. Sem popups.
export function DocumentoDialog({ path, onClose }: { path: string | null; onClose: () => void }) {
  const [file, setFile] = useState<{ path: string; url: string; type: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    let objectUrl: string | undefined;
    let active = true;
    setFile(null);
    setError(null);
    void apiBlob(path, controller.signal)
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setFile({ path, url: objectUrl, type: blob.type });
      })
      .catch((err) => {
        if (active) setError(mensagemErro(err));
      });
    return () => {
      active = false;
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [path]);
  const current = file?.path === path ? file : null;
  return (
    <Dialog
      open={!!path}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-w-5xl w-[95vw] h-[85dvh] flex flex-col max-sm:w-full max-sm:h-[88dvh]">
        <DialogHeader>
          <DialogTitle>Documento</DialogTitle>
          <DialogDescription>Visualize o documento ou salve uma cópia.</DialogDescription>
        </DialogHeader>
        {error ? (
          <p role="alert">{error}</p>
        ) : !current ? (
          <p role="status">Carregando documento…</p>
        ) : (
          <>
            <a href={current.url} download="documento" className="text-primary underline">
              Baixar documento
            </a>
            {current.type.startsWith("image/") ? (
              <img
                src={current.url}
                alt="Documento anexado"
                className="min-h-0 flex-1 object-contain"
              />
            ) : (
              <iframe
                src={current.url}
                title="Documento PDF"
                className="min-h-0 flex-1 w-full rounded-xl"
              />
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
