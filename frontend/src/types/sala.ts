import type { Paginas } from "./listagem";

// Dados que o formulário envia (POST e PUT /api/salas)
export interface DadosSala {
  nome: string;
  descricao: string;
  piso: number; 
  imagem?: {
    url?: string; // "/uploads/....jpg" ou link http(s)
    creditos?: string; // fonte e licença (obrigatório com imagem)
  };
}

// Sala como a API a devolve
export interface Sala extends DadosSala {
  _id: string;
  publicado: boolean;
  totalPontos?: number; // só vem na listagem (com sessão conta também os rascunhos)
  pontosPublicados?: number; // só vem na listagem (é o que o guia mostra)
}

// Resposta de GET /api/salas
export interface ListaSalas extends Paginas {
  salas: Sala[];
}

// Pisos aceites pela API (models/Sala.ts): -2 a 10
export const PISOS = Array.from({ length: 13 }, (_, i) => i - 2);

// Nome do piso para mostrar: 0 → "R/C", 1 → "1.º piso", -1 → "Cave -1"
export function nomePiso(piso: number): string {
  if (piso === 0) return "R/C";
  if (piso > 0) return `${piso}.º piso`;
  return `Cave ${piso}`;
}

// Número da sala no guia em numeração romana: 1 → "I", 4 → "IV", 12 → "XII" 
export function numeroRomano(numero: number): string {
  const tabela: [number, string][] = [
    [50, "L"],
    [40, "XL"],
    [10, "X"],
    [9, "IX"],
    [5, "V"],
    [4, "IV"],
    [1, "I"],
  ];
  let resto = numero;
  let texto = "";
  for (const [valor, letras] of tabela) {
    while (resto >= valor) {
      texto += letras;
      resto -= valor;
    }
  }
  return texto;
}

// "1 peça", "3 peças"
export function textoPecas(total: number): string {
  return total === 1 ? "1 peça" : `${total} peças`;
}