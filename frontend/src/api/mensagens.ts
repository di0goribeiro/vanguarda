import type { DadosConversa, LadoChat, ListaConversas, MensagemChat } from "../types/mensagem";
import { api } from "./cliente";

// Pedidos do chat. As mensagens são enviadas pela API; o Socket.io só avisa que chegaram.

const URL_MENSAGENS = "/api/mensagens";

// O visitante só tem a sua conversa (a API sabe qual é pelo cookie). A equipa indica qual quer.
function urlConversa(lado: LadoChat, idSessao: string): string {
  return lado === "visitante" ? `${URL_MENSAGENS}/minhas` : `${URL_MENSAGENS}/conversas/${idSessao}`;
}

// Um 401 do visitante é a visita que acabou, não a sessão do backoffice
function opcoes(lado: LadoChat) {
  return { avisarSessao: lado === "staff" };
}

export function lerConversa(lado: LadoChat, idSessao: string) {
  return api.get<DadosConversa>(urlConversa(lado, idSessao), opcoes(lado));
}

export function marcarLidas(lado: LadoChat, idSessao: string) {
  return api.patch<unknown>(`${urlConversa(lado, idSessao)}/lidas`, undefined, opcoes(lado));
}

export async function enviarMensagem(lado: LadoChat, idSessao: string, texto: string): Promise<MensagemChat> {
  const url = lado === "visitante" ? URL_MENSAGENS : urlConversa(lado, idSessao);
  const resposta = await api.post<{ mensagem: MensagemChat }>(url, { texto }, opcoes(lado));
  return resposta.mensagem;
}

// Backoffice: uma linha por visitante, com a conversa mais recente primeiro
export function lerConversas(pagina: number) {
  return api.get<ListaConversas>(`${URL_MENSAGENS}/conversas?page=${pagina}`);
}