import { useCallback, useEffect, useState } from "react";
import { api, ErroApi, mensagemDeErro } from "../api/cliente";

// Resultado do último pedido que terminou
interface Resultado<T> {
  chave: string; // url + nº do pedido, para saber a que pedido pertence
  dados: T | null;
  erro: string;
  status: number; // código HTTP da resposta (0 = sem ligação ao servidor)
}

// Lê dados da API (GET) quando a página abre ou quando o url muda.
// Devolve os dados, se está a carregar, o erro para mostrar, o código HTTP
// (ex.: 404 = ainda não existe) e uma função para tentar outra vez.
// avisarSessao: false → um 401 é a visita que acabou, não a sessão do backoffice.
export function useApi<T>(url: string, avisarSessao = true) {
  const [versao, setVersao] = useState(0);
  const [resultado, setResultado] = useState<Resultado<T> | null>(null);
  const chave = `${url}#${versao}`;

  useEffect(() => {
    // Se a página fechar ou o url mudar, o pedido antigo é cancelado
    const controlo = new AbortController();

    api
      .get<T>(url, { signal: controlo.signal, avisarSessao })
      .then((dados) => setResultado({ chave, dados, erro: "", status: 200 }))
      .catch((err) => {
        if (controlo.signal.aborted) return;
        const status = err instanceof ErroApi ? err.status : 0;
        setResultado({ chave, dados: null, erro: mensagemDeErro(err), status });
      });

    return () => controlo.abort();
  }, [url, chave, avisarSessao]);

  // useCallback: a função é sempre a mesma, por isso pode ser usada dentro de um useEffect
  const recarregar = useCallback(() => setVersao((v) => v + 1), []);

  // Enquanto o resultado não for deste pedido, está a carregar
  const aCarregar = resultado?.chave !== chave;

  return {
    dados: aCarregar ? null : (resultado?.dados ?? null),
    erro: aCarregar ? "" : (resultado?.erro ?? ""),
    status: aCarregar ? 0 : (resultado?.status ?? 0),
    aCarregar,
    recarregar,
  };
}