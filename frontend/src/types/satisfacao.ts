import type { Paginas } from "./listagem";
import type { Satisfacao } from "./visita";

// Resposta da API: GET /api/satisfacao (só Gestor e Administrador)
export interface ListaSatisfacao extends Paginas {
  respostas: Satisfacao[];
  mediaGlobal: number | null; // null = sem respostas
  mediaClareza: number | null;
}

// 4.375 passa a "4,4". Sem respostas (ou a carregar) mostra um traço.
export function textoMedia(media: number | null | undefined): string {
  if (media === null || media === undefined) return "—";
  return media.toLocaleString("pt-PT", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}
