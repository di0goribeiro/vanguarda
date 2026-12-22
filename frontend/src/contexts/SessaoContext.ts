import { createContext } from "react";
import type { DadosVisita, Distincao } from "../types/visita";

// Sessão do visitante: partilhada por todas as páginas do guia.
export interface SessaoValor {
  dados: DadosVisita | null; 
  aCarregar: boolean; // true enquanto se pergunta à API se há visita
  erro: string; 
  recarregar: () => Promise<void>;
  iniciar: () => Promise<void>;
  // Os dois devolvem as distinções acabadas de ganhar. Lançam ErroApi se a API recusar.
  marcarVisto: (idPonto: string) => Promise<Distincao[]>;
  responder: (idDesafio: string, opcao: number) => Promise<Distincao[]>;
}

// Valor por defeito: só é usado se faltar o SessaoProvider
export const SessaoContext = createContext<SessaoValor>({
  dados: null,
  aCarregar: true,
  erro: "",
  recarregar: async () => {},
  iniciar: async () => {},
  marcarVisto: async () => [],
  responder: async () => [],
});