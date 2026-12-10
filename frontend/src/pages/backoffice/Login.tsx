import { Link, useLocation } from "react-router";
import BotaoTema from "../../components/BotaoTema";

// Página de login. 
export default function Login() {
  const location = useLocation();

  // Página que o utilizador tentou abrir antes de ser mandado para aqui
  const de = (location.state as { de?: string } | null)?.de;

  return (
    <main className="pagina pagina-solta">
      <div className="canto">
        <BotaoTema />
      </div>
      <img src="/logo.svg" alt="" width="64" height="64" />
      <h1>Iniciar sessão</h1>
      {de && <p className="aviso">Inicia sessão para abrir {de}.</p>}
      <p className="mut">O formulário de login fica pronto na próxima tarefa.</p>
      <Link to="/guia">Voltar ao guia</Link>
    </main>
  );
}