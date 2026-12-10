import { Link } from "react-router";

// Mostrado quando há sessão mas o perfil não chega para esta página
export default function SemPermissao() {
  return (
    <section className="pagina">
      <h1>Sem permissão</h1>
      <p className="mut">O teu perfil não tem acesso a esta página.</p>
      <Link className="botao" to="/backoffice">
        Voltar ao início
      </Link>
    </section>
  );
}