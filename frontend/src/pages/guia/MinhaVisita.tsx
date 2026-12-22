import { Link } from "react-router";
import BarraProgresso from "../../components/BarraProgresso";
import BotaoIniciarVisita from "../../components/BotaoIniciarVisita";
import Carregando from "../../components/Carregando";
import CartaoDistincao from "../../components/CartaoDistincao";
import Mensagem from "../../components/Mensagem";
import { useSessao } from "../../hooks/useSessao";
import { textoPontos } from "../../types/percurso";
import { textoDesafios } from "../../types/visita";

// Resumo da visita (/guia/visita): distinções, percursos, pontos visitados, desafios e pontuação
export default function MinhaVisita() {
  const { dados, erro, aCarregar, recarregar } = useSessao();

  if (aCarregar) return <Carregando />;

  if (erro) {
    return (
      <section className="pagina">
        <h1>A minha visita</h1>
        <Mensagem tipo="erro" texto={erro} aoTentarOutraVez={recarregar} />
      </section>
    );
  }

  if (!dados) {
    return (
      <section className="pagina">
        <h1>A minha visita</h1>
        <p className="mut">Ainda não iniciaste a visita. Inicia-a para guardar as peças vistas e a pontuação.</p>
        <BotaoIniciarVisita />
      </section>
    );
  }

  const { visitas, respostas, pontuacao, progresso, distincoes, satisfacao } = dados;
  const percursos = progresso.filter((p) => p.vistos > 0 || p.desafiosRespondidos > 0); // só os começados

  return (
    <section className="pagina guia-visita">
      <h1>A minha visita</h1>

      <div className="visita-totais">
        <Total valor={visitas.length} texto={visitas.length === 1 ? "ponto visitado" : "pontos visitados"} />
        <Total valor={respostas.length} texto={respostas.length === 1 ? "desafio respondido" : "desafios respondidos"} />
        <Total valor={pontuacao} texto="pontuação" />
        {distincoes.map((distincao) => (
          <CartaoDistincao key={distincao._id} distincao={distincao} />
        ))}
      </div>

      <div className="visita-grelha">
        <section className="cartao visita-lista visita-percursos" aria-labelledby="visita-percursos">
          <h2 id="visita-percursos">Percursos</h2>
          {percursos.length === 0 && <p className="mut">Ainda não começaste nenhum percurso.</p>}
          {percursos.map((p) => (
            <div key={p.percurso} className="visita-percurso">
              <div className="linha entre">
                <Link to={`/guia/percursos/${encodeURIComponent(p.percurso)}`}>{p.nome}</Link>
                <span className="mut">
                  {p.vistos} de {textoPontos(p.total)} · {p.desafiosRespondidos} de {textoDesafios(p.totalDesafios)}
                </span>
              </div>
              <BarraProgresso percentagem={p.percentagem} />
            </div>
          ))}
        </section>

        <section className="cartao visita-lista" aria-labelledby="visita-pontos">
          <h2 id="visita-pontos">Pontos visitados</h2>
          {visitas.length === 0 && <p className="mut">Ainda não marcaste nenhuma peça como vista.</p>}
          {visitas.map((visita) => (
            <div key={visita._id} className="linha entre">
              <span>{visita.ponto.titulo}</span>
              <span className="mut">{visita.ponto.sala?.nome}</span>
            </div>
          ))}
        </section>

        <section className="cartao visita-lista" aria-labelledby="visita-desafios">
          <h2 id="visita-desafios">Desafios respondidos</h2>
          {respostas.length === 0 && <p className="mut">Ainda não respondeste a nenhum desafio.</p>}
          {respostas.map((resposta) => (
            <div key={resposta._id} className="linha entre">
              <span>{resposta.desafio.ponto?.titulo}</span>
              <span className={resposta.correta ? "etiqueta ok" : "etiqueta"}>
                {resposta.correta ? "Certo" : "Errado"} · +{resposta.pontos}
              </span>
            </div>
          ))}
        </section>
      </div>

      <div className="linha">
        <Link className="botao" to="/guia/satisfacao">
          {satisfacao ? "Ver a minha avaliação" : "Avaliar a visita"}
        </Link>
        <Link className="botao secundario" to="/guia/encomendas">
          As minhas encomendas
        </Link>
      </div>
    </section>
  );
}

function Total({ valor, texto }: { valor: number; texto: string }) {
  return (
    <div className="cartao visita-total">
      <b>{valor}</b>
      <span className="mut">{texto}</span>
    </div>
  );
}
