import { useContext } from "react";
import { CartContext } from "../contexts/CartContext";

// Atalho para ler e mudar o carrinho em qualquer página do guia
export function useCarrinho() {
  return useContext(CartContext);
}