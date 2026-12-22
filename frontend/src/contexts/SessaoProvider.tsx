import { useCallback, useEffect, useState, type ReactNode } from "react";
import { SessaoContext } from "./SessaoContext";
import type { DadosSatisfacao, DadosVisita, Distincao } from "../types/visita";
import { mensagemDeErro } from "../api/cliente";
import { enviarAvaliacao, enviarResposta, iniciarVisita, marcarPonto, verVisita } from "../api/visita";

// Guarda a visita (pontos vistos, respostas, pontuação, progresso e distinções).
// As contas são todas da API: aqui só se pede e se mostra.
export function SessaoProvider({ children }: { children: ReactNode }) {
  const [dados, setDados] = useState<DadosVisita | null>(null);
  const [aCarregar, setACarregar] = useState(true);
  const [erro, setErro] = useState("");

  const recarregar = useCallback(
    () =>
      verVisita()
        .then((visita) => {
          setDados(visita);
          setErro("");
        })
        .catch((err) => setErro(mensagemDeErro(err)))
        .finally(() => setACarregar(false)),
    [],
  );

  useEffect(() => {
    recarregar();
  }, [recarregar]);

  async function iniciar() {
    await iniciarVisita();
    await recarregar();
  }

  // Marcar ou responder. Quem chega pelo QR Code ainda não iniciou a visita: inicia-a primeiro.
  async function comVisita(acao: () => Promise<{ distincoes: Distincao[] }>) {
    try {
      if (!dados) await iniciarVisita();
      const resposta = await acao();
      return resposta.distincoes;
    } finally {
      // Também quando a API recusa: a visita pode ter expirado (401) ou já haver resposta (409)
      await recarregar();
    }
  }

  const marcarVisto = (idPonto: string) => comVisita(() => marcarPonto(idPonto));
  const responder = (idDesafio: string, opcao: number) => comVisita(() => enviarResposta(idDesafio, opcao));

  // Avaliar não inicia a visita: só se avalia uma visita que já começou
  async function avaliar(avaliacao: DadosSatisfacao) {
    try {
      await enviarAvaliacao(avaliacao);
    } finally {
      // Também se a API recusar: já havia avaliação (409) ou a visita expirou (401)
      await recarregar();
    }
  }

  return (
    <SessaoContext value={{ dados, aCarregar, erro, recarregar, iniciar, marcarVisto, responder, avaliar }}>
      {children}
    </SessaoContext>
  );
}