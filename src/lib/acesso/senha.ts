import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

const PARAMETROS: ScryptOptions = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const TAMANHO = 32;

export const SENHA_MINIMA = 8;
const SENHA_MAXIMA = 128;

function derivar(senha: string, sal: Buffer): Promise<Buffer> {
  return new Promise((ok, erro) =>
    scrypt(senha.normalize("NFKC"), sal, TAMANHO, PARAMETROS, (e, chave) => (e ? erro(e) : ok(chave))),
  );
}

export async function gerarHash(senha: string): Promise<string> {
  const sal = randomBytes(16);
  return `${sal.toString("base64")}.${(await derivar(senha, sal)).toString("base64")}`;
}

/** Sem hash (usuário inexistente) faz o mesmo trabalho, para não revelar quais logins existem. */
export async function conferirSenha(senha: string, hash: string | null): Promise<boolean> {
  if (senha.length > SENHA_MAXIMA) return false;
  const [sal = "", chave = ""] = (hash ?? "").split(".");
  const calculada = await derivar(senha, Buffer.from(sal, "base64"));
  const guardada = Buffer.from(chave, "base64");
  return guardada.length === TAMANHO && timingSafeEqual(calculada, guardada);
}

export function criticarSenha(senha: string): string | null {
  if (senha.length < SENHA_MINIMA) return `Use pelo menos ${SENHA_MINIMA} caracteres.`;
  if (senha.length > SENHA_MAXIMA) return `Use no máximo ${SENHA_MAXIMA} caracteres.`;
  return null;
}
