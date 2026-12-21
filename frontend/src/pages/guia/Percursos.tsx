import { Link } from "react-router";
import Carregando from "../../components/Carregando";
import Mensagem from "../../components/Mensagem";
import Miniatura from "../../components/Miniatura";
import { useApi } from "../../hooks/useApi";
import { URL_PERCURSOS_GUIA } from "../../api/percursos";
import { pontosDoGuia, textoDuracao, textoPontos, type ListaPercursos } from "../../types/percurso";

// Percursos do guia (/guia/percursos): cartões dos percursos publicados.
// Cada cartão abre o percurso, com os pontos pela ordem definida no backoffice.
export default function Percursos() {
  return (
    <section className="pagina guia-percursos">
      <h1>Percursos</h1>
      <p className="mut">Escolhe um percurso. Vais ver as peças pela ordem certa.</p>
      <CartoesPercursos />
    </section>
  );
}

interface Props {
  atual?: string; // id do percurso aberto (no PC a lista fica ao lado do percurso)
}

// Lista dos percursos. Também é usada ao lado do percurso aberto, no PC.
export function CartoesPercursos({ atual }: Props) {
  const { dados, erro, aCarregar, recarregar } = useApi<ListaPercursos>(URL_PERCURSOS_GUIA);

  if (aCarregar) return <Carregando texto="A carregar os percursos…" />;
  if (erro || !dados) return <Mensagem tipo="erro" texto={erro} aoTentarOutraVez={recarregar} />;

  // Um percurso sem peças para ver (todas em rascunho) não aparece
  const percursos = dados.percursos.filter((percurso) => pontosDoGuia(percurso).length > 0);

  if (percursos.length === 0) {
    return <p className="mut">Ainda não há percursos para fazer. Volta mais tarde.</p>;
  }

  return (
    <ul className="percursos-guia">
      {percursos.map((percurso) => {
        const pontos = pontosDoGuia(percurso);
        const aberto = percurso._id === atual;

        return (
          <li key={percurso._id}>
            <Link
              className={aberto ? "percurso-guia aberto" : "percurso-guia"}
              aria-current={aberto ? "page" : undefined}
              to={`/guia/percursos/${encodeURIComponent(percurso._id)}`}
            >
              {/* Imagem do 1.º ponto. alt vazio: o nome do percurso vem logo a seguir */}
              <Miniatura url={pontos[0].imagem?.url} />
              <b>{percurso.nome}</b>
              <span className="mut">
                {textoPontos(pontos.length)} · {textoDuracao(percurso.duracaoMin)}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}