import { exigirUsuario } from "@/lib/acesso/atual";
import { enviarArquivo, recusar } from "@/lib/arquivos";
import { armazenamento } from "@/lib/dados";
import { escreverDataHora } from "@/lib/datas";
import { ehRegistro, gerarRegistro } from "@/lib/pdf/registros";

export async function GET(_: Request, { params }: { params: Promise<{ id: string; registro: string }> }) {
  const usuario = await exigirUsuario();
  const { id, registro } = await params;
  const emitido = `Emitido em ${escreverDataHora(new Date().toISOString())} por ${usuario.nome}`;
  const r = ehRegistro(registro) ? await gerarRegistro(armazenamento, registro, id, emitido) : null;
  if (!r) return recusar("Este registro ainda não existe para a carga.", 404);
  return enviarArquivo(r.arquivo, r.nome, "pdf");
}
