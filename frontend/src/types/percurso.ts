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

// Guia do visitante 

// Pontos que o visitante pode ver, pela ordem do percurso: publicados e de salas publicadas.
// O visitante já os recebe assim da API; com sessão (equipa) vêm também os rascunhos, e o guia esconde-os.
export function pontosDoGuia(percurso: Percurso): PontoDoPercurso[] {
  return percurso.pontos.filter((ponto) => ponto.publicado && ponto.sala?.publicado);
}

// "1 ponto", "3 pontos"
export function textoPontos(total: number): string {
  return total === 1 ? "1 ponto" : `${total} pontos`;
}

// Duração para mostrar: 45 → "45 min", 60 → "1 h", 90 → "1 h 30 min"
export function textoDuracao(minutos: number): string {
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  if (horas === 0) return `${resto} min`;
  return resto === 0 ? `${horas} h` : `${horas} h ${resto} min`;
}

// Página de um ponto aberta a partir de um percurso: /guia/pontos/<ponto>?percurso=<percurso>
// encodeURIComponent: os ids vão no endereço, assim nunca mudam o caminho
export function linkPontoNoPercurso(idPonto: string, idPercurso: string): string {
  return `/guia/pontos/${encodeURIComponent(idPonto)}?percurso=${encodeURIComponent(idPercurso)}`;
}