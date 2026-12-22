import type { Produto } from "./produto";

// Uma linha do carrinho: o produto (como a API o devolveu) e a quantidade escolhida
export interface ItemCarrinho {
  produto: Produto;
  quantidade: number;
}

// Preço x quantidade. As contas são em cêntimos, porque em JavaScript 0.1 + 0.2 dá 0.30000000000000004.
export function totalDoItem(item: ItemCarrinho): number {
  return (Math.round(item.produto.preco * 100) * item.quantidade) / 100;
}

// Soma de todas as linhas, também em cêntimos
export function totalDoCarrinho(itens: ItemCarrinho[]): number {
  const centimos = itens.reduce((soma, item) => soma + Math.round(totalDoItem(item) * 100), 0);
  return centimos / 100;
}

// Número de artigos: 1 espada + 2 postais = 3
export function contarArtigos(itens: ItemCarrinho[]): number {
  return itens.reduce((soma, item) => soma + item.quantidade, 0);
}

// "1 artigo", "3 artigos"
export function textoArtigos(numero: number): string {
  return numero === 1 ? "1 artigo" : `${numero} artigos`;
}