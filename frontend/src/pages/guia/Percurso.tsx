import { Link, useParams } from "react-router";
import Carregando from "../../components/Carregando";
import Mensagem from "../../components/Mensagem";
import Miniatura from "../../components/Miniatura";
import { useApi } from "../../hooks/useApi";
import { urlPercurso } from "../../api/percursos";
import { CartoesPercursos } from "./Percursos";
import {
  linkPontoNoPercurso,
  pontosDoGuia,
  textoDuracao,
  textoPontos,
  type Percurso as DadosPercurso,
} from "../../types/percurso";

// Um percurso no guia (/guia/percursos/:id).
// Os pontos aparecem pela ordem definida no backoffice (a API já os manda por essa ordem).
// Cada ponto abre a sua página com ?percurso=<id>, que mostra "2 de 3" e Anterior/Seguinte.
export default function Percurso() {
  const { id = "" } = useParams();
  const { dados, erro, status, aCarregar, recarregar } = useApi<{ percurso: DadosPercurso }>(urlPercurso(id));

  if (aCarregar) return <Carregando />;

  // A API dá 404 ao visitante num rascunho. Com sessão (equipa) devolve o rascunho,
  // por isso o guia também o esconde (igual à página do ponto).
  const percurso = dados?.percurso;

  if (status === 404 || (percurso && !percurso.publicado)) {
    return (
      <section className="pagina guia-percurso">
        <h1>Percurso não encontrado</h1>
        <p className="mut">Este percurso não existe ou já não está disponível.</p>
        <Link className="botao" to="/guia/percursos">
          Ver os percursos
        </Link>
      </section>
    );
  }

  if (erro || !percurso) {
    return (
      <section className="pagina">
        <h1>Percurso</h1>
        <Mensagem tipo="erro" texto={erro} aoTentarOutraVez={recarregar} />
      </section>
    );
  }

  const pontos = pontosDoGuia(percurso);

  return (
    <div className="guia-percurso-grelha">
      {/* Só no PC: os outros percursos ao lado (como na mockup) */}
      <aside className="guia-percurso-lado" aria-label="Todos os percursos">
        <CartoesPercursos atual={percurso._id} />
      </aside>

      <section className="pagina guia-percurso">
        <Link className="voltar" to="/guia/percursos">
          ← Percursos
        </Link>
        <h1>{percurso.nome}</h1>
        <p className="descricao-percurso">{percurso.descricao}</p>
        <p className="mut">
          Duração estimada: {textoDuracao(percurso.duracaoMin)} · {textoPontos(pontos.length)}
        </p>

        {pontos.length === 0 ? (
          <p className="mut">Este percurso ainda não tem peças para ver. Volta mais tarde.</p>
        ) : (
          <>
            <Link className="botao" to={linkPontoNoPercurso(pontos[0]._id, percurso._id)}>
              Começar percurso
            </Link>

            {/* <ol>: o leitor de ecrã também anuncia a ordem */}
            <ol className="passos-percurso" aria-label="Pontos do percurso, por ordem">
              {pontos.map((ponto, i) => (
                <li key={ponto._id}>
                  <Link className="passo-percurso" to={linkPontoNoPercurso(ponto._id, percurso._id)}>
                    <span className="numero-passo" aria-hidden="true">
                      {i + 1}
                    </span>
                    <Miniatura url={ponto.imagem?.url} />
                    <span className="passo-texto">
                      <b>{ponto.titulo}</b>
                      {ponto.sala && <span className="mut">{ponto.sala.nome}</span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          </>
        )}
      </section>
    </div>
  );
}