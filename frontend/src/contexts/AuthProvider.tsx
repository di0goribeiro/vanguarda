import { useEffect, useState, type ReactNode } from "react";
import { AuthContext } from "./AuthContext";
import type { User } from "../types/user";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [aCarregar, setACarregar] = useState(true);

  useEffect(() => {
    // Pergunta à API se já há sessão. O cookie httpOnly vai sozinho no pedido.
    async function verSessao() {
      try {
        const resposta = await fetch("/api/me");
        if (resposta.ok) {
          const dados: { user: User } = await resposta.json();
          setUser(dados.user);
        }
        // 401 = sem sessão: o user fica null
      } catch {
        // API desligada: segue sem sessão
      } finally {
        setACarregar(false);
      }
    }

    verSessao();
  }, []);

  return <AuthContext value={{ user, aCarregar }}>{children}</AuthContext>;
}