import type { DadosDesafio, Desafio } from "../types/desafio";
import { api } from "./cliente";

// Pedidos dos desafios.

export const URL_DESAFIOS = "/api/desafios";

// Guia: só os publicados (mesmo com sessão da equipa). 50 é o máximo da API por página.
export const URL_DESAFIOS_GUIA = `${URL_DESAFIOS}?publicado=true&limit=50`;

export const urlDesafiosDoPonto = (idPonto: string) => `${URL_DESAFIOS_GUIA}&ponto=${encodeURIComponent(idPonto)}`;

// Ecrã do desafio aberto a partir de uma peça. Com percurso, o "voltar" regressa a ele.
export function linkDesafiosDoPonto(idPonto: string, idPercurso: string | null): string {
  const parametros = new URLSearchParams({ ponto: idPonto });
  if (idPercurso) parametros.set("percurso", idPercurso);
  return `/guia/desafios?${parametros}`;
}

export interface FiltrosDesafios {
  pagina: number;
  pesquisa: string; // parte da pergunta
  ponto: string; // id do ponto ("" = todos)
  estado: "" | "true" | "false"; // "" = todos, "true" = publicados, "false" = rascunhos
  ordem: string; // ex.: "pergunta", "-pontuacao", "-updatedAt"
}

// Monta o url da listagem (só junta os filtros escolhidos)
export function urlListaDesafios(filtros: FiltrosDesafios): string {
  const parametros = new URLSearchParams({ page: String(filtros.pagina), sort: filtros.ordem });
  if (filtros.pesquisa) parametros.set("q", filtros.pesquisa);
  if (filtros.ponto) parametros.set("ponto", filtros.ponto);
  if (filtros.estado) parametros.set("publicado", filtros.estado);
  return `${URL_DESAFIOS}?${parametros}`;
}

// encodeURIComponent: o id vai no url, assim nunca muda o caminho do pedido
const urlDesafio = (id: string) => `${URL_DESAFIOS}/${encodeURIComponent(id)}`;

// Utilizador+ (fica em rascunho)
export function criarDesafio(dados: DadosDesafio) {
  return api.post<{ desafio: Desafio }>(URL_DESAFIOS, dados);
}

// Utilizador+ (o Utilizador só edita rascunhos: 403 num desafio publicado)
export function guardarDesafio(id: string, dados: DadosDesafio) {
  return api.put<{ desafio: Desafio }>(urlDesafio(id), dados);
}

// Só Gestor e Administrador (403 para o Utilizador)
export function mudarPublicacaoDesafio(id: string, publicado: boolean) {
  return api.patch<{ desafio: Desafio }>(`${urlDesafio(id)}/publicacao`, { publicado });
}

// Só Gestor e Administrador
export function removerDesafio(id: string) {
  return api.delete<null>(urlDesafio(id));
}