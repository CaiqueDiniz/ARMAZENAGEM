import type { Armazenamento, Leitura, Produto } from "../dados/tipos";
import { comparar, registrar, type Autor } from "../auditoria";
import { falha, type Resultado } from "../resultado";
import { simplificar } from "../texto";
import { definicaoDe, type Definicao, type TipoCadastro } from "./definicoes";
import { escreverValor, lerCampo, type Entrada, type RegistroCadastro, type Valor } from "./valores";

function paraAuditoria(def: Definicao, registro: Record<string, Valor>, produtos: Produto[]) {
  return Object.fromEntries(def.campos.map((c) => [c.rotulo, escreverValor(c, registro[c.nome], produtos)]));
}

async function listarRegistros(dados: Leitura, def: Definicao) {
  return (await dados.listar(def.colecao)) as unknown as RegistroCadastro[];
}

export async function listarCadastro(dados: Leitura, tipo: TipoCadastro): Promise<RegistroCadastro[]> {
  const def = definicaoDe(tipo);
  const registros = await listarRegistros(dados, def);
  return registros.sort((a, b) => {
    for (const campo of def.ordenarPor) {
      const [x, y] = [a[campo], b[campo]];
      const ordem =
        typeof x === "number" && typeof y === "number"
          ? x - y
          : String(x).localeCompare(String(y), "pt-BR", { numeric: true });
      if (ordem) return ordem;
    }
    return 0;
  });
}

export async function salvarCadastro(
  armazenamento: Armazenamento,
  autor: Autor,
  tipo: TipoCadastro,
  id: string | null,
  entrada: Entrada,
): Promise<Resultado> {
  const def = definicaoDe(tipo);

  return armazenamento.transacao(async (tx) => {
    const produtos = await tx.listar("produtos");
    const registros = await listarRegistros(tx, def);
    const atual = id ? registros.find((r) => r.id === id) : undefined;
    if (id && !atual) return falha({}, "Este cadastro não existe mais. Atualize a página.");

    const valores: Record<string, Valor> = {};
    const erros: Record<string, string> = {};
    for (const campo of def.campos) {
      const lido = lerCampo(campo, entrada[campo.nome], produtos);
      if ("erro" in lido) erros[campo.nome] = lido.erro;
      else valores[campo.nome] = lido.valor;
    }

    if (!erros.nome) {
      const repetido = registros.find(
        (r) =>
          r.id !== id &&
          simplificar(r.nome) === simplificar(valores.nome as string) &&
          (!def.porProduto || r.produtoId === valores.produtoId),
      );
      if (repetido) {
        erros.nome = repetido.ativo
          ? `Já existe "${repetido.nome}" neste cadastro.`
          : `"${repetido.nome}" já existe e está inativo. Reative-o em vez de criar outro.`;
      }
    }
    if (tipo === "turnos" && !erros.inicio && !erros.fim && valores.inicio === valores.fim) {
      erros.fim = "O fim precisa ser diferente do início.";
    }
    if (Object.keys(erros).length) return falha(erros);

    const ativo = atual ? entrada.ativo === "on" : true;
    const depois = paraAuditoria(def, valores, produtos);
    const nome = valores.nome as string;

    if (!atual) {
      const novo = await tx.inserir(def.colecao, { ...valores, ativo } as never);
      await registrar(tx, autor, {
        acao: "criou",
        entidade: def.titulo,
        registroId: novo.id,
        registroNome: nome,
        mudancas: comparar({}, depois),
      });
      return { ok: true, mensagem: `Cadastro adicionado: ${nome}.` };
    }

    const mudancas = comparar(paraAuditoria(def, atual, produtos), depois);
    if (mudancas.length || atual.ativo !== ativo) {
      await tx.atualizar(def.colecao, atual.id, { ...valores, ativo } as never);
      const evento = { entidade: def.titulo, registroId: atual.id, registroNome: nome };
      if (mudancas.length) await registrar(tx, autor, { ...evento, acao: "alterou", mudancas });
      if (atual.ativo !== ativo) await registrar(tx, autor, { ...evento, acao: ativo ? "reativou" : "inativou" });
    }
    return { ok: true, mensagem: `Cadastro salvo: ${nome}.` };
  });
}
