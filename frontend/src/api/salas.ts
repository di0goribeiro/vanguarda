import type { DadosSala, Sala } from "../types/sala";
import { api } from "./cliente";

// Pedidos das salas.

export const URL_SALAS = "/api/salas";

export interface FiltrosSalas {
  pagina: number;
  pesquisa: string; // parte do nome
  estado: "" | "true" | "false"; // "" = todas, "true" = publicadas, "false" = rascunhos
  ordem: string; // ex.: "piso", "nome", "-nome"
}

// Monta o url da listagem
export function urlListaSalas(filtros: FiltrosSalas): string {
  const parametros = new URLSearchParams({ page: String(filtros.pagina), sort: filtros.ordem });
  if (filtros.pesquisa) parametros.set("q", filtros.pesquisa);
  if (filtros.estado) parametros.set("publicado", filtros.estado);
  return `${URL_SALAS}?${parametros}`;
}
// Guia: todas as salas publicadas (no máximo 50), por piso e nome (a ordem por defeito da API).
// O "publicado=true" serve para quem tem sessão aberta: no guia vê o mesmo que o visitante.
export const URL_SALAS_GUIA = `${URL_SALAS}?publicado=true&limit=50`;

// encodeURIComponent: o id vai no url, assim nunca muda o caminho do pedido
const urlSala = (id: string) => `${URL_SALAS}/${encodeURIComponent(id)}`;

// Utilizador+ (fica em rascunho)
export function criarSala(dados: DadosSala) {
  return api.post<{ sala: Sala }>(URL_SALAS, dados);
}

// Utilizador+ (o Utilizador só edita rascunhos: 403 numa sala publicada)
export function guardarSala(id: string, dados: DadosSala) {
  return api.put<{ sala: Sala }>(urlSala(id), dados);
}

// Só Gestor e Administrador (403 para o Utilizador)
export function mudarPublicacaoSala(id: string, publicado: boolean) {
  return api.patch<{ sala: Sala }>(`${urlSala(id)}/publicacao`, { publicado });
}

// Só Gestor e Administrador. 409 se a sala tiver pontos.
export function removerSala(id: string) {
  return api.delete<null>(urlSala(id));
}