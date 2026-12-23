import { startTransition, useCallback, useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "react-router";
import { AuthContext } from "./AuthContext";
import type { User } from "../types/user";
import { pedirLogin, pedirLoginQr, pedirLogout, verSessao } from "../api/auth";
import { MENSAGEM_SESSAO_EXPIRADA, quandoSessaoExpirar } from "../api/cliente";

// Fica dentro do BrowserRouter (App.tsx) para poder mudar de página
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [aCarregar, setACarregar] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    // Pergunta à API se já há sessão 
    verSessao()
      .then((dados) => setUser(dados.user))
      .catch(() => setUser(null)) // 401 ou API desligada: sem sessão
      .finally(() => setACarregar(false));
  }, []);

  // Limpa a sessão no browser e mostra o login com uma mensagem.
  // O startTransition junta as duas mudanças num só passo (o router também usa transições);
  // assim a RotaProtegida não chega a redirecionar por conta própria.
  const terminarSessao = useCallback(
    (mensagem: string) => {
      startTransition(() => {
        navigate("/backoffice/login", { replace: true, state: { mensagem } });
        setUser(null);
      });
    },
    [navigate]
  );

  // Com sessão aberta: se qualquer pedido à API der 401, a sessão expirou
  useEffect(() => {
    if (!user) return;
    quandoSessaoExpirar(() => terminarSessao(MENSAGEM_SESSAO_EXPIRADA));
    return () => quandoSessaoExpirar(null);
  }, [user, terminarSessao]);

  async function entrar(username: string, password: string) {
    // Se a API recusar, o erro segue para a página de login mostrar
    const dados = await pedirLogin(username, password);
    setUser(dados.user);
  }

  async function entrarComQr(token: string) {
    const dados = await pedirLoginQr(token);
    setUser(dados.user);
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
    <AuthContext value={{ user, aCarregar, entrar, entrarComQr, sair, terminarSessao, atualizarUser: setUser }}>
      {children}
    </AuthContext>
  );
}