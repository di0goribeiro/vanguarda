import type { Ponto } from "../types/ponto";
import { api } from "./cliente";

// Pedidos dos pontos de interesse.

export const URL_PONTOS = "/api/pontos";

export interface FiltrosPontos {
  pagina: number;
  pesquisa: string; // palavras do título ou da descrição
  sala: string; // id da sala ("" = todas)
  categoria: string; // ex.: "armaduras" ("" = todas)
  estado: "" | "true" | "false"; // "" = todos, "true" = publicados, "false" = rascunhos
  ordem: string; // ex.: "titulo", "-titulo", "categoria", "-updatedAt"
}

// Monta o url da listagem (só junta os filtros escolhidos)
export function urlListaPontos(filtros: FiltrosPontos): string {
  const parametros = new URLSearchParams({ page: String(filtros.pagina), sort: filtros.ordem });
  if (filtros.pesquisa) parametros.set("q", filtros.pesquisa);
  if (filtros.sala) parametros.set("sala", filtros.sala);
  if (filtros.categoria) parametros.set("categoria", filtros.categoria);
  if (filtros.estado) parametros.set("publicado", filtros.estado);
  return `${URL_PONTOS}?${parametros}`;
}

// encodeURIComponent: o id vai no url, assim nunca muda o caminho do pedido
const urlPonto = (id: string) => `${URL_PONTOS}/${encodeURIComponent(id)}`;

// QR Code em PNG (Utilizador+). A API manda-o como anexo, por isso o browser descarrega-o.
export const urlQrCode = (id: string) => `${urlPonto(id)}/qrcode`;

// Só Gestor e Administrador (403 para o Utilizador)
export function mudarPublicacaoPonto(id: string, publicado: boolean) {
  return api.patch<{ ponto: Ponto }>(`${urlPonto(id)}/publicacao`, { publicado });
}

// Só Gestor e Administrador
export function removerPonto(id: string) {
  return api.delete<null>(urlPonto(id));
}