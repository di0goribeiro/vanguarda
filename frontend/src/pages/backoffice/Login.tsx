import { useState, type SubmitEvent } from "react";
import { Link, Navigate, useLocation } from "react-router";
import BotaoTema from "../../components/BotaoTema";
import Campo from "../../components/Campo";
import EntrarComQr from "../../components/EntrarComQr";
import Mensagem from "../../components/Mensagem";
import { useAuth } from "../../hooks/useAuth";
import { useEnvio } from "../../hooks/useEnvio";

// O que outras páginas podem mandar para o login
interface EstadoLogin {
  de?: string; // página que se tentou abrir sem sessão (RotaProtegida)
  mensagem?: string; // ex.: "Sessão terminada."
}

// Página de login do backoffice 
export default function Login() {
  const { user, entrar } = useAuth();
  const location = useLocation();
  const estado = location.state as EstadoLogin | null;

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const { enviar, aEnviar, erro } = useEnvio();

  // Com sessão: volta à página pedida (só do backoffice) ou ao início do backoffice
  if (user) {
    const destino = estado?.de?.startsWith("/backoffice") ? estado.de : "/backoffice";
    return <Navigate to={destino} replace />;
  }

  async function aoSubmeter(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault(); // não recarregar a página
    // Sucesso: o user passa a existir e o "if (user)" acima faz o redirecionamento
    const correuBem = await enviar(() => entrar(username.trim(), password));
    if (!correuBem) setPassword(""); // nunca deixar a password errada no campo
  }

  return (
    <main className="pagina-form pagina-login">
      <div className="pagina-form-topo">
        <span className="logo">
          <img src="/logo.svg" alt="" width="32" height="32" />
          Vanguarda · Backoffice
        </span>
        <BotaoTema />
      </div>

      <div className="login-cartoes">
        <form className="cartao formulario" onSubmit={aoSubmeter} noValidate>
          <h1>Iniciar sessão</h1>

          {estado?.de && <p className="aviso">Inicia sessão para abrir {estado.de}.</p>}
          <Mensagem tipo="sucesso" texto={estado?.mensagem ?? ""} />

          <Campo
            rotulo="Username"
            name="username"
            autoComplete="username"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
          <Campo
            rotulo="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <Mensagem tipo="erro" texto={erro} />

          <button className="botao largo" type="submit" disabled={aEnviar}>
            {aEnviar ? "A entrar…" : "Entrar"}
          </button>

          <p className="mut">
            Ainda não tens conta? <Link to="/backoffice/registo">Pedir registo</Link>
          </p>
        </form>

        <EntrarComQr />
      </div>
    </main>
  );
}