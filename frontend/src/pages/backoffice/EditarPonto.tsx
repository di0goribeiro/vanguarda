import { Link, useParams } from "react-router";
import Carregando from "../../components/Carregando";
import Mensagem from "../../components/Mensagem";
import { useApi } from "../../hooks/useApi";
import { urlPonto } from "../../api/pontos";
import type { Ponto } from "../../types/ponto";
import FormPonto from "./FormPonto";

// Página /backoffice/pontos/:id (editar) e /backoffice/pontos/novo (criar)
export default function EditarPonto() {
  const { id = "novo" } = useParams();

  if (id === "novo") return <FormPonto ponto={null} />;

  // key: ao mudar de ponto (ex.: depois de criar), a página começa do zero
  return <CarregarPonto key={id} id={id} />;
}

// Lê o ponto da API e só depois abre o formulário
function CarregarPonto({ id }: { id: string }) {
  const { dados, erro, status, aCarregar, recarregar } = useApi<{ ponto: Ponto }>(urlPonto(id));

  if (aCarregar) return <Carregando />;

  if (!dados) {
    return (
      <section className="pagina">
        <Link className="voltar" to="/backoffice/pontos">
          ← Pontos de interesse
        </Link>
        <h1>Editar ponto</h1>
        {status === 404 ? (
          <Mensagem tipo="erro" texto="Este ponto não existe ou foi removido." />
        ) : (
          <Mensagem tipo="erro" texto={erro} aoTentarOutraVez={recarregar} />
        )}
      </section>
    );
  }

  return <FormPonto ponto={dados.ponto} />;
}