import { Link } from "react-router";
import Miniatura from "../../components/Miniatura";
import { useCarrinho } from "../../hooks/useCarrinho";
import { textoPreco } from "../../types/produto";
import { contarArtigos, textoArtigos, totalDoCarrinho, totalDoItem } from "../../types/carrinho";

// Carrinho da loja (/guia/carrinho): mudar quantidades, remover e ver o total.
export default function Carrinho() {
  const { itens, mudarQuantidade, remover } = useCarrinho();

  if (itens.length === 0) {
    return (
      <section className="pagina guia-carrinho">
        <h1>Carrinho</h1>
        <p className="mut" role="status">
          O carrinho está vazio.
        </p>
        <Link className="botao" to="/guia/loja">
          Ver a loja
        </Link>
      </section>
    );
  }

  const total = textoPreco(totalDoCarrinho(itens));

  return (
    <section className="pagina guia-carrinho">
      <Link className="voltar" to="/guia/loja">
        ← Loja
      </Link>
      <h1>Carrinho</h1>

      <div className="carrinho-grelha">
        <ul className="carrinho-itens">
          {itens.map((item) => {
            const { produto, quantidade } = item;
            return (
              <li key={produto._id} className="cartao carrinho-item">
                <Miniatura url={produto.imagem?.url} />

                <div className="carrinho-dados">
                  <Link to={`/guia/loja/${encodeURIComponent(produto._id)}`}>{produto.nome}</Link>
                  <span className="mut">{textoPreco(produto.preco)} / un.</span>
                  <div className="quantidade">
                    <button
                      type="button"
                      className="botao-icone"
                      aria-label={`Diminuir quantidade de ${produto.nome}`}
                      disabled={quantidade <= 1}
                      onClick={() => mudarQuantidade(produto._id, quantidade - 1)}
                    >
                      −
                    </button>
                    <span role="status" aria-label={`Quantidade de ${produto.nome}`}>
                      {quantidade}
                    </span>
                    <button
                      type="button"
                      className="botao-icone"
                      aria-label={`Aumentar quantidade de ${produto.nome}`}
                      disabled={quantidade >= produto.stock}
                      onClick={() => mudarQuantidade(produto._id, quantidade + 1)}
                    >
                      +
                    </button>
                  </div>
                  {quantidade >= produto.stock && <span className="mut">Não há mais unidades em stock.</span>}
                </div>

                <div className="carrinho-lado">
                  <b>{textoPreco(totalDoItem(item))}</b>
                  <button
                    type="button"
                    className="chip"
                    aria-label={`Remover ${produto.nome}`}
                    onClick={() => remover(produto._id)}
                  >
                    Remover
                  </button>
                </div>
              </li>
            );
          })}
        </ul>

        <section className="cartao carrinho-resumo" aria-label="Resumo da compra">
          <div className="linha entre">
            <span className="mut">Subtotal ({textoArtigos(contarArtigos(itens))})</span>
            <span>{total}</span>
          </div>
          <div className="linha entre">
            <span className="mut">Entrega</span>
            <span>Levantamento no museu</span>
          </div>
          <div className="linha entre">
            <h2>Total</h2>
            <b className="carrinho-total">{total}</b>
          </div>
          <p className="mut">O preço e o stock são confirmados pelo servidor antes de criar a encomenda.</p>
          <Link className="botao largo" to="/guia/checkout">
            Continuar
          </Link>
        </section>
      </div>
    </section>
  );
}