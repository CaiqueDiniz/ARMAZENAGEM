import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Deposito } from "./copias";

/** No Windows, antivírus e backup podem segurar o arquivo por um instante. */
export async function substituir(origem: string, destino: string) {
  for (let tentativa = 1; ; tentativa++) {
    try {
      return await rename(origem, destino);
    } catch (erro) {
      const codigo = (erro as NodeJS.ErrnoException).code ?? "";
      if (tentativa === 6 || !["EPERM", "EBUSY", "EACCES"].includes(codigo)) throw erro;
      await new Promise((r) => setTimeout(r, 40 * tentativa));
    }
  }
}

const nuloSeNaoExiste = (erro: NodeJS.ErrnoException) => {
  if (erro.code === "ENOENT") return null;
  throw erro;
};

/** Cópias em arquivos, uma por arquivo. */
export function depositoEmPasta(pasta: string): Deposito {
  return {
    pasta,
    maximoAutomaticas: 60,
    async listar() {
      const nomes = (await readdir(pasta).catch(nuloSeNaoExiste)) ?? [];
      const arquivos = await Promise.all(
        nomes.map(async (nome) => ({ nome, tamanho: await stat(join(pasta, nome)).then((s) => s.size, () => -1) })),
      );
      return arquivos.filter((a) => a.tamanho >= 0);
    },
    async gravar(nome, texto) {
      await mkdir(pasta, { recursive: true });
      const destino = join(pasta, nome);
      await writeFile(`${destino}.tmp`, texto, "utf8");
      await substituir(`${destino}.tmp`, destino);
    },
    ler: (nome) => readFile(join(pasta, nome), "utf8").catch(nuloSeNaoExiste),
    apagar: (nome) => rm(join(pasta, nome), { force: true }),
  };
}
