import { Link, useParams } from "react-router";
import Carregando from "../../components/Carregando";
import Mensagem from "../../components/Mensagem";
import PaginaPonto from "../../components/PaginaPonto";
import { useApi } from "../../hooks/useApi";
import { urlPonto } from "../../api/pontos";
import { layoutPorDefeito, type Ponto as DadosPonto } from "../../types/ponto";

// Página do ponto no guia (/guia/pontos/:id).
// Abre a partir dos cartões das Salas e do QR Code junto da peça.
// Usa o mesmo PaginaPonto da pré-visualização do backoffice, mas sempre com o layout PUBLICADO.
export default function Ponto() {
  const { id = "" } = useParams();
  const { dados, erro, status, aCarregar, recarregar } = useApi<{ ponto: DadosPonto }>(urlPonto(id));

  if (aCarregar) return <Carregando />;

  // A API dá 404 ao visitante num rascunho. Com sessão (equipa) a API devolve o rascunho,
  // por isso o guia também o esconde: aqui só aparece o que o visitante pode ver.
  const ponto = dados?.ponto;
  const escondido = ponto && (!ponto.publicado || ponto.sala?.publicado === false);

  if (status === 404 || escondido) {
    return (
      <section className="pagina guia-ponto">
        <h1>Peça não encontrada</h1>
        <p className="mut">Esta peça não existe ou já não está disponível.</p>
        <Link className="botao" to="/guia/salas">
          Ver as salas
        </Link>
      </section>
    );
  }

  if (erro || !ponto) {
    return (
      <section className="pagina">
        <h1>Ponto de interesse</h1>
        <Mensagem tipo="erro" texto={erro} aoTentarOutraVez={recarregar} />
      </section>
    );
  }

  return (
    <section className="pagina guia-ponto">
      {ponto.sala && (
        <Link className="voltar" to={`/guia/salas?sala=${encodeURIComponent(ponto.sala._id)}`}>
          ← {ponto.sala.nome}
        </Link>
      )}
      {/* Só o layout publicado. Se faltar, usa o mesmo de defeito que a API. */}
      <PaginaPonto ponto={ponto} layout={ponto.layoutPublicado ?? layoutPorDefeito()} />
    </section>
  );
}