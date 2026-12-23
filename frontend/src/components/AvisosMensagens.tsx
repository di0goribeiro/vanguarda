import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import { socket } from "../api/socket";
import { useLigacao } from "../hooks/useLigacao";
import { numeroEncomenda, type EncomendaNova, type EncomendaPronta } from "../types/encomenda";
import { nomeVisitante, type LadoChat, type MensagemChat } from "../types/mensagem";
import { textoPreco } from "../types/produto";

// Um toast: aviso que aparece no canto e desaparece sozinho
interface Aviso {
  id: string;
  titulo: string;
  texto: string;
  para: string; // página que o botão "Abrir" mostra
  chat: boolean; // true = mensagem do chat, false = encomenda
}

const DURACAO = 8000; // 8 segundos no ecrã

interface Props {
  lado: LadoChat;
  quem: string | undefined; // visitante: id da visita; equipa: id da conta
}

// Liga ao Socket.io e mostra os toasts das mensagens do chat e das encomendas.
// Está nos dois layouts, por isso funciona em todas as páginas.
export default function AvisosMensagens({ lado, quem }: Props) {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const { pathname } = useLocation();
  useLigacao(quem);

  useEffect(() => {
    function mostrar(novo: Aviso) {
      // Chat: um toast por conversa, o mais recente fica no lugar do anterior.
      // Encomendas: um toast por cada uma.
      setAvisos((atuais) => [...atuais.filter((aviso) => !novo.chat || aviso.para !== novo.para), novo]);
      setTimeout(() => fechar(novo.id), DURACAO);
    }

    function aoReceber(mensagem: MensagemChat) {
      if (mensagem.autorTipo === lado) return; // foi o meu lado que a enviou
      // Um membro da equipa com o guia aberto também recebe as conversas dos outros visitantes
      if (lado === "visitante" && mensagem.sessao !== quem) return;

      mostrar({
        id: mensagem._id,
        titulo: lado === "staff" ? nomeVisitante(mensagem.sessao) : "Nova mensagem da equipa",
        texto: mensagem.texto,
        para: lado === "staff" ? `/backoffice/chat/${mensagem.sessao}` : "/guia/chat",
        chat: true,
      });
    }

    // A API só envia este evento ao Gestor e ao Administrador
    function aoReceberNova(encomenda: EncomendaNova) {
      if (lado !== "staff") return; // no guia não interessa, mesmo a um Gestor com sessão
      mostrar({
        id: encomenda._id,
        titulo: `Nova encomenda n.º ${numeroEncomenda(encomenda)}`,
        texto: `${encomenda.nome} · ${textoPreco(encomenda.total)}`,
        para: "/backoffice/encomendas",
        chat: false,
      });
    }

    // A API só envia este evento à visita que fez a encomenda
    function aoFicarPronta(encomenda: EncomendaPronta) {
      if (lado !== "visitante") return;
      mostrar({
        id: encomenda._id,
        titulo: `Encomenda n.º ${numeroEncomenda(encomenda)} pronta`,
        texto: "Levanta na receção do museu.",
        para: "/guia/encomendas",
        chat: false,
      });
    }

    socket.on("mensagem", aoReceber);
    socket.on("encomenda-nova", aoReceberNova);
    socket.on("encomenda-pronta", aoFicarPronta);
    return () => {
      socket.off("mensagem", aoReceber);
      socket.off("encomenda-nova", aoReceberNova);
      socket.off("encomenda-pronta", aoFicarPronta);
    };
  }, [lado, quem]);

  function fechar(id: string) {
    setAvisos((atuais) => atuais.filter((aviso) => aviso.id !== id));
  }

  // Com a conversa aberta o aviso não faz falta (a mensagem já está à vista): tira-o da lista
  // As encomendas mostram sempre o toast, também na página das encomendas.
  if (avisos.some((aviso) => aviso.chat && aviso.para === pathname)) {
    setAvisos(avisos.filter((aviso) => !aviso.chat || aviso.para !== pathname));
  }

  return (
    <div className="toasts" aria-live="polite">
      {/* No máximo 3, para não tapar o ecrã */}
      {avisos.slice(-3).map((aviso) => (
        <div key={aviso.id} className="toast">
          <p>
            <b>{aviso.titulo}</b>
            <span>{aviso.texto}</span>
          </p>
          <Link to={aviso.para} onClick={() => fechar(aviso.id)}>
            Abrir
          </Link>
          <button type="button" aria-label="Fechar aviso" onClick={() => fechar(aviso.id)}>
            ×
          </button>
        </div>
      ))}
    </div>
  );
}