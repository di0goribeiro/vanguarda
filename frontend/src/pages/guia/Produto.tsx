import { useState } from "react";
import { Link, useParams } from "react-router";
import BotaoAdicionar from "../../components/BotaoAdicionar";
import Carregando from "../../components/Carregando";
import Mensagem from "../../components/Mensagem";
import { useApi } from "../../hooks/useApi";
import { urlProduto } from "../../api/produtos";
import { NOMES_CATEGORIAS_PRODUTO, STOCK_BAIXO, textoPreco, textoStock, type Produto as DadosDoProduto} from "../../types/produto";

// Página de um produto da loja (/guia/loja/:id)
export default function Produto() {
  const { id = "" } = useParams();
  const { dados, erro, status, aCarregar, recarregar } = useApi<{ produto: DadosDoProduto }>(urlProduto(id));
  const [imagemFalhou, setImagemFalhou] = useState(false); // ficheiro da imagem não existe

  if (aCarregar) return <Carregando />;

  // A API dá 404 ao visitante num rascunho. Ao Gestor com sessão devolve-o,
  // por isso a loja também o esconde.
  const produto = dados?.produto;

  if (status === 404 || (produto && !produto.publicado)) {
    return (
      <section className="pagina guia-produto">
        <h1>Produto não encontrado</h1>
        <p className="mut">Este produto não existe ou já não está à venda.</p>
        <Link className="botao" to="/guia/loja">
          Ver a loja
        </Link>
      </section>
    );
  }

  if (erro || !produto) {
    return (
      <section className="pagina">
        <h1>Produto</h1>
        <Mensagem tipo="erro" texto={erro} aoTentarOutraVez={recarregar} />
      </section>
    );
  }

  return (
    <section className="pagina guia-produto">
      <Link className="voltar" to="/guia/loja">
        ← Loja
      </Link>

      <article className="produto-grelha">
        {produto.imagem?.url && !imagemFalhou && (
          // Usa o estilo da imagem do Início (museu.css)
          <figure className="imagem-museu">
            <img src={produto.imagem.url} alt={`Imagem de ${produto.nome}`} onError={() => setImagemFalhou(true)} />
            {produto.imagem.creditos && <figcaption>Fonte: {produto.imagem.creditos}</figcaption>}
          </figure>
        )}

        <div className="produto-dados">
          <div className="linha">
            <span className="etiqueta">{NOMES_CATEGORIAS_PRODUTO[produto.categoria]}</span>
            <span className={produto.stock <= STOCK_BAIXO ? "etiqueta alerta" : "etiqueta ok"}>
              {textoStock(produto.stock)}
            </span>
          </div>
          <h1>{produto.nome}</h1>
          <p className="preco-produto">{textoPreco(produto.preco)}</p>
          <p className="descricao-produto">{produto.descricao}</p>
            <BotaoAdicionar produto={produto} texto="Adicionar ao carrinho" />
          <p className="mut">Levantamento na receção do museu.</p>
        </div>
      </article>
    </section>
  );
}