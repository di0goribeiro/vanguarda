import { useEffect } from "react";
import { Link } from "react-router";
import Carregando from "../../components/Carregando";
import Mensagem from "../../components/Mensagem";
import { useApi } from "../../hooks/useApi";
import { URL_MINHAS_ENCOMENDAS } from "../../api/encomendas";
import { socket } from "../../api/socket";
import { textoArtigos } from "../../types/carrinho";
import { NOMES_ESTADOS, numeroEncomenda, type Encomenda, type EstadoEncomenda } from "../../types/encomenda";
import { textoPreco } from "../../types/produto";

// Os passos de uma encomenda paga, por ordem
const PASSOS: { estado: EstadoEncomenda; texto: string }[] = [
  { estado: "confirmada", texto: "Confirmada" },
  { estado: "pronta", texto: "Pronta" },
  { estado: "entregue", texto: "Entregue" },
];

// O que o visitante tem de fazer em cada estado
const AJUDAS: Record<EstadoEncomenda, string> = {
  pendente: "Falta o pagamento. Volta ao carrinho para concluir a compra.",
  confirmada: "Estamos a preparar a encomenda.",
  pronta: "Levanta na receção do museu com o número da encomenda.",
  entregue: "Encomenda levantada. Obrigado!",
};

// Ex.: "23/12/26, 15:10"
function textoData(data: string): string {
  return new Date(data).toLocaleString("pt-PT", { dateStyle: "short", timeStyle: "short" });
}

// As minhas encomendas (/guia/encomendas). A API só devolve as da visita deste visitante.
export default function MinhasEncomendas() {
  const { dados, erro, status, aCarregar, recarregar } = useApi<{ encomendas: Encomenda[] }>(
    URL_MINHAS_ENCOMENDAS,
    false,
  );
  const encomendas = dados?.encomendas ?? [];
  const semVisita = status === 401; // ainda não a iniciou, ou já expirou

  // Quando uma encomenda fica pronta, a lista atualiza-se sozinha
  useEffect(() => {
    socket.on("encomenda-pronta", recarregar);
    return () => {
      socket.off("encomenda-pronta", recarregar);
    };
  }, [recarregar]);
  
  if (aCarregar) return <Carregando />;

  return (
    <section className="pagina guia-encomendas">
      <Link className="voltar" to="/guia/loja">
        ← Loja
      </Link>
      <div className="linha entre">
        <h1>As minhas encomendas</h1>
        {encomendas.length > 0 && (
          <button type="button" className="chip" onClick={recarregar}>
            Atualizar
          </button>
        )}
      </div>

      {semVisita && (
        <p className="mut">Não tens nenhuma visita a decorrer. Aqui só aparecem as encomendas feitas na visita atual.</p>
      )}
      {erro && !semVisita && <Mensagem tipo="erro" texto={erro} aoTentarOutraVez={recarregar} />}
      {dados && (
        <p className="mut">
          {encomendas.length === 0 ? "Ainda não fizeste nenhuma encomenda nesta visita." : "Encomendas feitas nesta visita."}
        </p>
      )}

      {(semVisita || (dados && encomendas.length === 0)) && (
        <Link className="botao" to="/guia/loja">
          Ver a loja
        </Link>
      )}

      <ul className="minhas-encomendas">
        {encomendas.map((encomenda) => (
          <CartaoEncomenda key={encomenda._id} encomenda={encomenda} />
        ))}
      </ul>
    </section>
  );
}

function CartaoEncomenda({ encomenda }: { encomenda: Encomenda }) {
  const { estado, itens } = encomenda;
  const artigos = itens.reduce((soma, item) => soma + item.qtd, 0);
  const passoAtual = PASSOS.findIndex((passo) => passo.estado === estado); // -1 = por pagar

  return (
    <li className="cartao minha-encomenda">
      <div className="linha entre">
        <h2>N.º {numeroEncomenda(encomenda)}</h2>
        <span className={estado === "pronta" ? "etiqueta ok" : "etiqueta"}>{NOMES_ESTADOS[estado]}</span>
      </div>
      <p className="mut">
        {textoData(encomenda.criadaEm)} · {textoArtigos(artigos)} · {textoPreco(encomenda.total)}
      </p>
      <p>{itens.map((item) => `${item.qtd} × ${item.nome}`).join(", ")}</p>

      {estado !== "pendente" && (
        <ol className="passos-encomenda" aria-label="Estado da encomenda">
          {PASSOS.map((passo, i) => (
            <li
              key={passo.estado}
              className={i <= passoAtual ? "feito" : "mut"}
              aria-current={i === passoAtual ? "step" : undefined}
            >
              {passo.texto}
            </li>
          ))}
        </ol>
      )}

      <p>{AJUDAS[estado]}</p>
      {estado === "pendente" && <Link to="/guia/carrinho">Ir para o carrinho</Link>}
    </li>
  );
}