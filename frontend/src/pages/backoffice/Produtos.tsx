import { useEffect, useState } from "react";
import Carregando from "../../components/Carregando";
import Confirmar from "../../components/Confirmar";
import Mensagem from "../../components/Mensagem";
import Miniatura from "../../components/Miniatura";
import Paginacao from "../../components/Paginacao";
import { useApi } from "../../hooks/useApi";
import { useEnvio } from "../../hooks/useEnvio";
import { mudarPublicacaoProduto, removerProduto, urlListaProdutos, type FiltrosProdutos } from "../../api/produtos";
import { CATEGORIAS_PRODUTO, NOMES_CATEGORIAS_PRODUTO, STOCK_BAIXO, textoPreco, type ListaProdutos, type Produto } from "../../types/produto";
import FormProduto from "./FormProduto";

const FILTROS_INICIAIS: FiltrosProdutos = { pagina: 1, pesquisa: "", categoria: "", estado: "", ordem: "stock" };

// O que está no painel do formulário. A "chave" muda sempre que se abre outro produto,
// para o React criar um formulário novo (com os campos do produto certo).
interface Painel {
  chave: number;
  produto: Produto | null; // null = novo produto
}

// Ecrã dos produtos da loja: lista à esquerda e formulário à direita.
// Só o Gestor e o Administrador chegam aqui (AppRoutes); quem protege é a API (RNF02).
export default function Produtos() {
  const [pesquisa, setPesquisa] = useState(""); // o que está escrito na caixa
  const [filtros, setFiltros] = useState<FiltrosProdutos>(FILTROS_INICIAIS);
  const { dados, erro, aCarregar, recarregar } = useApi<ListaProdutos>(urlListaProdutos(filtros));

  const [painel, setPainel] = useState<Painel>({ chave: 0, produto: null });
  const [aRemover, setARemover] = useState<Produto | null>(null);
  const acao = useEnvio(); // publicar e remover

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
  function mudarFiltro(campo: "categoria" | "estado" | "ordem", valor: string) {
    setFiltros((atual) => ({ ...atual, [campo]: valor, pagina: 1 }));
  }

  function limparFiltros() {
    setPesquisa("");
    setFiltros(FILTROS_INICIAIS);
  }

  function abrir(produto: Produto | null) {
    setPainel((atual) => ({ chave: atual.chave + 1, produto }));
  }

  async function publicar(produto: Produto) {
    await acao.enviar(async () => {
      await mudarPublicacaoProduto(produto._id, !produto.publicado);
      recarregar();
      return produto.publicado ? `“${produto.nome}” voltou a rascunho.` : `“${produto.nome}” publicado na loja.`;
    });
  }

  async function confirmarRemocao() {
    if (!aRemover) return;
    const produto = aRemover;

    await acao.enviar(async () => {
      await removerProduto(produto._id);
      // Se o produto removido estava aberto no formulário, o painel volta a "Novo produto"
      if (painel.produto?._id === produto._id) abrir(null);
      recarregar();
      return `Produto “${produto.nome}” removido.`;
    });
    setARemover(null);
  }

  const temFiltros = filtros.pesquisa || filtros.categoria || filtros.estado;

  return (
    <section className="pagina">
      <div className="linha entre">
        <h1>Produtos</h1>
        <button type="button" className="botao pequeno" onClick={() => abrir(null)}>
          Novo produto
        </button>
      </div>

      <Mensagem tipo="erro" texto={acao.erro} />
      <Mensagem tipo="sucesso" texto={acao.sucesso} />

      <div className="lista-grelha">
        <div className="lista-principal">
          <div className="filtros">
            <div className="campo ocupa">
              <label htmlFor="produtos-pesquisa">Pesquisar</label>
              <input
                id="produtos-pesquisa"
                className="entrada"
                type="search"
                placeholder="Palavra do nome ou da descrição"
                maxLength={100}
                value={pesquisa}
                onChange={(e) => setPesquisa(e.target.value)}
              />
            </div>
            <div className="campo">
              <label htmlFor="produtos-categoria">Filtrar por categoria</label>
              <select
                id="produtos-categoria"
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
              <label htmlFor="produtos-estado">Estado</label>
              <select
                id="produtos-estado"
                className="entrada"
                value={filtros.estado}
                onChange={(e) => mudarFiltro("estado", e.target.value)}
              >
                <option value="">Todos</option>
                <option value="true">Publicados</option>
                <option value="false">Rascunhos</option>
              </select>
            </div>
            <div className="campo">
              <label htmlFor="produtos-ordem">Ordenar por</label>
              <select
                id="produtos-ordem"
                className="entrada"
                value={filtros.ordem}
                onChange={(e) => mudarFiltro("ordem", e.target.value)}
              >
                <option value="stock">Stock: menor primeiro</option>
                <option value="preco">Preço: menor primeiro</option>
                <option value="-preco">Preço: maior primeiro</option>
                <option value="nome">Nome (A-Z)</option>
                <option value="-updatedAt">Alterados recentemente</option>
              </select>
            </div>
          </div>

          {aRemover && (
            <Confirmar
              titulo={`Remover o produto “${aRemover.nome}”?`}
              texto="O produto é apagado de vez. Para só o tirar da loja, basta despublicar."
              textoBotao="Sim, remover"
              aEnviar={acao.aEnviar}
              aoConfirmar={confirmarRemocao}
              aoCancelar={() => setARemover(null)}
            />
          )}

          {aCarregar && <Carregando />}
          {erro && <Mensagem tipo="erro" texto={erro} aoTentarOutraVez={recarregar} />}

          {dados && dados.produtos.length === 0 && (
            <div className="linha">
              <p className="mut">{temFiltros ? "Nenhum produto encontrado." : "Ainda não há produtos."}</p>
              {temFiltros && (
                <button type="button" className="chip" onClick={limparFiltros}>
                  Limpar filtros
                </button>
              )}
            </div>
          )}

          {dados && dados.produtos.length > 0 && (
            <>
              <div className="tabela-caixa">
                <table className="tabela">
                  <caption className="so-leitor">Produtos da loja</caption>
                  <thead>
                    <tr>
                      <th scope="col">Imagem</th>
                      <th scope="col">Nome</th>
                      <th scope="col">Categoria</th>
                      <th scope="col">Preço</th>
                      <th scope="col">Stock</th>
                      <th scope="col">Estado</th>
                      <th scope="col">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dados.produtos.map((produto) => (
                      <tr key={produto._id}>
                        <td>
                          <Miniatura url={produto.imagem?.url} />
                        </td>
                        <td>{produto.nome}</td>
                        <td>{NOMES_CATEGORIAS_PRODUTO[produto.categoria]}</td>
                        <td className="preco">{textoPreco(produto.preco)}</td>
                        <td>
                          {produto.stock > STOCK_BAIXO ? (
                            produto.stock
                          ) : (
                            <span className="etiqueta alerta">{produto.stock === 0 ? "Esgotado" : produto.stock}</span>
                          )}
                        </td>
                        <td>
                          <span className={produto.publicado ? "etiqueta ok" : "etiqueta"}>
                            {produto.publicado ? "Publicado" : "Rascunho"}
                          </span>
                        </td>
                        <td>
                          <div className="acoes">
                            <button
                              type="button"
                              className="chip"
                              aria-label={`Editar ${produto.nome}`}
                              onClick={() => abrir(produto)}
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              className="chip"
                              aria-label={`${produto.publicado ? "Despublicar" : "Publicar"} ${produto.nome}`}
                              disabled={acao.aEnviar}
                              onClick={() => publicar(produto)}
                            >
                              {produto.publicado ? "Despublicar" : "Publicar"}
                            </button>
                            <button
                              type="button"
                              className="chip"
                              aria-label={`Remover ${produto.nome}`}
                              onClick={() => setARemover(produto)}
                            >
                              Remover
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mut">
                A mostrar {(dados.pagina - 1) * dados.limite + 1}–
                {(dados.pagina - 1) * dados.limite + dados.produtos.length} de {dados.total}{" "}
                {dados.total === 1 ? "produto" : "produtos"}
              </p>
              <Paginacao
                pagina={dados.pagina}
                totalPaginas={dados.totalPaginas}
                aoMudar={(pagina) => setFiltros((atual) => ({ ...atual, pagina }))}
              />
            </>
          )}
        </div>

        <FormProduto
          key={painel.chave}
          produto={painel.produto}
          focar={painel.chave > 0}
          aoGuardar={recarregar}
          aoFechar={() => abrir(null)}
        />
      </div>
    </section>
  );
}