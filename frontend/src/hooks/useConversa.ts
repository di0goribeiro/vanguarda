import { useCallback, useEffect, useState } from "react";
import { mensagemDeErro } from "../api/cliente";
import { enviarMensagem, lerConversa, marcarLidas } from "../api/mensagens";
import { socket } from "../api/socket";
import { estaPorLer, juntarMensagens, type LadoChat, type MensagemChat, type SessaoChat } from "../types/mensagem";

// Uma conversa do chat: lê o histórico, recebe as mensagens novas e marca-as como lidas.
// aoLer: avisa a página de que as mensagens foram lidas (tem de ser uma função com useCallback).
export function useConversa(lado: LadoChat, idSessao: string, aoLer?: () => void) {
  const [mensagens, setMensagens] = useState<MensagemChat[]>([]);
  const [sessao, setSessao] = useState<SessaoChat | null>(null);
  const [aCarregar, setACarregar] = useState(true);
  const [erro, setErro] = useState("");

  // Junta ao ecrã e, se houver mensagens do outro lado por ler, marca-as como lidas
  const receber = useCallback(
    (novas: MensagemChat[]) => {
      setMensagens((atuais) => juntarMensagens(atuais, novas));
      if (novas.some((mensagem) => estaPorLer(mensagem, lado))) {
        marcarLidas(lado, idSessao)
          .then(aoLer)
          .catch(() => {}); // ficam por ler até à próxima vez que a conversa abrir
      }
    },
    [lado, idSessao, aoLer],
  );

  const carregar = useCallback(
    () =>
      lerConversa(lado, idSessao)
        .then((dados) => {
          receber(dados.mensagens);
          setSessao(dados.sessao ?? null);
          setErro("");
        })
        .catch((err) => setErro(mensagemDeErro(err)))
        .finally(() => setACarregar(false)),
    [lado, idSessao, receber],
  );

  useEffect(() => {
    // A equipa recebe as mensagens de todas as visitas: só interessam as desta
    function aoReceber(mensagem: MensagemChat) {
      if (mensagem.sessao === idSessao) receber([mensagem]);
    }

    carregar();
    socket.on("mensagem", aoReceber);
    socket.on("connect", carregar); // ao voltar a ligar, vai buscar o que chegou entretanto

    return () => {
      socket.off("mensagem", aoReceber);
      socket.off("connect", carregar);
    };
  }, [idSessao, carregar, receber]);

  // Lança ErroApi se a API recusar
  async function enviar(texto: string) {
    const mensagem = await enviarMensagem(lado, idSessao, texto);
    receber([mensagem]);
  }

  return { mensagens, sessao, aCarregar, erro, carregar, enviar };
}