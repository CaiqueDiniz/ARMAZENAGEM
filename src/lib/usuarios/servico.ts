import type { Armazenamento, Leitura, Perfil, Transacao, Usuario } from "../dados/tipos";
import { comparar, registrar, type Autor } from "../auditoria";
import { abrirSessao, encerrarSessoesDe } from "../acesso/sessoes";
import { ehPerfil, ehSoPainel, PERFIS } from "../acesso/permissoes";
import { conferirSenha, criticarSenha, gerarHash } from "../acesso/senha";
import { falha, type Falha, type Resultado } from "../resultado";
import { limpar, simplificar } from "../texto";

const ENTIDADE = "Usuários";

export type UsuarioVisivel = Omit<Usuario, "senhaHash">;
export type ComSessao = { ok: true; token: string } | Falha;

export async function listarUsuarios(dados: Leitura): Promise<UsuarioVisivel[]> {
  const visivel = (u: Usuario): UsuarioVisivel => {
    const copia: Partial<Usuario> = { ...u };
    delete copia.senhaHash;
    return copia as UsuarioVisivel;
  };
  return (await dados.listar("usuarios")).map(visivel).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

function criticarIdentificacao(nome: string, login: string) {
  const erros: Record<string, string> = {};
  if (nome.length < 3 || nome.length > 80) erros.nome = "Digite o nome completo.";
  if (!/^[a-z0-9][a-z0-9._-]{2,39}$/.test(login)) {
    erros.login = "Use de 3 a 40 letras, números, ponto ou hífen, sem espaços.";
  }
  return erros;
}

const legivel = (u: { nome: string; login: string; perfis: Perfil[] }) => ({
  Nome: u.nome,
  Usuário: u.login,
  Perfis: u.perfis.map((p) => PERFIS[p].rotulo).join(", "),
});

/** Só funciona enquanto não existe nenhum usuário. Já devolve uma sessão aberta. */
export async function criarPrimeiroAdministrador(
  armazenamento: Armazenamento,
  entrada: { nome: string; login: string; senha: string; confirmacao: string },
): Promise<ComSessao> {
  const nome = limpar(entrada.nome);
  const login = simplificar(entrada.login);
  const erros = criticarIdentificacao(nome, login);
  const critica = criticarSenha(entrada.senha);
  if (critica) erros.senha = critica;
  else if (entrada.senha !== entrada.confirmacao) erros.confirmacao = "As senhas não são iguais.";
  if (Object.keys(erros).length) return falha(erros);

  const senhaHash = await gerarHash(entrada.senha);
  return armazenamento.transacao(async (tx) => {
    if ((await tx.listar("usuarios")).length) {
      return falha({}, "O primeiro acesso já foi feito. Entre com seu usuário.");
    }
    const novo = await tx.inserir("usuarios", {
      nome,
      login,
      senhaHash,
      perfis: ["administrador"],
      ativo: true,
      deveTrocarSenha: false,
      ultimoAcessoEm: null,
    });
    await registrar(tx, novo, {
      acao: "criou",
      entidade: ENTIDADE,
      registroId: novo.id,
      registroNome: nome,
      mudancas: comparar({}, legivel(novo)),
    });
    return { ok: true, token: await abrirSessao(tx, novo.id) };
  });
}

async function haOutroAdministrador(tx: Transacao, id: string) {
  return (await tx.listar("usuarios")).some((u) => u.id !== id && u.ativo && u.perfis.includes("administrador"));
}

export async function salvarUsuario(
  armazenamento: Armazenamento,
  autor: Autor,
  id: string | null,
  entrada: { nome: string; login: string; perfis: string[]; senha: string; ativo: boolean },
): Promise<Resultado> {
  const nome = limpar(entrada.nome);
  const login = simplificar(entrada.login);
  const perfis = [...new Set(entrada.perfis.filter(ehPerfil))];
  const erros = criticarIdentificacao(nome, login);
  if (!perfis.length) erros.perfis = "Escolha pelo menos um perfil.";
  if (!id) {
    const critica = criticarSenha(entrada.senha);
    if (critica) erros.senha = critica;
  }
  if (Object.keys(erros).length) return falha(erros);
  const senhaHash = id ? "" : await gerarHash(entrada.senha);

  return armazenamento.transacao(async (tx) => {
    const usuarios = await tx.listar("usuarios");
    if (usuarios.some((u) => u.login === login && u.id !== id)) return falha({ login: "Este usuário já existe." });

    if (!id) {
      const novo = await tx.inserir("usuarios", {
        nome,
        login,
        senhaHash,
        perfis,
        ativo: true,
        deveTrocarSenha: true,
        ultimoAcessoEm: null,
      });
      await registrar(tx, autor, {
        acao: "criou",
        entidade: ENTIDADE,
        registroId: novo.id,
        registroNome: nome,
        mudancas: comparar({}, legivel(novo)),
      });
      return { ok: true, mensagem: `${nome} já pode entrar com a senha provisória.` };
    }

    const atual = usuarios.find((u) => u.id === id);
    if (!atual) return falha({}, "Este usuário não existe mais. Atualize a página.");
    if (id === autor.id && !entrada.ativo) return falha({}, "Você não pode inativar o próprio usuário.");
    const continuaAdministrador = entrada.ativo && perfis.includes("administrador");
    if (atual.perfis.includes("administrador") && !continuaAdministrador && !(await haOutroAdministrador(tx, id))) {
      return falha({}, "O sistema precisa de pelo menos um administrador ativo.");
    }

    const depois = { nome, login, perfis };
    const mudancas = comparar(legivel(atual), legivel(depois));
    await tx.atualizar("usuarios", id, { ...depois, ativo: entrada.ativo });
    const evento = { entidade: ENTIDADE, registroId: id, registroNome: nome };
    if (mudancas.length) await registrar(tx, autor, { ...evento, acao: "alterou", mudancas });
    if (atual.ativo !== entrada.ativo) {
      await registrar(tx, autor, { ...evento, acao: entrada.ativo ? "reativou" : "inativou" });
      if (!entrada.ativo) await encerrarSessoesDe(tx, id);
    }
    // A sessão longa da TV não pode virar a sessão de quem opera ou administra.
    if (ehSoPainel(atual.perfis) && !ehSoPainel(perfis)) await encerrarSessoesDe(tx, id);
    return { ok: true, mensagem: `Usuário salvo: ${nome}.` };
  });
}

/** Feita por um administrador: derruba as sessões e obriga a pessoa a escolher outra senha. */
export async function redefinirSenha(
  armazenamento: Armazenamento,
  autor: Autor,
  id: string,
  senha: string,
): Promise<Resultado> {
  if (id === autor.id) return falha({}, "Para trocar a sua senha, use a opção Trocar senha no menu.");
  const critica = criticarSenha(senha);
  if (critica) return falha({ senha: critica });
  const senhaHash = await gerarHash(senha);

  return armazenamento.transacao(async (tx) => {
    const usuario = await tx.buscar("usuarios", id);
    if (!usuario) return falha({}, "Este usuário não existe mais. Atualize a página.");
    await tx.atualizar("usuarios", id, { senhaHash, deveTrocarSenha: true });
    await encerrarSessoesDe(tx, id);
    await registrar(tx, autor, {
      acao: "redefiniu a senha de",
      entidade: ENTIDADE,
      registroId: id,
      registroNome: usuario.nome,
    });
    return { ok: true, mensagem: `${usuario.nome} já pode entrar com a nova senha provisória.` };
  });
}

/** A própria pessoa troca a senha. As outras sessões caem e uma nova é aberta. */
export async function trocarSenha(
  armazenamento: Armazenamento,
  usuario: Usuario,
  entrada: { atual: string; nova: string; confirmacao: string },
): Promise<ComSessao> {
  const erros: Record<string, string> = {};
  if (!(await conferirSenha(entrada.atual, usuario.senhaHash))) erros.atual = "A senha atual não confere.";
  const critica = criticarSenha(entrada.nova);
  if (critica) erros.nova = critica;
  else if (entrada.nova === entrada.atual) erros.nova = "Escolha uma senha diferente da atual.";
  else if (entrada.nova !== entrada.confirmacao) erros.confirmacao = "As senhas não são iguais.";
  if (Object.keys(erros).length) return falha(erros);

  const senhaHash = await gerarHash(entrada.nova);
  const token = await armazenamento.transacao(async (tx) => {
    await tx.atualizar("usuarios", usuario.id, { senhaHash, deveTrocarSenha: false });
    await encerrarSessoesDe(tx, usuario.id);
    return abrirSessao(tx, usuario.id);
  });
  return { ok: true, token };
}
