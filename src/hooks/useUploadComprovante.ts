import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { validarComprovante } from "@/lib/comprovante";
export { COMPROVANTE_ACCEPT, validarComprovante } from "@/lib/comprovante";

export function useUploadComprovante() {
  const [enviando, setEnviando] = useState(false);
  const busy = useRef(false);
  const qc = useQueryClient();
  async function upload({
    arquivo,
    tipo,
    id,
    observacao = "",
  }: {
    arquivo: File;
    tipo: "rateio" | "abastecimento";
    id: string;
    observacao?: string;
  }) {
    validarComprovante(arquivo);
    if (busy.current) throw new Error("Aguarde o envio atual.");
    busy.current = true;
    setEnviando(true);
    try {
      const body = new FormData();
      body.set("arquivo", arquivo);
      body.set("tipo", tipo);
      body.set("referencia_id", id);
      body.set("observacao", observacao);
      await api("comprovantes", { method: "POST", body });
      await Promise.all(
        ["baixas", "abastecimentos", "financeiro", "overview", "balanco"].map((key) =>
          qc.invalidateQueries({ queryKey: [key] }),
        ),
      );
    } finally {
      busy.current = false;
      setEnviando(false);
    }
  }
  return { upload, enviando };
}
