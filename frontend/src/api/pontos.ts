import type { DadosPonto, Layout, Ponto, RespostaLayout } from "../types/ponto";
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

// Guia: peças publicadas de uma sala ou, com pesquisa, de todas as salas
export interface FiltrosGuia {
  sala: string; // id da sala ("" = todas)
  pesquisa: string; // palavras do título ou da descrição ("" = sem pesquisa)
  pagina: number;
}

// 12 por página: dá linhas cheias com 2, 3 ou 4 colunas
export function urlPontosGuia(filtros: FiltrosGuia): string {
  const parametros = new URLSearchParams({
    publicado: "true",
    page: String(filtros.pagina),
    limit: "12",
    sort: "titulo",
  });
  if (filtros.sala) parametros.set("sala", filtros.sala);
  if (filtros.pesquisa) parametros.set("q", filtros.pesquisa);
  return `${URL_PONTOS}?${parametros}`;
}

// encodeURIComponent: o id vai no url, assim nunca muda o caminho do pedido
export const urlPonto = (id: string) => `${URL_PONTOS}/${encodeURIComponent(id)}`;

// Utilizador+ (fica sempre em rascunho)
export function criarPonto(dados: DadosPonto) {
  return api.post<{ ponto: Ponto }>(URL_PONTOS, dados);
}

// Utilizador+ (o Utilizador só edita rascunhos: 403 num ponto publicado)
export function guardarPonto(id: string, dados: DadosPonto) {
  return api.put<{ ponto: Ponto }>(urlPonto(id), dados);
}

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

// Layout da página do ponto (Utilizador+): o rascunho e o publicado
export const urlLayout = (id: string) => `${urlPonto(id)}/layout`;

// Utilizador+. Só muda o rascunho: o guia não muda.
export function guardarLayout(id: string, layout: Layout) {
  return api.put<RespostaLayout>(urlLayout(id), layout);
}

// Só Gestor e Administrador. O rascunho guardado passa a ser o que o visitante vê.
export function publicarLayout(id: string) {
  return api.post<RespostaLayout>(`${urlLayout(id)}/publicar`);
}

