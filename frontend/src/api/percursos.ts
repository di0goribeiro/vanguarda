import type { DadosPercurso, Percurso } from "../types/percurso";
import { api } from "./cliente";

// Pedidos dos percursos.

export const URL_PERCURSOS = "/api/percursos";

// Percursos do guia: só os publicados, por nome (mesmo com sessão da equipa)
export const URL_PERCURSOS_GUIA = `${URL_PERCURSOS}?publicado=true&limit=50&sort=nome`;

export interface FiltrosPercursos {
  pagina: number;
  pesquisa: string; // parte do nome
  estado: "" | "true" | "false"; // "" = todos, "true" = publicados, "false" = rascunhos
}

// Monta o url da listagem (ordenada por nome)
export function urlListaPercursos(filtros: FiltrosPercursos): string {
  const parametros = new URLSearchParams({ page: String(filtros.pagina), sort: "nome" });
  if (filtros.pesquisa) parametros.set("q", filtros.pesquisa);
  if (filtros.estado) parametros.set("publicado", filtros.estado);
  return `${URL_PERCURSOS}?${parametros}`;
}

// encodeURIComponent: o id vai no url, assim nunca muda o caminho do pedido
export const urlPercurso = (id: string) => `${URL_PERCURSOS}/${encodeURIComponent(id)}`;

// Utilizador+ (fica em rascunho)
export function criarPercurso(dados: DadosPercurso) {
  return api.post<{ percurso: Percurso }>(URL_PERCURSOS, dados);
}

// Utilizador+ (o Utilizador só edita rascunhos: 403 num percurso publicado)
export function guardarPercurso(id: string, dados: DadosPercurso) {
  return api.put<{ percurso: Percurso }>(urlPercurso(id), dados);
}

// Só Gestor e Administrador (403 para o Utilizador)
export function mudarPublicacaoPercurso(id: string, publicado: boolean) {
  return api.patch<{ percurso: Percurso }>(`${urlPercurso(id)}/publicacao`, { publicado });
}

// Só Gestor e Administrador
export function removerPercurso(id: string) {
  return api.delete<null>(urlPercurso(id));
}
