import { useEffect, useState, type ReactNode } from "react";
import { CartContext } from "./CartContext";
import type { Produto } from "../types/produto";
import type { ItemCarrinho } from "../types/carrinho";

// Nome da chave no localStorage do browser
export const CHAVE_CARRINHO = "vanguarda-carrinho";

// O carrinho dura 12 horas, como a visita (cookie "visita" da API)
const DURACAO = 12 * 60 * 60 * 1000;

// Lê o carrinho guardado. Se não houver, estiver estragado ou já tiver passado o prazo, começa vazio.
function lerCarrinho(): ItemCarrinho[] {
  try {
    const guardado = JSON.parse(localStorage.getItem(CHAVE_CARRINHO) ?? "null");
    if (!guardado || !Array.isArray(guardado.itens)) return [];
    if (Date.now() - guardado.data > DURACAO) return [];
    return guardado.itens;
  } catch {
    // localStorage bloqueado (ex.: modo privado) ou texto que não é JSON
    return [];
  }
}

// Quantidade permitida: no mínimo 1, no máximo o stock
function limitar(quantidade: number, stock: number): number {
  return Math.max(1, Math.min(quantidade, stock));
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [itens, setItens] = useState<ItemCarrinho[]>(lerCarrinho);

  // O guia pode estar aberto em dois separadores (cada QR Code abre um).
  // O browser avisa quando o outro separador muda o carrinho.
  useEffect(() => {
    function aoMudarNoutroSeparador(evento: StorageEvent) {
      if (evento.key === CHAVE_CARRINHO) setItens(lerCarrinho());
    }
    window.addEventListener("storage", aoMudarNoutroSeparador);
    return () => window.removeEventListener("storage", aoMudarNoutroSeparador);
  }, []);

  // Muda o carrinho no ecrã e guarda-o no browser
  function guardar(novos: ItemCarrinho[]) {
    setItens(novos);
    try {
      localStorage.setItem(CHAVE_CARRINHO, JSON.stringify({ data: Date.now(), itens: novos }));
    } catch {
      // Não deu para guardar: o carrinho funciona na mesma até fechar a página
    }
  }

  function adicionar(produto: Produto) {
    if (produto.stock === 0) return;
    const existe = itens.find((item) => item.produto._id === produto._id);

    if (!existe) {
      guardar([...itens, { produto, quantidade: 1 }]);
      return;
    }
    // Já lá está: soma 1 e fica com o preço e o stock mais recentes
    const quantidade = limitar(existe.quantidade + 1, produto.stock);
    guardar(itens.map((item) => (item.produto._id === produto._id ? { produto, quantidade } : item)));
  }

  function mudarQuantidade(idProduto: string, quantidade: number) {
    guardar(
      itens.map((item) =>
        item.produto._id === idProduto
          ? { ...item, quantidade: limitar(quantidade, item.produto.stock) }
          : item,
      ),
    );
  }

  function remover(idProduto: string) {
    guardar(itens.filter((item) => item.produto._id !== idProduto));
  }

  function esvaziar() {
    guardar([]);
  }

  return (
    <CartContext value={{ itens, adicionar, mudarQuantidade, remover, esvaziar }}>{children}</CartContext>
  );
}