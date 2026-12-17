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

// Imagem da galeria: a fonte e a licença são obrigatórias
export interface ImagemGaleria {
  url: string;
  creditos: string;
}

// Anexo PDF
export interface Documento {
  nome: string; // ex.: "Ficha da espada"
  url: string; // "/uploads/....pdf" ou link http(s)
}

// Ponto como a API o devolve (a sala vem com nome e piso)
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
  galeria?: ImagemGaleria[];
  videoUrl?: string;
  documentos?: Documento[];
  publicado: boolean;
}

// Dados que o formulário envia (POST e PUT /api/pontos). A sala vai só com o id.
export interface DadosPonto {
  titulo: string;
  descricao: string;
  categoria: Categoria;
  sala: string;
  imagem: { url: string; creditos: string };
  galeria: ImagemGaleria[];
  videoUrl: string; // "" = sem vídeo
  documentos: Documento[];
}

// Resposta de GET /api/pontos
export interface ListaPontos extends Paginas {
  pontos: Ponto[];
}