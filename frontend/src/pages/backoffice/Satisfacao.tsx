import { useEffect, useState } from "react";
import Carregando from "../../components/Carregando";
import Mensagem from "../../components/Mensagem";
import Paginacao from "../../components/Paginacao";
import { useApi } from "../../hooks/useApi";
import { urlListaSatisfacao, type FiltrosSatisfacao } from "../../api/satisfacao";
import type { ListaSatisfacao } from "../../types/satisfacao";

// 4.375 passa a "4,4". Sem respostas (ou a carregar) mostra um traço.
function textoMedia(media: number | null | undefined): string {
  if (media === null || media === undefined) return "—";
  return media.toLocaleString("pt-PT", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

// Ex.: "18/11/26, 15:40"
function textoData(data: string): string {
  return new Date(data).toLocaleString("pt-PT", { dateStyle: "short", timeStyle: "short" });
}

// Ecrã das respostas de satisfação: só consulta (Gestor e Administrador).
export default function Satisfacao() {
  const [pesquisa, setPesquisa] = useState(""); // o que está escrito na caixa
  const [filtros, setFiltros] = useState<FiltrosSatisfacao>({
    pagina: 1,
    pesquisa: "",
    de: "",
    ate: "",
    classificacao: "",
    ordem: "-data",
  });
  const { dados, erro, aCarregar, recarregar } = useApi<ListaSatisfacao>(urlListaSatisfacao(filtros));

  // Só pesquisa 300 ms depois de parar de escrever (menos pedidos à API)
  useEffect(() => {
    const espera = setTimeout(() => {
      setFiltros((atual) =>
        atual.pesquisa === pesquisa.trim() ? atual : { ...atual, pesquisa: pesquisa.trim(), pagina: 1 },
      );
    }, 300);
    return () => clearTimeout(espera);
  }, [pesquisa]);

  // Muda um filtro e volta à página 1
  function mudarFiltro(campo: "de" | "ate" | "classificacao" | "ordem", valor: string) {
    setFiltros((atual) => ({ ...atual, [campo]: valor, pagina: 1 }));
  }

  const comFiltros = filtros.pesquisa || filtros.de || filtros.ate || filtros.classificacao;
  const datasTrocadas = filtros.de !== "" && filtros.ate !== "" && filtros.de > filtros.ate;

  // Posição da primeira resposta desta página, para o texto "A mostrar 11–20 de 96"
  const primeira = dados ? (dados.pagina - 1) * dados.limite + 1 : 0;

  return (
    <section className="pagina">
      <h1>Respostas de satisfação</h1>

      <div className="satisfacao-totais">
        <div className="cartao visita-total">
          <b>{dados?.total ?? "—"}</b>
          <span className="mut">{comFiltros ? "Respostas encontradas" : "Respostas"}</span>
        </div>
        <div className="cartao visita-total">
          <b>{textoMedia(dados?.mediaGlobal)}</b>
          <span className="mut">Classificação global média</span>
        </div>
        <div className="cartao visita-total">
          <b>{textoMedia(dados?.mediaClareza)}</b>
          <span className="mut">Clareza dos conteúdos média</span>
        </div>
      </div>

      <div className="filtros">
        <div className="campo ocupa">
          <label htmlFor="satisfacao-pesquisa">Pesquisar comentários</label>
          <input
            id="satisfacao-pesquisa"
            className="entrada"
            type="search"
            placeholder="Ex.: áudio, crianças"
            maxLength={100}
            value={pesquisa}
            onChange={(e) => setPesquisa(e.target.value)}
          />
        </div>
        <div className="campo">
          <label htmlFor="satisfacao-de">De</label>
          <input
            id="satisfacao-de"
            className="entrada"
            type="date"
            value={filtros.de}
            onChange={(e) => mudarFiltro("de", e.target.value)}
          />
        </div>
        <div className="campo">
          <label htmlFor="satisfacao-ate">Até</label>
          <input
            id="satisfacao-ate"
            className="entrada"
            type="date"
            value={filtros.ate}
            onChange={(e) => mudarFiltro("ate", e.target.value)}
          />
        </div>
        <div className="campo">
          <label htmlFor="satisfacao-classificacao">Classificação global</label>
          <select
            id="satisfacao-classificacao"
            className="entrada"
            value={filtros.classificacao}
            onChange={(e) => mudarFiltro("classificacao", e.target.value)}
          >
            <option value="">Todas</option>
            <option value="5">5</option>
            <option value="4">4</option>
            <option value="3">3</option>
            <option value="2">2</option>
            <option value="1">1</option>
          </select>
        </div>
        <div className="campo">
          <label htmlFor="satisfacao-ordem">Ordenar por</label>
          <select
            id="satisfacao-ordem"
            className="entrada"
            value={filtros.ordem}
            onChange={(e) => mudarFiltro("ordem", e.target.value)}
          >
            <option value="-data">Mais recentes</option>
            <option value="data">Mais antigas</option>
            <option value="-global">Melhor classificação</option>
            <option value="global">Pior classificação</option>
          </select>
        </div>
      </div>

      {aCarregar && <Carregando />}
      {erro && datasTrocadas && <Mensagem tipo="erro" texto="A data final não pode ser antes da inicial." />}
      {erro && !datasTrocadas && <Mensagem tipo="erro" texto={erro} aoTentarOutraVez={recarregar} />}

      {dados && dados.respostas.length === 0 && (
        <p className="mut">{comFiltros ? "Nenhuma resposta encontrada." : "Ainda não há respostas."}</p>
      )}

      {dados && dados.respostas.length > 0 && (
        <>
          <div className="tabela-caixa">
            <table className="tabela">
              <caption className="so-leitor">Respostas de satisfação</caption>
              <thead>
                <tr>
                  <th scope="col">Data</th>
                  <th scope="col">Global</th>
                  <th scope="col">Clareza</th>
                  <th scope="col">Comentário</th>
                </tr>
              </thead>
              <tbody>
                {dados.respostas.map((resposta) => (
                  <tr key={resposta._id}>
                    <td className="satisfacao-data">{textoData(resposta.data)}</td>
                    <td>{resposta.global}</td>
                    <td>{resposta.clareza}</td>
                    <td className="satisfacao-comentario">
                      {resposta.comentario || <span className="mut">Sem comentário</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mut">
            A mostrar {primeira}–{primeira + dados.respostas.length - 1} de {dados.total}
          </p>
          <Paginacao
            pagina={dados.pagina}
            totalPaginas={dados.totalPaginas}
            aoMudar={(pagina) => setFiltros((atual) => ({ ...atual, pagina }))}
          />
        </>
      )}
    </section>
  );
}