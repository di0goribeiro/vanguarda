import type { DadosProduto, Produto } from "../types/produto";
import { api } from "./cliente";

// Pedidos dos produtos da loja.

export const URL_PRODUTOS = "/api/produtos";

export interface FiltrosProdutos {
  pagina: number;
  pesquisa: string; // palavras do nome ou da descrição
  categoria: string; // "" = todas
  estado: string; // "" = todos, "true" = publicados, "false" = rascunhos
  ordem: string; // ex.: "stock", "preco", "-preco"
}

// Monta o url da listagem (só junta os filtros escolhidos)
export function urlListaProdutos(filtros: FiltrosProdutos): string {
  const parametros = new URLSearchParams({ page: String(filtros.pagina), sort: filtros.ordem });
  if (filtros.pesquisa) parametros.set("q", filtros.pesquisa);
  if (filtros.categoria) parametros.set("categoria", filtros.categoria);
  if (filtros.estado) parametros.set("publicado", filtros.estado);
  return `${URL_PRODUTOS}?${parametros}`;
}

// Loja do guia: só produtos publicados
export interface FiltrosLoja {
  pagina: number;
  pesquisa: string; // palavras do nome ou da descrição
  categoria: string; // "" = todas
  ordem: string; // "preco", "-preco" ou "nome"
}

// publicado=true: um Gestor com sessão também não vê rascunhos na loja.
// 12 por página: dá linhas cheias com 2, 3 ou 4 colunas.
export function urlProdutosLoja(filtros: FiltrosLoja): string {
  const parametros = new URLSearchParams({
    publicado: "true",
    page: String(filtros.pagina),
    limit: "12",
    sort: filtros.ordem,
  });
  if (filtros.pesquisa) parametros.set("q", filtros.pesquisa);
  if (filtros.categoria) parametros.set("categoria", filtros.categoria);
  return `${URL_PRODUTOS}?${parametros}`;
}

// encodeURIComponent: o id vai no url, assim nunca muda o caminho do pedido
export const urlProduto = (id: string) => `${URL_PRODUTOS}/${encodeURIComponent(id)}`;

// Tudo o que está em baixo é só para Gestor e Administrador (403 para os outros)

// Fica em rascunho
export function criarProduto(dados: DadosProduto) {
  return api.post<{ produto: Produto }>(URL_PRODUTOS, dados);
}

export function guardarProduto(id: string, dados: DadosProduto) {
  return api.put<{ produto: Produto }>(urlProduto(id), dados);
}

export function mudarPublicacaoProduto(id: string, publicado: boolean) {
  return api.patch<{ produto: Produto }>(`${urlProduto(id)}/publicacao`, { publicado });
}

export function removerProduto(id: string) {
  return api.delete<null>(urlProduto(id));
}