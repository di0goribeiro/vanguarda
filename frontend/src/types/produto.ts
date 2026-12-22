import type { Paginas } from "./listagem";

// Categorias aceites pela API (models/Produto.ts), pela mesma ordem
export const CATEGORIAS_PRODUTO = ["replicas", "livros", "postais", "outros"] as const;

export type CategoriaProduto = (typeof CATEGORIAS_PRODUTO)[number];

// Nome de cada categoria para mostrar no ecrã
export const NOMES_CATEGORIAS_PRODUTO: Record<CategoriaProduto, string> = {
  replicas: "Réplicas",
  livros: "Livros",
  postais: "Postais",
  outros: "Outros",
};

// Dados que o formulário envia (POST e PUT /api/produtos)
export interface DadosProduto {
  nome: string;
  descricao: string;
  categoria: CategoriaProduto;
  imagem?: {
    url?: string; // "/uploads/....jpg" ou link http(s)
    creditos?: string; // fonte e licença (obrigatório com imagem)
  };
  preco: number; // em euros, ex.: 24.9
  stock: number;
}

// Produto como a API o devolve
export interface Produto extends DadosProduto {
  _id: string;
  publicado: boolean;
}

// Resposta de GET /api/produtos
export interface ListaProdutos extends Paginas {
  produtos: Produto[];
}

// Com este stock ou menos, o número aparece destacado
export const STOCK_BAIXO = 5;

// 24.9 → "24,90 €"
export function textoPreco(preco: number): string {
  return `${preco.toFixed(2).replace(".", ",")} €`;
}

// Disponibilidade para o visitante: "Esgotado", "Última unidade", "Últimas 2 unidades" ou "Disponível"
export function textoStock(stock: number): string {
  if (stock === 0) return "Esgotado";
  if (stock === 1) return "Última unidade";
  if (stock <= STOCK_BAIXO) return `Últimas ${stock} unidades`;
  return "Disponível";
}