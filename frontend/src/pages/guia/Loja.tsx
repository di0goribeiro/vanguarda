import { useEffect, useState } from "react";
import { Link } from "react-router";
import BotaoAdicionar from "../../components/BotaoAdicionar";
import Carregando from "../../components/Carregando";
import Mensagem from "../../components/Mensagem";
import Miniatura from "../../components/Miniatura";
import Paginacao from "../../components/Paginacao";
import { useApi } from "../../hooks/useApi";
import { urlProdutosLoja, type FiltrosLoja } from "../../api/produtos";
import { CATEGORIAS_PRODUTO, NOMES_CATEGORIAS_PRODUTO, STOCK_BAIXO, textoPreco, textoStock, type ListaProdutos} from "../../types/produto";

const FILTROS_INICIAIS: FiltrosLoja = { pagina: 1, pesquisa: "", categoria: "", ordem: "preco" };

// Loja do guia (/guia/loja): produtos publicados, com pesquisa, categoria e ordenação.
// Cada cartão abre a página do produto.
export default function Loja() {
  const [pesquisa, setPesquisa] = useState(""); // o que está escrito na caixa
  const [filtros, setFiltros] = useState<FiltrosLoja>(FILTROS_INICIAIS);
  const { dados, erro, aCarregar, recarregar } = useApi<ListaProdutos>(urlProdutosLoja(filtros));

  const comFiltros = filtros.pesquisa !== "" || filtros.categoria !== "";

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
  function mudarFiltro(campo: "categoria" | "ordem", valor: string) {
    setFiltros((atual) => ({ ...atual, [campo]: valor, pagina: 1 }));
  }

  function limparFiltros() {
    setPesquisa("");
    setFiltros(FILTROS_INICIAIS);
  }

  return (
    <section className="pagina guia-loja">
      <div className="linha entre">
        <h1>Loja do museu</h1>
        <span className="mut">Levantamento na receção do museu</span>
      </div>

      <div className="filtros">
        <div className="campo ocupa">
          <label htmlFor="loja-pesquisa">Pesquisar produtos</label>
          <input
            id="loja-pesquisa"
            className="entrada"
            type="search"
            placeholder="Ex.: réplica, livro"
            maxLength={100}
            value={pesquisa}
            onChange={(e) => setPesquisa(e.target.value)}
          />
        </div>
        <div className="campo">
          <label htmlFor="loja-categoria">Categoria</label>
          <select
            id="loja-categoria"
            className="entrada"
            value={filtros.categoria}
            onChange={(e) => mudarFiltro("categoria", e.target.value)}
          >
            <option value="">Todas</option>
            {CATEGORIAS_PRODUTO.map((categoria) => (
              <option key={categoria} value={categoria}>
                {NOMES_CATEGORIAS_PRODUTO[categoria]}
              </option>
            ))}
          </select>
        </div>
        <div className="campo">
          <label htmlFor="loja-ordem">Ordenar</label>
          <select
            id="loja-ordem"
            className="entrada"
            value={filtros.ordem}
            onChange={(e) => mudarFiltro("ordem", e.target.value)}
          >
            <option value="preco">Preço: menor primeiro</option>
            <option value="-preco">Preço: maior primeiro</option>
            <option value="nome">Nome (A-Z)</option>
          </select>
        </div>
      </div>

      {aCarregar && <Carregando texto="A carregar os produtos…" />}
      {erro && <Mensagem tipo="erro" texto={erro} aoTentarOutraVez={recarregar} />}

      {dados && dados.total === 0 && (
        <>
          <p className="mut" role="status">
            {comFiltros ? "Nenhum produto encontrado." : "A loja ainda não tem produtos. Volta mais tarde."}
          </p>
          {comFiltros && (
            <button type="button" className="botao" onClick={limparFiltros}>
              Limpar filtros
            </button>
          )}
        </>
      )}

      {dados && dados.total > 0 && (
        <>
          <p className="mut" role="status">
            {dados.total === 1 ? "1 produto" : `${dados.total} produtos`}
          </p>
          {/* Os cartões usam o estilo das peças das salas (guia.css) */}
          <ul className="pecas">
            {dados.produtos.map((produto) => (
              <li key={produto._id} className="produto-cartao">
                <Link className="peca" to={`/guia/loja/${encodeURIComponent(produto._id)}`}>
                  {/* alt vazio: o nome está logo a seguir */}
                  <Miniatura url={produto.imagem?.url} />
                  <b>{produto.nome}</b>
                  <span className="mut resumo-produto">{produto.descricao}</span>
                  {produto.stock <= STOCK_BAIXO && (
                    <span className="etiqueta alerta">{textoStock(produto.stock)}</span>
                  )}
                  <span className="preco-produto">{textoPreco(produto.preco)}</span>
                </Link>
                {/* Fora do link: um botão não pode estar dentro de um <a> */}
                <BotaoAdicionar produto={produto} texto="+" />
              </li>
            ))}
          </ul>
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