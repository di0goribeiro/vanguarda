import { useCarrinho } from "../hooks/useCarrinho";
import type { Produto } from "../types/produto";

interface Props {
  produto: Produto;
  texto: string; // "+" nos cartões da loja, "Adicionar ao carrinho" na página do produto
}

// Botão que junta 1 unidade ao carrinho. Ao lado diz quantas já lá estão.
export default function BotaoAdicionar({ produto, texto }: Props) {
  const { itens, adicionar } = useCarrinho();
  const quantidade = itens.find((item) => item.produto._id === produto._id)?.quantidade ?? 0;

  return (
    <div className="adicionar">
      <button
        type="button"
        className="botao"
        aria-label={`Adicionar ${produto.nome} ao carrinho`}
        disabled={quantidade >= produto.stock}
        onClick={() => adicionar(produto)}
      >
        {texto}
      </button>
      {/* role="status": os leitores de ecrã dizem o número novo depois de adicionar */}
      <span className="mut" role="status">
        {quantidade > 0 && `${quantidade} no carrinho`}
      </span>
    </div>
  );
}