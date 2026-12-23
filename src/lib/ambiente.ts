/** Na Vercel não há disco permanente, e cada acesso pode cair em um processo diferente. */
export const NA_VERCEL = Boolean(process.env.VERCEL);

/** De quanto em quanto tempo cada tela aberta pergunta se algo mudou. Na Vercel, cada pergunta conta no limite de uso. */
export const CONSULTA_MS = NA_VERCEL ? 10000 : 4000;
