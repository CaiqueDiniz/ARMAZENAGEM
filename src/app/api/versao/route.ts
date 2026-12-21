import { usuarioAtual } from "@/lib/acesso/atual";
import { situacaoDasTelas } from "@/lib/alertas";

/** Consultada pelas telas abertas a cada poucos segundos (ver ao-vivo.tsx). */
export async function GET() {
  if (!(await usuarioAtual())) return new Response(null, { status: 401 });
  return Response.json({ versao: (await situacaoDasTelas()).versao }, { headers: { "Cache-Control": "no-store" } });
}
