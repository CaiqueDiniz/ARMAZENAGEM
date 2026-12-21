/** Nome do sistema em texto. O logotipo oficial entra aqui quando o arquivo for fornecido. */
export function Marca({ className = "", grande }: { className?: string; grande?: boolean }) {
  return (
    <span className={`block font-estreita leading-tight ${className}`}>
      <span className={`block font-semibold ${grande ? "text-2xl lg:text-5xl" : "text-2xl"}`}>Bunge</span>
      <span className={`block ${grande ? "text-base lg:mt-1 lg:text-2xl" : "text-base"}`}>Recebimento de grãos</span>
    </span>
  );
}
