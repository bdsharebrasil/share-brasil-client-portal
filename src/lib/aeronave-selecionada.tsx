import { createContext, useContext, useState, type ReactNode } from "react";
import type { Participacao } from "./portal-types";

type AeronaveSelecionadaValue = {
  aeronaves: Participacao[];
  aeronave: Participacao | undefined;
  aeronaveId: string;
  setAeronaveId: (id: string) => void;
};

const AeronaveSelecionadaContext = createContext<AeronaveSelecionadaValue | null>(null);

export function AeronaveSelecionadaProvider({
  aeronaves,
  children,
}: {
  aeronaves: Participacao[];
  children: ReactNode;
}) {
  const [escolhida, setEscolhida] = useState("");
  const aeronave =
    aeronaves.find((item) => item.aeronave_id === escolhida) ?? aeronaves[0];
  const value: AeronaveSelecionadaValue = {
    aeronaves,
    aeronave,
    aeronaveId: aeronave?.aeronave_id ?? "",
    setAeronaveId: setEscolhida,
  };
  return (
    <AeronaveSelecionadaContext.Provider value={value}>
      {children}
    </AeronaveSelecionadaContext.Provider>
  );
}

export function useAeronaveSelecionada() {
  const value = useContext(AeronaveSelecionadaContext);
  if (!value) throw new Error("useAeronaveSelecionada fora do AeronaveSelecionadaProvider");
  return value;
}
