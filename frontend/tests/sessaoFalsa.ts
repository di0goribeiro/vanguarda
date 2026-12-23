import type { AuthValor } from "../src/contexts/AuthContext";
import type { User } from "../src/types/user";

// Sessão falsa para os testes que não falam com a API.
// As funções de login/logout não fazem nada.
export function sessaoFalsa(user: User | null, aCarregar = false): AuthValor {
  return {
    user,
    aCarregar,
    entrar: async () => {},
    entrarComQr: async () => {},
    sair: async () => {},
    terminarSessao: () => {},
    atualizarUser: () => {},
  };
}