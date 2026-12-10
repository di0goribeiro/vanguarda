import { useState, type SubmitEvent } from "react";
import { Link, Navigate, useLocation } from "react-router";
import BotaoTema from "../../components/BotaoTema";
import Campo from "../../components/Campo";
import { useAuth } from "../../hooks/useAuth";
import { mensagemDeErro } from "../../api/auth";

// O que outras páginas podem mandar para o login
interface EstadoLogin {
  de?: string; // página que se tentou abrir sem sessão (RotaProtegida)
  mensagem?: string; // ex.: "Sessão terminada."
}

// Página de login do backoffice (mockups bo-login e bom-login)
export default function Login() {
  const { user, entrar } = useAuth();
  const location = useLocation();
  const estado = location.state as EstadoLogin | null;

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [erro, setErro] = useState("");
  const [aEnviar, setAEnviar] = useState(false);

  // Com sessão: volta à página pedida (só do backoffice) ou ao início do backoffice
  if (user) {
    const destino = estado?.de?.startsWith("/backoffice") ? estado.de : "/backoffice";
    return <Navigate to={destino} replace />;
  }

  async function enviar(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault(); // não recarregar a página
    setErro("");
    setAEnviar(true);
    try {
      await entrar(username.trim(), password);
      // Sucesso: o user passa a existir e o "if (user)" acima faz o redirecionamento
    } catch (err) {
      setErro(mensagemDeErro(err));
      setPassword(""); // nunca deixar a password errada no campo
    } finally {
      setAEnviar(false);
    }
  }

  return (
    <main className="pagina-form">
      <div className="pagina-form-topo">
        <span className="logo">
          <img src="/logo.svg" alt="" width="32" height="32" />
          Vanguarda · Backoffice
        </span>
        <BotaoTema />
      </div>

      <form className="cartao formulario" onSubmit={enviar} noValidate>
        <h1>Iniciar sessão</h1>

        {estado?.de && <p className="aviso">Inicia sessão para abrir {estado.de}.</p>}
        {estado?.mensagem && (
          <p className="sucesso" role="status">
            {estado.mensagem}
          </p>
        )}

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

        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}

        <button className="botao largo" type="submit" disabled={aEnviar}>
          {aEnviar ? "A entrar…" : "Entrar"}
        </button>

        <p className="mut">
          Ainda não tens conta? <Link to="/backoffice/registo">Pedir registo</Link>
        </p>
      </form>

      <p className="mut centro">
        Os visitantes não precisam de conta: usam o <Link to="/guia">guia</Link> diretamente.
      </p>
    </main>
  );
}