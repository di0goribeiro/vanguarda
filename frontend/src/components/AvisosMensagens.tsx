import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import { socket } from "../api/socket";
import { useLigacao } from "../hooks/useLigacao";
import { nomeVisitante, type LadoChat, type MensagemChat } from "../types/mensagem";

// Um toast: aviso que aparece no canto e desaparece sozinho
interface Aviso {
  id: string;
  titulo: string;
  texto: string;
  para: string; // página que o botão "Abrir" mostra
}

const DURACAO = 8000; // 8 segundos no ecrã

interface Props {
  lado: LadoChat;
  quem: string | undefined; // visitante: id da visita; equipa: id da conta
}

// Liga ao Socket.io e mostra um toast por cada conversa com mensagens novas.
// Está nos dois layouts, por isso funciona em todas as páginas.
export default function AvisosMensagens({ lado, quem }: Props) {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const { pathname } = useLocation();
  useLigacao(quem);

  useEffect(() => {
    function aoReceber(mensagem: MensagemChat) {
      if (mensagem.autorTipo === lado) return; // foi o meu lado que a enviou
      // Um membro da equipa com o guia aberto também recebe as conversas dos outros visitantes
      if (lado === "visitante" && mensagem.sessao !== quem) return;

      const novo: Aviso = {
        id: mensagem._id,
        titulo: lado === "staff" ? nomeVisitante(mensagem.sessao) : "Nova mensagem da equipa",
        texto: mensagem.texto,
        para: lado === "staff" ? `/backoffice/chat/${mensagem.sessao}` : "/guia/chat",
      };

      // Um toast por conversa: o mais recente fica no lugar do anterior
      setAvisos((atuais) => [...atuais.filter((aviso) => aviso.para !== novo.para), novo]);
      setTimeout(() => fechar(novo.id), DURACAO);
    }

    socket.on("mensagem", aoReceber);
    return () => {
      socket.off("mensagem", aoReceber);
    };
  }, [lado, quem]);

  function fechar(id: string) {
    setAvisos((atuais) => atuais.filter((aviso) => aviso.id !== id));
  }

  // Com a conversa aberta o aviso não faz falta (a mensagem já está à vista): tira-o da lista
  if (avisos.some((aviso) => aviso.para === pathname)) {
    setAvisos(avisos.filter((aviso) => aviso.para !== pathname));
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