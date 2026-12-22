import { createContext } from "react";
import type { Produto } from "../types/produto";
import type { ItemCarrinho } from "../types/carrinho";

// Carrinho da loja: partilhado por todas as páginas do guia.
export interface CarrinhoValor {
  itens: ItemCarrinho[];
  adicionar: (produto: Produto) => void; // junta 1 unidade
  mudarQuantidade: (idProduto: string, quantidade: number) => void; // entre 1 e o stock
  remover: (idProduto: string) => void;
  esvaziar: () => void; // depois de pagar
}

// Valor por defeito: só é usado se faltar o CartProvider
export const CartContext = createContext<CarrinhoValor>({
  itens: [],
  adicionar: () => {},
  mudarQuantidade: () => {},
  remover: () => {},
  esvaziar: () => {},
});