import { useState, type SubmitEvent } from "react";
import { Link } from "react-router";
import Campo from "../../components/Campo";
import Mensagem from "../../components/Mensagem";
import { criarEncomenda } from "../../api/encomendas";
import { useCarrinho } from "../../hooks/useCarrinho";
import { useEnvio } from "../../hooks/useEnvio";
import { useSessao } from "../../hooks/useSessao";
import { totalDoCarrinho, totalDoItem } from "../../types/carrinho";
import { numeroEncomenda, type Encomenda } from "../../types/encomenda";
import { textoPreco } from "../../types/produto";

// Checkout (/guia/checkout): nome e email → a API cria a encomenda pendente.
export default function Checkout() {
  const { itens } = useCarrinho();
  const { dados: visita, iniciar, recarregar } = useSessao();
  const { enviar, aEnviar, erro, erros } = useEnvio();
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [encomenda, setEncomenda] = useState<Encomenda | null>(null);
  const [precoMudou, setPrecoMudou] = useState(false);

  const totalCarrinho = totalDoCarrinho(itens);

  async function aoSubmeter(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();

    const criada = await enviar(async () => {
      // A encomenda fica ligada à visita. Quem ainda não a iniciou, inicia-a aqui.
      if (!visita) await iniciar();
      const nova = await criarEncomenda({
        nome,
        email,
        itens: itens.map((item) => ({ produto: item.produto._id, qtd: item.quantidade })),
      });
      setPrecoMudou(nova.total !== totalCarrinho);
      setEncomenda(nova);
    });

    // A visita pode ter expirado: volta a lê-la, para a próxima tentativa iniciar outra
    if (!criada) recarregar();
  }

  if (encomenda) return <EncomendaCriada encomenda={encomenda} precoMudou={precoMudou} />;

  if (itens.length === 0) {
    return (
      <section className="pagina guia-carrinho">
        <h1>Finalizar compra</h1>
        <p className="mut" role="status">
          O carrinho está vazio.
        </p>
        <Link className="botao" to="/guia/loja">
          Ver a loja
        </Link>
      </section>
    );
  }

  return (
    <section className="pagina guia-carrinho">
      <Link className="voltar" to="/guia/carrinho">
        ← Carrinho
      </Link>
      <h1>Finalizar compra</h1>
      <Passos atual={2} />

      <div className="carrinho-grelha">
        <form className="cartao formulario checkout-form" onSubmit={aoSubmeter} noValidate>
          <h2>Os teus dados</h2>
          <Campo
            rotulo="Nome"
            autoComplete="name"
            required
            maxLength={100}
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            erro={erros.nome}
          />
          <Campo
            rotulo="Email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            ajuda="O nome e o email só são usados nesta encomenda."
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            erro={erros.email}
          />
          <Mensagem tipo="erro" texto={erro} />
          <button type="submit" className="botao largo" disabled={aEnviar}>
            {aEnviar ? "A criar a encomenda…" : "Criar encomenda"}
          </button>
        </form>

        <section className="cartao carrinho-resumo" aria-label="Resumo da compra">
          <ul className="checkout-itens">
            {itens.map((item, i) => {
              // A API diz a linha com erro: "itens.0" (stock) ou "itens.0.qtd" (quantidade)
              const erroItem = erros[`itens.${i}`] ?? erros[`itens.${i}.qtd`];
              return (
                <li key={item.produto._id}>
                  <div className="linha entre">
                    <span>
                      {item.quantidade} × {item.produto.nome}
                    </span>
                    <span>{textoPreco(totalDoItem(item))}</span>
                  </div>
                  {erroItem && <span className="erro-campo">{erroItem}</span>}
                </li>
              );
            })}
          </ul>
          <div className="linha entre">
            <span className="mut">Entrega</span>
            <span>Levantamento no museu</span>
          </div>
          <div className="linha entre">
            <h2>Total</h2>
            <b className="carrinho-total">{textoPreco(totalCarrinho)}</b>
          </div>
        </section>
      </div>
    </section>
  );
}

// "1. Carrinho  2. Dados  3. Pagamento", com o passo atual destacado
function Passos({ atual }: { atual: number }) {
  return (
    <ol className="passos" aria-label="Passos da compra">
      {["Carrinho", "Dados", "Pagamento"].map((nome, i) => (
        <li key={nome} className={i + 1 === atual ? "etiqueta" : "mut"} aria-current={i + 1 === atual ? "step" : undefined}>
          {i + 1}. {nome}
        </li>
      ))}
    </ol>
  );
}

// Encomenda criada, com os preços da API. O pagamento entra aqui na T52.
function EncomendaCriada({ encomenda, precoMudou }: { encomenda: Encomenda; precoMudou: boolean }) {
  return (
    <section className="pagina guia-carrinho">
      <Link className="voltar" to="/guia/carrinho">
        ← Carrinho
      </Link>
      <h1>Finalizar compra</h1>
      <Passos atual={3} />

      <section className="cartao carrinho-resumo encomenda-criada" aria-label="Encomenda">
        <div className="linha entre">
          <h2 role="status">Encomenda n.º {numeroEncomenda(encomenda)} criada</h2>
          <span className="etiqueta">Pendente de pagamento</span>
        </div>
        {precoMudou && (
          <Mensagem tipo="aviso" texto="O preço de um produto mudou desde que o adicionaste. Este é o total atual." />
        )}
        <ul className="checkout-itens">
          {encomenda.itens.map((item) => (
            <li key={item.produto} className="linha entre">
              <span>
                {item.qtd} × {item.nome}
              </span>
              <span>{textoPreco(item.precoUnit)} / un.</span>
            </li>
          ))}
        </ul>
        <div className="linha entre">
          <h2>Total</h2>
          <b className="carrinho-total">{textoPreco(encomenda.total)}</b>
        </div>
        <p className="mut">
          Em nome de {encomenda.nome} ({encomenda.email}), para levantar no museu. Só fica confirmada depois do pagamento.
        </p>
      </section>
    </section>
  );
}