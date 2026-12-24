/**
 * Preferência do menu lateral, guardada só neste navegador. É um cookie, e não localStorage, para o servidor já
 * montar a página na largura certa, sem o menu mudar de tamanho depois de aparecer.
 */
export const COOKIE_MENU = "menu";
/** Marca do menu recolhido. As demais marcas são as categorias que a pessoa fechou. */
export const RECOLHIDO = "recolhido";

export const lerMenu = (valor: string | undefined): string[] => valor?.split(".").filter(Boolean) ?? [];

export function guardarMenu(marcas: string[]) {
  document.cookie = `${COOKIE_MENU}=${marcas.join(".")}; path=/; max-age=31536000; samesite=lax`;
}
