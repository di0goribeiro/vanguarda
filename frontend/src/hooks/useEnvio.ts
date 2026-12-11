import { useState } from "react";
import { errosPorCampo, mensagemDeErro } from "../api/cliente";

// Estado de um formulário que envia dados à API (POST, PUT, PATCH, DELETE):
// "a enviar", erro geral, erros por campo e mensagem de sucesso.
export function useEnvio() {
  const [aEnviar, setAEnviar] = useState(false);
  const [erro, setErro] = useState("");
  const [erros, setErros] = useState<Record<string, string>>({});
  const [sucesso, setSucesso] = useState("");

  // Corre a ação. Se ela devolver um texto, é a mensagem de sucesso.
  // Devolve true se correu bem e false se a API recusou.
  async function enviar(acao: () => Promise<string | void>): Promise<boolean> {
    setAEnviar(true);
    setErro("");
    setErros({});
    setSucesso("");
    try {
      const mensagem = await acao();
      if (mensagem) setSucesso(mensagem);
      return true;
    } catch (err) {
      setErro(mensagemDeErro(err));
      setErros(errosPorCampo(err));
      return false;
    } finally {
      setAEnviar(false);
    }
  }

  // Erro de um campo encontrado no próprio formulário (ex.: passwords diferentes)
  function mostrarErroCampo(campo: string, mensagem: string) {
    setErro("");
    setSucesso("");
    setErros({ [campo]: mensagem });
  }

  return { enviar, aEnviar, erro, erros, sucesso, mostrarErroCampo };
}