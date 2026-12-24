import Image from "next/image";
import logoBunge from "./logo-bunge-branco.png";

/** Logotipo e nome do sistema, para fundo azul. "Compacta" é só o logotipo, para o menu recolhido. */
export function Marca({ className = "", compacta }: { className?: string; compacta?: boolean }) {
  return (
    <span className={`block font-estreita leading-tight ${className}`}>
      <Image src={logoBunge} alt="Bunge" loading="eager" unoptimized className={compacta ? "h-auto w-12" : "h-8 w-auto"} />
      {!compacta && <span className="mt-1.5 block text-base whitespace-nowrap">Recebimento de grãos</span>}
    </span>
  );
}
