import { Link, useParams } from "react-router";
import BarraProgresso from "../../components/BarraProgresso";
import Carregando from "../../components/Carregando";
import Mensagem from "../../components/Mensagem";
import Miniatura from "../../components/Miniatura";
import { useApi } from "../../hooks/useApi";
import { useSessao } from "../../hooks/useSessao";
import { URL_DESAFIOS_GUIA } from "../../api/desafios";
import { urlPercurso } from "../../api/percursos";
import { CartoesPercursos } from "./Percursos";
import { linkPontoNoPercurso, pontosDoGuia, textoDuracao, textoPontos, type Percurso as DadosPercurso } from "../../types/percurso";
import { textoPontuacao, type ListaDesafios } from "../../types/desafio";
import { foiVisto, respostaAo, textoDesafios } from "../../types/visita";

// Um percurso no guia (/guia/percursos/:id).
// Os pontos aparecem pela ordem definida no backoffice (a API já os manda por essa ordem).
// Cada ponto abre a sua página com ?percurso=<id>, que mostra "2 de 3" e Anterior/Seguinte.
export default function Percurso() {
  const { id = "" } = useParams();
  const { dados, erro, status, aCarregar, recarregar } = useApi<{ percurso: DadosPercurso }>(urlPercurso(id));
  const { dados: dadosDesafios } = useApi<ListaDesafios>(URL_DESAFIOS_GUIA);
  const { dados: visita } = useSessao();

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
  const desafios = (dadosDesafios?.desafios ?? []).filter((d) => pontos.some((p) => p._id === d.ponto?._id));

  // O progresso é calculado pela API. Sem visita iniciada está tudo a zero.
  const progresso = visita?.progresso.find((p) => p.percurso === percurso._id);
  const vistos = progresso?.vistos ?? 0;
  const respondidos = progresso?.desafiosRespondidos ?? 0;
  const totalDesafios = progresso?.totalDesafios ?? desafios.length;
  const concluido = visita?.distincoes.some((d) => d.percurso?._id === percurso._id);

  // Próximo ponto: o primeiro por ver, pela ordem do percurso
  const proximo = pontos.find((p) => !foiVisto(visita, p._id));
  let textoBotao = "Rever percurso";
  if (proximo) textoBotao = vistos === 0 ? "Começar percurso" : "Continuar percurso";

  // Desafios de um ponto: "Tem desafio", "Desafio respondido" ou nada
  function textoDesafioDoPonto(idPonto: string) {
    const doPonto = desafios.filter((d) => d.ponto?._id === idPonto);
    if (doPonto.length === 0) return "";
    return doPonto.every((d) => respostaAo(visita, d._id)) ? "Desafio respondido" : "Tem desafio";
  }

  return (
    <div className="guia-percurso-grelha">
      {/* Só no PC: os outros percursos ao lado*/}
      <aside className="guia-percurso-lado" aria-label="Todos os percursos">
        <CartoesPercursos atual={percurso._id} />
      </aside>

      <section className="pagina guia-percurso">
        <Link className="voltar" to="/guia/percursos">
          ← Percursos
        </Link>
        <div className="linha entre">
          <h1>{percurso.nome}</h1>
          {visita && <span className="etiqueta">{textoPontuacao(visita.pontuacao)}</span>}
        </div>
        <p className="descricao-percurso">{percurso.descricao}</p>
        <p className="mut">
          Duração estimada: {textoDuracao(percurso.duracaoMin)} · {textoPontos(pontos.length)}
        </p>

        {pontos.length === 0 ? (
          <p className="mut">Este percurso ainda não tem peças para ver. Volta mais tarde.</p>
        ) : (
          <>
            <Link className="botao" to={linkPontoNoPercurso((proximo ?? pontos[0])._id, percurso._id)}>
              {textoBotao}
            </Link>

            <div className="cartao progresso-percurso">
              <div className="linha entre">
                <h2>Progresso</h2>
                <span className="mut">
                  {vistos} de {textoPontos(pontos.length)} · {respondidos} de {textoDesafios(totalDesafios)}
                </span>
              </div>
              <BarraProgresso percentagem={progresso?.percentagem ?? 0} />
            </div>

            {/* <ol>: o leitor de ecrã também anuncia a ordem */}
            <ol className="passos-percurso" aria-label="Pontos do percurso, por ordem">
              {pontos.map((ponto, i) => (
                <li key={ponto._id}>
                  <Link className={ponto === proximo ? "passo-percurso proximo" : "passo-percurso"} to={linkPontoNoPercurso(ponto._id, percurso._id)}>
                    <span className="numero-passo" aria-hidden="true">
                      {i + 1}
                    </span>
                    <Miniatura url={ponto.imagem?.url} />
                    <span className="passo-texto">
                      <b>{ponto.titulo}</b>
                      {ponto.sala && <span className="mut">{ponto.sala.nome}</span>}
                      {textoDesafioDoPonto(ponto._id) && <span className="mut">{textoDesafioDoPonto(ponto._id)}</span>}
                    </span>
                    {foiVisto(visita, ponto._id) ? (
                      <span className="etiqueta ok estado-passo">Visto</span>
                    ) : (
                      <span className="mut estado-passo">{ponto === proximo ? "Próximo" : "Por ver"}</span>
                    )}
                  </Link>
                </li>
              ))}
            </ol>

            <div className="aviso-distincao">
              <b>Distinção: {percurso.nome}</b>
              <span>
                {concluido
                  ? "Já ganhaste esta distinção."
                  : totalDesafios > 0
                    ? "Vê todos os pontos e responde a todos os desafios para a ganhar."
                    : "Vê todos os pontos para a ganhar."}
              </span>
            </div>
          </>
        )}
      </section>
    </div>
  );
}