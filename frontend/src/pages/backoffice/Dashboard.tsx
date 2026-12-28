import { lazy, Suspense, useEffect, useState } from "react";
import { Link } from "react-router";
import Carregando from "../../components/Carregando";
import Mensagem from "../../components/Mensagem";
import { useApi } from "../../hooks/useApi";
import { urlDashboard, type FiltrosDashboard } from "../../api/dashboard";
import { urlListaEncomendas } from "../../api/encomendas";
import { socket } from "../../api/socket";
import { textoPeriodoCompleto, type Agrupar, type DadosDashboard, type ValorGrafico } from "../../types/dashboard";
import { CORES_ESTADOS, NOMES_ESTADOS, numeroEncomenda, type ListaEncomendas } from "../../types/encomenda";
import { textoMedia } from "../../types/satisfacao";

// O gráfico (Recharts) é pesado: só é descarregado quando se abre o Dashboard.
// Assim o visitante do guia não gasta dados com ele.
const GraficoBarras = lazy(() => import("../../components/GraficoBarras"));

const AGRUPAMENTOS: { valor: Agrupar; texto: string }[] = [
  { valor: "dia", texto: "Dia" },
  { valor: "semana", texto: "Semana" },
  { valor: "mes", texto: "Mês" },
];

const NOMES_VALORES: Record<ValorGrafico, string> = {
  visitas: "Visitas iniciadas",
  percursosConcluidos: "Percursos concluídos",
};

