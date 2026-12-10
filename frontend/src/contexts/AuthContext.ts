import { createContext } from "react";
import type { User } from "../types/user";

// O que o contexto de autenticação partilha com a app.
export interface AuthValor {
  user: User | null; // null = sem sessão (visitante)
  aCarregar: boolean; // true enquanto se pergunta à API se há sessão
  entrar: (username: string, password: string) => Promise<void>; // login (lança ErroApi se falhar)
  sair: () => Promise<void>; // logout: avisa a API e volta ao login
  terminarSessao: (mensagem: string) => void; // só no browser (a API já terminou a sessão)
  atualizarUser: (user: User) => void; // depois de editar o perfil
}

// Valor por defeito: só é usado se faltar o AuthProvider
export const AuthContext = createContext<AuthValor>({
  user: null,
  aCarregar: true,
  entrar: async () => {},
  sair: async () => {},
  terminarSessao: () => {},
  atualizarUser: () => {},
});