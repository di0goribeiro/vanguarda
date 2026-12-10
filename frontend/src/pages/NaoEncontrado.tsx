import { Link } from "react-router";

export default function NaoEncontrado() {
  return (
    <main className="pagina pagina-solta">
      <h1>Página não encontrada</h1>
      <p className="mut">O endereço que abriste não existe.</p>
      <Link className="botao" to="/guia">
        Ir para o guia
      </Link>
    </main>
  );
}