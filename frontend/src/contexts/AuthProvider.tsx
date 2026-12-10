import { startTransition, useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "react-router";
import { AuthContext } from "./AuthContext";
import type { User } from "../types/user";
import { pedirLogin, pedirLogout, verSessao } from "../api/auth";

// Fica dentro do BrowserRouter (App.tsx) para poder mudar de página
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [aCarregar, setACarregar] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    // Pergunta à API se já há sessão (ex.: depois de um F5)
    verSessao()
      .then((dados) => setUser(dados.user))
      .catch(() => setUser(null)) // 401 ou API desligada: sem sessão
      .finally(() => setACarregar(false));
  }, []);

  async function entrar(username: string, password: string) {
    // Se a API recusar, o erro segue para a página de login mostrar
    const dados = await pedirLogin(username, password);
    setUser(dados.user);
  }

  // Limpa a sessão no browser e mostra o login com uma mensagem.
  // O startTransition junta as duas mudanças num só passo (o router também usa transições);
  // assim a RotaProtegida não chega a redirecionar por conta própria.
  function terminarSessao(mensagem: string) {
    startTransition(() => {
      navigate("/backoffice/login", { replace: true, state: { mensagem } });
      setUser(null);
    });
  }

  async function sair() {
    try {
      await pedirLogout();
    } catch {
      // A sessão já tinha expirado: no browser termina na mesma
    }
    terminarSessao("Sessão terminada.");
  }

  return (
    <AuthContext value={{ user, aCarregar, entrar, sair, terminarSessao, atualizarUser: setUser }}>
      {children}
    </AuthContext>
  );
}