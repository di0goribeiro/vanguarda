import type { Paginas } from "./listagem";

// Categorias aceites pela API (models/Ponto.ts), pela mesma ordem
export const CATEGORIAS = ["armas-brancas", "armas-de-arremesso", "armaduras", "armas-de-fogo", "outras"] as const;

export type Categoria = (typeof CATEGORIAS)[number];

// Nome de cada categoria para mostrar no ecrã
export const NOMES_CATEGORIAS: Record<Categoria, string> = {
  "armas-brancas": "Armas brancas",
  "armas-de-arremesso": "Armas de arremesso",
  armaduras: "Armaduras",
  "armas-de-fogo": "Armas de fogo",
  outras: "Outras",
};

// Ponto como a API o devolve na listagem (a sala vem com nome e piso)
export interface Ponto {
  _id: string;
  titulo: string;
  descricao: string;
  categoria: Categoria;
  sala: { _id: string; nome: string; piso: number } | null;
  imagem?: {
    url?: string;
    creditos?: string;
  };
  publicado: boolean;
}

// Resposta de GET /api/pontos
export interface ListaPontos extends Paginas {
  pontos: Ponto[];
}