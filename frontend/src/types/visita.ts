import type { Sala } from "./sala";

// Tipos da visita do visitante: o que viu, respondeu e ganhou.

// Ponto marcado como visto (GET /api/visitas)
export interface Visita {
  _id: string;
  ponto: { _id: string; titulo: string; publicado: boolean; sala: { _id: string; nome: string } | null };
  data: string;
}

// Resposta a um desafio (GET /api/respostas).
// Já foi respondido, por isso a API manda também a opção correta.
export interface Resposta {
  _id: string;
  desafio: {
    _id: string;
    pergunta: string;
    opcoes: string[];
    indiceCorreto: number;
    ponto: { _id: string; titulo: string } | null;
  };
  opcao: number; // posição da opção escolhida
  correta: boolean;
  pontos: number;
}

// Progresso num percurso, calculado pela API (GET /api/visitas/progresso)
export interface Progresso {
  percurso: string; // id
  nome: string;
  total: number;
  vistos: number;
  percentagem: number;
  totalDesafios: number;
  desafiosRespondidos: number;
  concluido: boolean;
}

// Distinção por concluir um percurso (GET /api/distincoes)
export interface Distincao {
  _id: string;
  percurso: { _id: string; nome: string } | null;
}

// O que o visitante preenche no formulário de satisfação
export interface DadosSatisfacao {
  global: number; // 1 a 5
  clareza: number; // 1 a 5
  comentario: string; // "" = sem comentário
}

// Avaliação já enviada (GET /api/satisfacao/minha)
export interface Satisfacao extends DadosSatisfacao {
  _id: string;
  data: string;
}

// Tudo o que o guia precisa de saber da visita
export interface DadosVisita {
  sessao: string; // id da visita
  visitas: Visita[];
  respostas: Resposta[];
  pontuacao: number;
  progresso: Progresso[];
  distincoes: Distincao[];
  satisfacao: Satisfacao | null; // null = ainda não avaliou a visita
}

// Este ponto já foi marcado como visto? (sem visita iniciada: não)
export function foiVisto(dados: DadosVisita | null, idPonto: string): boolean {
  return dados?.visitas.some((v) => v.ponto._id === idPonto) ?? false;
}

// Resposta dada a um desafio (undefined = ainda não respondeu)
export function respostaAo(dados: DadosVisita | null, idDesafio: string): Resposta | undefined {
  return dados?.respostas.find((r) => r.desafio._id === idDesafio);
}

// Nº de peças vistas numa sala. Só as que ainda estão publicadas, para não passar do total.
export function vistasNaSala(dados: DadosVisita, sala: Sala): number {
  return dados.visitas.filter((v) => v.ponto.publicado && v.ponto.sala?._id === sala._id).length;
}

// "1 desafio", "2 desafios"
export function textoDesafios(total: number): string {
  return total === 1 ? "1 desafio" : `${total} desafios`;
}