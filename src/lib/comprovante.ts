export const COMPROVANTE_ACCEPT = "application/pdf,image/jpeg,image/png,image/webp";
export function validarComprovante(file: File): void {
  const extensions: Record<string, RegExp> = {
    "application/pdf": /\.pdf$/i,
    "image/jpeg": /\.jpe?g$/i,
    "image/png": /\.png$/i,
    "image/webp": /\.webp$/i,
  };
  if (!extensions[file.type]?.test(file.name)) throw new Error("Envie PDF, JPG, PNG ou WEBP.");
  if (file.size === 0) throw new Error("O arquivo está vazio.");
  if (file.size > 10 * 1024 * 1024) throw new Error("O arquivo deve ter até 10 MB.");
}
