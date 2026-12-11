import { useEffect, useState } from "react";
import { api, mensagemDeErro } from "../api/cliente";

// Resultado do último pedido que terminou
interface Resultado<T> {
  chave: string; // url + nº do pedido, para saber a que pedido pertence
  dados: T | null;
  erro: string;
}

// Lê dados da API (GET) quando a página abre ou quando o url muda.
// Devolve os dados, se está a carregar, o erro para mostrar e uma função para tentar outra vez.
export function useApi<T>(url: string) {
  const [versao, setVersao] = useState(0);
  const [resultado, setResultado] = useState<Resultado<T> | null>(null);
  const chave = `${url}#${versao}`;

  useEffect(() => {
    // Se a página fechar ou o url mudar, o pedido antigo é cancelado
    const controlo = new AbortController();

    api
      .get<T>(url, { signal: controlo.signal })
      .then((dados) => setResultado({ chave, dados, erro: "" }))
      .catch((err) => {
        if (!controlo.signal.aborted) setResultado({ chave, dados: null, erro: mensagemDeErro(err) });
      });

    return () => controlo.abort();
  }, [url, chave]);

  // Enquanto o resultado não for deste pedido, está a carregar
  const aCarregar = resultado?.chave !== chave;

  return {
    dados: aCarregar ? null : (resultado?.dados ?? null),
    erro: aCarregar ? "" : (resultado?.erro ?? ""),
    aCarregar,
    recarregar: () => setVersao((v) => v + 1),
  };
}