// Dashboard: totais, média de satisfação, gráfico e últimas encomendas.
// Só o Gestor e o Administrador chegam aqui (AppRoutes); quem protege é a API.
export default function Dashboard() {
  const [filtros, setFiltros] = useState<FiltrosDashboard>({ de: "", ate: "", agrupar: "semana" });
  const [valor, setValor] = useState<ValorGrafico>("visitas"); // o que o gráfico mostra

  const { dados, erro, aCarregar, recarregar } = useApi<DadosDashboard>(urlDashboard(filtros));

  // As 3 encomendas mais recentes, com o mesmo filtro de datas
  const encomendas = useApi<ListaEncomendas>(
    urlListaEncomendas({
      pagina: 1,
      limite: 3,
      pesquisa: "",
      de: filtros.de,
      ate: filtros.ate,
      estado: "",
      ordem: "-criadaEm",
    }),
  );
  const recarregarEncomendas = encomendas.recarregar;

  // Quando chega uma encomenda nova, o total e a lista atualizam-se sozinhos
  useEffect(() => {
    function atualizar() {
      recarregar();
      recarregarEncomendas();
    }
    socket.on("encomenda-nova", atualizar);
    return () => {
      socket.off("encomenda-nova", atualizar);
    };
  }, [recarregar, recarregarEncomendas]);

  const comDatas = filtros.de !== "" || filtros.ate !== "";
  const datasTrocadas = filtros.de !== "" && filtros.ate !== "" && filtros.de > filtros.ate;

  const nomeAgrupar = AGRUPAMENTOS.find((opcao) => opcao.valor === filtros.agrupar)?.texto.toLowerCase();
  const titulo = `${NOMES_VALORES[valor]} por ${nomeAgrupar}`;

  return (
    <section className="pagina">
      <h1>Dashboard</h1>

      <div className="filtros">
        <div className="campo">
          <label htmlFor="dashboard-de">De</label>
          <input
            id="dashboard-de"
            className="entrada"
            type="date"
            value={filtros.de}
            onChange={(e) => setFiltros({ ...filtros, de: e.target.value })}
          />
        </div>
        <div className="campo">
          <label htmlFor="dashboard-ate">Até</label>
          <input
            id="dashboard-ate"
            className="entrada"
            type="date"
            value={filtros.ate}
            onChange={(e) => setFiltros({ ...filtros, ate: e.target.value })}
          />
        </div>
        {comDatas && (
          <button type="button" className="chip" onClick={() => setFiltros({ ...filtros, de: "", ate: "" })}>
            Limpar datas
          </button>
        )}
      </div>

      {erro && datasTrocadas && <Mensagem tipo="erro" texto="A data final não pode ser antes da inicial." />}
      {erro && !datasTrocadas && <Mensagem tipo="erro" texto={erro} aoTentarOutraVez={recarregar} />}

      <div className="dashboard-totais">
        <div className="cartao visita-total">
          <b>{dados?.totais.visitas ?? "—"}</b>
          <span className="mut">Visitas iniciadas</span>
        </div>
        <div className="cartao visita-total">
          <b>{dados?.totais.percursosConcluidos ?? "—"}</b>
          <span className="mut">Percursos concluídos</span>
        </div>
        <div className="cartao visita-total">
          <b>{dados?.totais.respostasSatisfacao ?? "—"}</b>
          <span className="mut">Respostas de satisfação</span>
        </div>
        <div className="cartao visita-total">
          <b>{dados?.totais.encomendas ?? "—"}</b>
          <span className="mut">Encomendas</span>
        </div>
        <div className="cartao visita-total">
          <b>{textoMedia(dados?.mediaSatisfacao)}</b>
          <span className="mut">Satisfação média (de 5)</span>
        </div>
      </div>

      <div className="dashboard-grelha">
        <section className="cartao dashboard-cartao">
          <h2>{titulo}</h2>

          <div className="dashboard-opcoes">
            <div className="linha" role="group" aria-label="O que mostrar">
              <button
                type="button"
                className={valor === "visitas" ? "chip ativo" : "chip"}
                aria-pressed={valor === "visitas"}
                onClick={() => setValor("visitas")}
              >
                Visitas
              </button>
              <button
                type="button"
                className={valor === "percursosConcluidos" ? "chip ativo" : "chip"}
                aria-pressed={valor === "percursosConcluidos"}
                onClick={() => setValor("percursosConcluidos")}
              >
                Percursos
              </button>
            </div>
            <div className="linha" role="group" aria-label="Agrupar por">
              {AGRUPAMENTOS.map((opcao) => (
                <button
                  key={opcao.valor}
                  type="button"
                  className={filtros.agrupar === opcao.valor ? "chip ativo" : "chip"}
                  aria-pressed={filtros.agrupar === opcao.valor}
                  onClick={() => setFiltros({ ...filtros, agrupar: opcao.valor })}
                >
                  {opcao.texto}
                </button>
              ))}
            </div>
          </div>

          {aCarregar && <Carregando />}

          {dados && dados.grafico.length === 0 && (
            <p className="mut">{comDatas ? "Sem dados nestas datas." : "Ainda não há dados."}</p>
          )}

          {dados && dados.grafico.length > 0 && (
            <>
              {/* Suspense: o que aparece enquanto o gráfico é descarregado */}
              <Suspense fallback={<Carregando texto="A carregar o gráfico…" />}>
                <GraficoBarras
                  titulo={titulo}
                  nome={NOMES_VALORES[valor]}
                  dados={dados.grafico}
                  valor={valor}
                  agrupar={filtros.agrupar}
                />
              </Suspense>

              {/* Os mesmos valores em texto, para quem não consegue ver o gráfico */}
              <details>
                <summary>Ver em tabela</summary>
                <div className="tabela-caixa dashboard-tabela">
                  <table className="tabela">
                    <caption className="so-leitor">{titulo}</caption>
                    <thead>
                      <tr>
                        <th scope="col">Período</th>
                        <th scope="col">{NOMES_VALORES[valor]}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dados.grafico.map((ponto) => (
                        <tr key={ponto.periodo}>
                          <td>{textoPeriodoCompleto(ponto.periodo, filtros.agrupar)}</td>
                          <td>{ponto[valor]}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </>
          )}
        </section>

        <section className="cartao dashboard-cartao">
          <h2>Últimas encomendas</h2>

          {encomendas.aCarregar && <Carregando />}
          {encomendas.erro && !datasTrocadas && (
            <Mensagem tipo="erro" texto={encomendas.erro} aoTentarOutraVez={recarregarEncomendas} />
          )}
          {encomendas.dados?.encomendas.length === 0 && (
            <p className="mut">{comDatas ? "Sem encomendas nestas datas." : "Ainda não há encomendas."}</p>
          )}

          <ul className="dashboard-encomendas">
            {encomendas.dados?.encomendas.map((encomenda) => (
              <li key={encomenda._id}>
                <span>
                  N.º {numeroEncomenda(encomenda)} · {encomenda.nome}
                </span>
                <span className={CORES_ESTADOS[encomenda.estado]}>{NOMES_ESTADOS[encomenda.estado]}</span>
              </li>
            ))}
          </ul>
          <Link to="/backoffice/encomendas">Ver todas</Link>
        </section>
      </div>
    </section>
  );
}