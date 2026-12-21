import type { NextRequest } from "next/server";
import { exigirPermissao } from "@/lib/acesso/atual";
import { enviarArquivo, recusar } from "@/lib/arquivos";
import { baixarCopia } from "@/lib/copias";
import { armazenamento, copias } from "@/lib/dados";

export async function GET(pedido: NextRequest) {
  const autor = await exigirPermissao("copias.gerenciar");
  const nome = pedido.nextUrl.searchParams.get("nome") ?? "";
  const texto = await baixarCopia(armazenamento, copias, autor, nome);
  return texto === null
    ? recusar("Esta cópia não existe mais.", 404)
    : enviarArquivo(texto, `graos-${nome.replace(/\.json$/, "")}`, "json");
}
