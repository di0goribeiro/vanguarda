import { useCallback, useEffect, useState } from "react";
import { Link, NavLink, useParams } from "react-router";
import Carregando from "../../components/Carregando";
import Conversa from "../../components/Conversa";
import Mensagem from "../../components/Mensagem";
import Paginacao from "../../components/Paginacao";
import { mensagemDeErro } from "../../api/cliente";
import { lerConversas } from "../../api/mensagens";
import { socket } from "../../api/socket";
import { nomeVisitante, textoDia, textoHora, type ListaConversas } from "../../types/mensagem";

// Chat da equipa: /backoffice/chat (lista) e /backoffice/chat/:id (conversa aberta).
// No PC as duas partes ficam lado a lado; no telemóvel vê-se uma de cada vez.
export default function Chat() {
  const { id } = useParams();
  const [pagina, setPagina] = useState(1);
  const [versao, setVersao] = useState(0); // muda quando se lê uma conversa, para atualizar a lista

  const atualizarLista = useCallback(() => setVersao((v) => v + 1), []);

  return (
    <div className={id ? "chat-grelha com-conversa" : "chat-grelha"}>
      <section className="pagina chat-lista">
        <h1>Conversas</h1>
        {/* key: ao mudar de página começa de novo */}
        <Conversas key={pagina} pagina={pagina} versao={versao} aberta={id} aoMudarPagina={setPagina} />
      </section>

      <section className="cartao chat-aberta" aria-label="Conversa">
        {id ? (
          <>
            <Link className="voltar so-telemovel" to="/backoffice/chat">
              ← Conversas
            </Link>
            <Conversa key={id} lado="staff" idSessao={id} aoLer={atualizarLista} />
          </>
        ) : (
          <p className="mut centro">Escolhe uma conversa para a abrir.</p>
        )}
      </section>
    </div>
  );
}

interface PropsConversas {
  pagina: number;
  versao: number;
  aberta: string | undefined; // id da conversa aberta
  aoMudarPagina: (pagina: number) => void;
}

// Lista das conversas. Atualiza-se sozinha quando chega uma mensagem.
function Conversas({ pagina, versao, aberta, aoMudarPagina }: PropsConversas) {
  const [dados, setDados] = useState<ListaConversas | null>(null);
  const [erro, setErro] = useState("");

  const carregar = useCallback(
    () =>
      lerConversas(pagina)
        .then((lista) => {
          setDados(lista);
          setErro("");
        })
        .catch((err) => setErro(mensagemDeErro(err))),
    [pagina],
  );

  useEffect(() => {
    carregar();
  }, [carregar, versao]);

  useEffect(() => {
    socket.on("mensagem", carregar);
    socket.on("connect", carregar); // ao voltar a ligar, vai buscar o que chegou entretanto
    return () => {
      socket.off("mensagem", carregar);
      socket.off("connect", carregar);
    };
  }, [carregar]);

  if (erro) return <Mensagem tipo="erro" texto={erro} aoTentarOutraVez={carregar} />;
  if (!dados) return <Carregando />;
  if (dados.conversas.length === 0) return <p className="mut">Ainda não há conversas.</p>;

  return (
    <>
      <ul className="conversas">
        {dados.conversas.map((conversa) => {
          const dia = textoDia(conversa.data);
          return (
            <li key={conversa._id}>
              <NavLink className="cartao" to={`/backoffice/chat/${conversa._id}`}>
                <span className="linha entre">
                  <b>{nomeVisitante(conversa._id)}</b>
                  <span className="mut">{dia === "Hoje" ? textoHora(conversa.data) : dia}</span>
                </span>
                <span className="linha entre conversas-ultima">
                  <span className="mut">
                    {conversa.ultimoAutorTipo === "staff" && "Equipa: "}
                    {conversa.ultimaMensagem}
                  </span>
                  {conversa.porLer > 0 && conversa._id !== aberta && (
                    <span className="por-ler">
                      {conversa.porLer}
                      <span className="so-leitor"> por ler</span>
                    </span>
                  )}
                </span>
              </NavLink>
            </li>
          );
        })}
      </ul>
      <Paginacao pagina={dados.pagina} totalPaginas={dados.totalPaginas} aoMudar={aoMudarPagina} />
    </>
  );
}

