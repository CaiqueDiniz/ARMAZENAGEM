import type { Metadata } from "next";
import { Cabecalho } from "@/componentes/cabecalho";
import { exigirPermissao } from "@/lib/acesso/atual";
import { pode } from "@/lib/acesso/permissoes";
import { lerLimites, LIMITES } from "@/lib/cadastros/alertas";
import { armazenamento } from "@/lib/dados";
import { FormularioLimites } from "./formulario";

export const metadata: Metadata = { title: "Limites de tempo" };

export default async function PaginaLimites() {
  const usuario = await exigirPermissao("cadastros.ver");
  const limites = await lerLimites(armazenamento);
  return (
    <>
      <Cabecalho
        titulo="Limites de tempo"
        descricao="A partir de quantos minutos cada etapa é considerada atrasada. Valem para os alertas e para os tempos em vermelho."
      />
      <FormularioLimites
        campos={LIMITES.map((l) => ({ ...l, minutos: limites[l.chave] }))}
        podeEditar={pode(usuario, "cadastros.editar")}
      />
    </>
  );
}
