import type { Paginas } from "./listagem";
import type { Satisfacao } from "./visita";

// Resposta da API: GET /api/satisfacao (só Gestor e Administrador)
export interface ListaSatisfacao extends Paginas {
  respostas: Satisfacao[];
  mediaGlobal: number | null; // null = sem respostas
  mediaClareza: number | null;
}