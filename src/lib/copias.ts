import type { Armazenamento, Copia, Copias } from "./dados/tipos";
import { registrar, type Autor } from "./auditoria";
import { escreverDataHora } from "./datas";
import { falha, type Resultado } from "./resultado";
import { simplificar } from "./texto";

const ENTIDADE = "Cópias de segurança";
export const CONFIRMACAO = "restaurar";

const evento = (nome: string, criadaEm: string) => ({
  entidade: ENTIDADE,
  registroId: nome,
  registroNome: `cópia de ${escreverDataHora(criadaEm)}`,
});

export async function fazerCopia(armazenamento: Armazenamento, copias: Copias, autor: Autor): Promise<Resultado> {
  let copia: Copia;
  try {
    copia = await copias.criar("manual");
  } catch {
    const onde = copias.pasta ? `em ${copias.pasta}. Confira se a pasta existe e tem espaço.` : "no banco. Tente de novo.";
    return falha({}, `Não foi possível gravar ${onde}`);
  }
  await armazenamento.transacao((tx) => registrar(tx, autor, { ...evento(copia.nome, copia.criadaEm), acao: "fez" }));
  return { ok: true, mensagem: "Cópia de segurança feita." };
}

/** O arquivo tem todos os dados, inclusive de pessoas: cada saída fica registrada. */
export async function baixarCopia(armazenamento: Armazenamento, copias: Copias, autor: Autor, nome: string) {
  const texto = await copias.ler(nome);
  const copia = (await copias.listar()).find((c) => c.nome === nome);
  if (texto === null || !copia) return null;
  await armazenamento.transacao((tx) => registrar(tx, autor, { ...evento(nome, copia.criadaEm), acao: "baixou" }));
  return texto;
}

export async function restaurarCopia(copias: Copias, autor: Autor, nome: string, confirmacao: string): Promise<Resultado> {
  if (simplificar(confirmacao) !== CONFIRMACAO) {
    return falha({ confirmacao: `Digite ${CONFIRMACAO} para confirmar.` });
  }
  const copia = (await copias.listar()).find((c) => c.nome === nome);
  if (!copia) return falha({}, "Esta cópia não existe mais.");
  try {
    const { erro } = await copias.restaurar(nome, (tx) =>
      registrar(tx, autor, { ...evento(nome, copia.criadaEm), acao: "restaurou" }),
    );
    return erro ? falha({}, erro) : { ok: true, mensagem: "Cópia restaurada." };
  } catch (erro) {
    console.error("Falha ao restaurar a cópia:", erro);
    return falha({}, "Não foi possível restaurar. Os dados atuais não foram alterados.");
  }
}
