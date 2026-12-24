import Image from "next/image";
import { ViewTransition } from "react";
import { IlustracaoUnidade } from "@/componentes/ilustracao";
import logoBunge from "@/componentes/logo-bunge-branco.png";
import "./acesso.css";

export default function LayoutAcesso({ children }: { children: React.ReactNode }) {
  return (
    // Ao entrar, esta tela some aos poucos por cima do sistema.
    <ViewTransition exit="acesso-saida" default="none">
      <div className="acesso">
        <aside className="acesso-identidade">
          <Image src={logoBunge} alt="Bunge" preload unoptimized className="acesso-marca acesso-surge" />
          <p className="acesso-titulo acesso-surge">Recebimento e armazenagem de grãos.</p>
          <IlustracaoUnidade />
        </aside>
        <main className="acesso-formulario">
          <div className="acesso-conteudo">{children}</div>
        </main>
      </div>
    </ViewTransition>
  );
}
