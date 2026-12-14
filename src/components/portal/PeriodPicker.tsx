import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, ChevronLeft, X } from "lucide-react";
import { mesLabel } from "@/lib/format";

export type AtalhoPeriodo = { label: string; meses: string[] };

type Props = {
  value: string[];
  options: string[];
  atalhos: AtalhoPeriodo[];
  rotulo: string;
  minimo: number;
  mesAnterior?: string;
  onChange: (meses: string[]) => void;
};

export function PeriodPicker({
  value,
  options,
  atalhos,
  rotulo,
  minimo,
  mesAnterior,
  onChange,
}: Props) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const id = useId();
  const ordenadas = [...new Set(options)].sort().reverse();

  useEffect(() => {
    const node = dialogRef.current;
    if (!node) return;
    if (!open) {
      if (node.open) node.close();
      return;
    }
    if (!node.open) node.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
      if (node.open) node.close();
    };
  }, [open]);

  const alternar = (mes: string) =>
    setDraft((prev) =>
      prev.includes(mes)
        ? prev.length > minimo
          ? prev.filter((item) => item !== mes)
          : prev
        : [...prev, mes],
    );

  return (
    <>
      <style>{ESTILOS}</style>
      <button
        type="button"
        className="pp-trigger"
        onClick={() => {
          setDraft(value);
          setOpen(true);
        }}
      >
        <span>{rotulo}</span>
        <ChevronDown size={15} />
      </button>
      <dialog
        ref={dialogRef}
        className="pp-dialog"
        aria-labelledby={`${id}-titulo`}
        onCancel={() => setOpen(false)}
      >
        <div className="pp-body">
          <header className="pp-header">
            <div>
              <h2 id={`${id}-titulo`}>Período de consulta</h2>
              <p>Escolha um ou mais meses.</p>
            </div>
            <button
              type="button"
              className="pp-close"
              aria-label="Fechar seleção de período"
              onClick={() => setOpen(false)}
            >
              <X size={19} />
            </button>
          </header>
          <div className="pp-shortcuts">
            {atalhos.map((item) => (
              <button
                type="button"
                className="pp-action"
                key={item.label}
                onClick={() => setDraft(item.meses)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="pp-months" role="group" aria-label="Meses disponíveis">
            {ordenadas.map((mes) => (
              <button
                type="button"
                key={mes}
                aria-pressed={draft.includes(mes)}
                onClick={() => alternar(mes)}
              >
                <span>{mesLabel(mes)}</span>
                {draft.includes(mes) && <Check size={14} />}
              </button>
            ))}
          </div>
          <div className="pp-actions">
            {mesAnterior ? (
              <button type="button" className="pp-action" onClick={() => setDraft([mesAnterior])}>
                <ChevronLeft size={15} />
                Mês anterior
              </button>
            ) : (
              <span />
            )}
            <button
              type="button"
              className="pp-action pp-primary"
              onClick={() => {
                onChange([...draft].sort());
                setOpen(false);
              }}
            >
              Aplicar período
              <Check size={15} />
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}

const ESTILOS = String.raw`
.pp-trigger {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 36px;
  padding: 7px 11px;
  border: 1px solid #ffffff18;
  border-radius: 11px;
  background: #14232d;
  color: #edf1f5;
  font-size: 12px;
  font-weight: 550;
  cursor: pointer;
}
.pp-trigger:hover {
  border-color: #b7e963;
  color: #b7e963;
}
.pp-dialog {
  border: 1px solid #ffffff18;
  border-radius: 24px;
  padding: 0;
  width: min(460px, calc(100vw - 24px));
  max-height: min(90dvh, 620px);
  background: #182129;
  color: #edf1f5;
  box-shadow: 0 30px 100px #00000066;
  overflow: hidden;
  margin: auto;
}
.pp-dialog::backdrop {
  background: #05090cb3;
  backdrop-filter: blur(5px);
  -webkit-backdrop-filter: blur(5px);
}
.pp-body {
  padding: 18px;
}
.pp-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 12px;
}
.pp-header h2 {
  font-size: 18px;
  font-weight: 600;
  letter-spacing: -0.04em;
}
.pp-header p {
  font-size: 12px;
  color: #99a8b5;
  line-height: 1.6;
  margin-top: 7px;
}
.pp-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border: 0;
  border-radius: 11px;
  background: #ffffff0d;
  color: #edf1f5;
  cursor: pointer;
}
.pp-shortcuts {
  display: flex;
  gap: 7px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}
.pp-shortcuts .pp-action {
  flex: 1;
}
.pp-action {
  min-height: 34px;
  padding: 6px 8px;
  border: 1px solid #ffffff18;
  border-radius: 11px;
  background: #232f39;
  color: #edf1f5;
  font-size: 11px;
  font-weight: 550;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  cursor: pointer;
}
.pp-action:hover,
.pp-months button:hover {
  border-color: #b7e963;
  color: #b7e963;
}
.pp-action.pp-primary,
.pp-action.pp-primary:hover,
.pp-action.pp-primary:focus-visible {
  background: #b7e963;
  border-color: #b7e963;
  color: #0f1a12;
}
.pp-action.pp-primary:hover {
  filter: brightness(1.05);
}
.pp-months {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 5px;
  padding: 2px;
}
.pp-months button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-height: 34px;
  border: 1px solid #ffffff18;
  border-radius: 9px;
  background: #232f39;
  font-size: 11px;
  color: #99a8b5;
  text-transform: capitalize;
  cursor: pointer;
}
.pp-months button[aria-pressed="true"] {
  color: #b7e963;
  border-color: #b7e963;
  background: #29443a;
}
.pp-actions {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  padding-top: 12px;
  margin-top: 12px;
  border-top: 1px solid #ffffff18;
}
@media (max-width: 480px) {
  .pp-body { padding: 14px; }
  .pp-months { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4px; }
  .pp-months button { min-height: 32px; }
}
`;
