import { Link, useParams, useSearchParams } from "react-router";
import Carregando from "../../components/Carregando";
import Mensagem from "../../components/Mensagem";
import AcoesPonto from "../../components/AcoesPonto";
import PaginaPonto from "../../components/PaginaPonto";
import { useApi } from "../../hooks/useApi";
import { urlPonto } from "../../api/pontos";
import { urlPercurso } from "../../api/percursos";
import { layoutPorDefeito, type Ponto as DadosPonto } from "../../types/ponto";
import { linkPontoNoPercurso, pontosDoGuia, type Percurso } from "../../types/percurso";

// Página do ponto no guia (/guia/pontos/:id).
// Abre a partir dos cartões das Salas e do QR Code junto da peça.
// Usa o mesmo PaginaPonto da pré-visualização do backoffice, mas sempre com o layout PUBLICADO.
export default function Ponto() {
  const { id = "" } = useParams();
  const [parametros] = useSearchParams(); // Aberta a partir de um percurso (?percurso=<id>), mostra "2 de 3" e Anterior/Seguinte 
  const idPercurso = parametros.get("percurso");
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
      <PaginaPonto
        ponto={ponto}
        layout={ponto.layoutPublicado ?? layoutPorDefeito()}
        acoes={<AcoesPonto key={ponto._id} idPonto={ponto._id} idPercurso={idPercurso} />}
      />
      {idPercurso && <NoPercurso key={idPercurso} idPercurso={idPercurso} idPonto={ponto._id} />}
    </section>
  );
}

interface PropsPercurso {
  idPercurso: string;
  idPonto: string;
}

// Ao mudar de ponto, a página nova abre no topo (o browser ficava no fundo, onde estava o botão)
function irParaOTopo() {
  window.scrollTo(0, 0);
}

// Caixa do percurso: nome, "2 de 3" e os botões Anterior/Seguinte.
// Se o percurso não existir, estiver em rascunho ou não tiver este ponto, não mostra nada:
// a página do ponto continua a funcionar sozinha.
function NoPercurso({ idPercurso, idPonto }: PropsPercurso) {
  const { dados } = useApi<{ percurso: Percurso }>(urlPercurso(idPercurso));
  const percurso = dados?.percurso;
  if (!percurso || !percurso.publicado) return null;

  const pontos = pontosDoGuia(percurso);
  const posicao = pontos.findIndex((p) => p._id === idPonto);
  if (posicao < 0) return null;

  const anterior = pontos[posicao - 1];
  const seguinte = pontos[posicao + 1];
  const linkPercurso = `/guia/percursos/${encodeURIComponent(percurso._id)}`;

  return (
    <nav className="cartao no-percurso" aria-label="Percurso">
      <div className="linha entre">
        <Link to={linkPercurso}>
          <b>Percurso: {percurso.nome}</b>
        </Link>
        <span className="mut">
          {posicao + 1} de {pontos.length}
        </span>
      </div>
      {/* A barra só repete o "2 de 3" (o leitor de ecrã já lê o texto) */}
      <div className="barra-percurso" aria-hidden="true">
        <div style={{ width: `${((posicao + 1) / pontos.length) * 100}%` }} />
      </div>
      <div className="linha">
        {anterior && (
          <Link className="botao secundario" to={linkPontoNoPercurso(anterior._id, percurso._id)} onClick={irParaOTopo}>
            ← Anterior
          </Link>
        )}
        {seguinte ? (
          <Link className="botao" to={linkPontoNoPercurso(seguinte._id, percurso._id)} onClick={irParaOTopo}>
            Seguinte →
          </Link>
        ) : (
          <Link className="botao" to={linkPercurso}>
            Voltar ao percurso
          </Link>
        )}
      </div>
    </nav>
  );
}