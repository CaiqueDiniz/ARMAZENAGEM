import type { NextRequest } from "next/server";
import { exigirPermissao } from "@/lib/acesso/atual";
import { enviarArquivo, recusar } from "@/lib/arquivos";
import { armazenamento } from "@/lib/dados";
import { escreverDataHora } from "@/lib/datas";
import { gerarExcel } from "@/lib/relatorios/excel";
import { ehRelatorio, montarRelatorio } from "@/lib/relatorios/montar";
import { gerarPdf, MAXIMO_LINHAS_PDF, totalDeLinhas } from "@/lib/relatorios/pdf";
import { lerFiltro } from "../filtro";

export async function GET(pedido: NextRequest) {
  const usuario = await exigirPermissao("relatorios.ver");
  const ler = (nome: string) => pedido.nextUrl.searchParams.get(nome) || undefined;
  const tipo = ler("tipo");
  if (!ehRelatorio(tipo)) return recusar("Este relatório não existe.", 404);

  const filtro = lerFiltro(ler);
  const relatorio = await montarRelatorio(armazenamento, tipo, filtro);
  const geradoPor = `Gerado em ${escreverDataHora(new Date().toISOString())} por ${usuario.nome}`;
  const nome = `${tipo}-${filtro.de}-a-${filtro.ate}`;

  if (ler("formato") === "xlsx") return enviarArquivo(gerarExcel(relatorio, geradoPor), nome, "xlsx");
  if (totalDeLinhas(relatorio) > MAXIMO_LINHAS_PDF) {
    return recusar("O relatório tem linhas demais para PDF. Diminua o período ou baixe em Excel.", 413);
  }
  return enviarArquivo(await gerarPdf(relatorio, geradoPor), nome, "pdf");
}
