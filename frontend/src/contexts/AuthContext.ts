import { createContext } from "react";
import type { User } from "../types/user";

// O que o contexto de autenticação partilha com a app.
export interface AuthValor {
  user: User | null; // null = sem sessão (visitante)
  aCarregar: boolean; // true enquanto se pergunta à API se há sessão
}

export const AuthContext = createContext<AuthValor>({ user: null, aCarregar: true });