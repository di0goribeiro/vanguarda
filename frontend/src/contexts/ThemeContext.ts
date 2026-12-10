import { createContext } from "react";

export type Tema = "claro" | "escuro";

// O que o contexto do tema partilha com a app
export interface TemaValor {
  tema: Tema;
  mudarTema: () => void; // troca claro <-> escuro (botão do topo)
  escolherTema: (tema: Tema) => void; // escolhe um tema (página do perfil)
}

// Valor por defeito: só é usado se faltar o ThemeProvider
export const ThemeContext = createContext<TemaValor>({
  tema: "claro",
  mudarTema: () => {},
  escolherTema: () => {},
});