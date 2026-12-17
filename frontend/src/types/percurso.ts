import type { Paginas } from "./listagem";
import type { Categoria } from "./ponto";

// Ponto como vem dentro de um percurso (a API junta o título e a sala)
export interface PontoDoPercurso {
  _id: string;
  titulo: string;
  categoria: Categoria;
  imagem?: { url?: string; creditos?: string };
  publicado: boolean;
  sala: { _id: string; nome: string; piso: number; publicado: boolean } | null;
}

// Percurso como a API o devolve: os pontos vêm pela ordem do percurso
export interface Percurso {
  _id: string;
  nome: string;
  descricao: string;
  duracaoMin: number;
  pontos: PontoDoPercurso[];
  publicado: boolean;
}

// Dados que o formulário envia (POST e PUT /api/percursos). Os pontos vão só com o id, por ordem.
export interface DadosPercurso {
  nome: string;
  descricao: string;
  duracaoMin: number;
  pontos: string[];
}

// Resposta de GET /api/percursos
export interface ListaPercursos extends Paginas {
  percursos: Percurso[];
}

// Limites da API (validators/percursoSchemas.ts)
export const DURACAO_MINIMA = 5;
export const DURACAO_MAXIMA = 480;
export const MAX_PONTOS = 20;
