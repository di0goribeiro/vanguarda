import type { Paginas } from "./listagem";

// Um desafio tem 2 a 4 opções (iguais às regras da API)
export const MIN_OPCOES = 2;
export const MAX_OPCOES = 4;
export const PONTUACAO_MINIMA = 1;
export const PONTUACAO_MAXIMA = 100;

// Dados que o formulário envia (POST e PUT /api/desafios)
export interface DadosDesafio {
  ponto: string; // id do ponto de interesse
  pergunta: string;
  opcoes: string[];
  indiceCorreto: number; // posição da opção correta (0 = primeira)
  pontuacao: number;
}

// Desafio como a API o devolve (o ponto vem com o título)
export interface Desafio {
  _id: string;
  ponto: { _id: string; titulo: string; sala: string; publicado: boolean } | null; // sala: id
  pergunta: string;
  opcoes: string[];
  indiceCorreto?: number; // só vem para a equipa (com sessão); o visitante nunca o recebe
  pontuacao: number;
  publicado: boolean;
}

// Resposta de GET /api/desafios
export interface ListaDesafios extends Paginas {
  desafios: Desafio[];
}

// "1 ponto", "10 pontos"
export function textoPontuacao(pontos: number): string {
  return pontos === 1 ? "1 ponto" : `${pontos} pontos`;
}