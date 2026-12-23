import type { Paginas } from "./listagem";

// Os dois lados do chat: o visitante e a equipa do museu
export type LadoChat = "visitante" | "staff";

// Uma mensagem, como a API a devolve e como chega no evento "mensagem" do Socket.io
export interface MensagemChat {
  _id: string;
  sessao: string; // id da visita (cada visita tem uma conversa)
  autorTipo: LadoChat;
  autor?: { _id: string; nome: string } | null; // só nas respostas da equipa
  texto: string;
  data: string;
  lidaPeloStaff: boolean;
  lidaPeloVisitante: boolean;
}

// Visita a que pertence a conversa (só a equipa a recebe)
export interface SessaoChat {
  _id: string;
  iniciadaEm: string;
  expiraEm: string;
}

// GET /api/mensagens/minhas (sem sessao) e GET /api/mensagens/conversas/:id
export interface DadosConversa {
  sessao?: SessaoChat;
  mensagens: MensagemChat[];
}

// Uma linha da lista de conversas do backoffice
export interface ResumoConversa {
  _id: string; // id da visita
  ultimaMensagem: string;
  ultimoAutorTipo: LadoChat;
  data: string;
  porLer: number;
}

export interface ListaConversas extends Paginas {
  conversas: ResumoConversa[];
}

// Tamanho máximo aceite pela API
export const TAMANHO_MAX_MENSAGEM = 1000;

// O visitante não tem conta: a equipa vê os 4 últimos caracteres da visita. 
export function nomeVisitante(idSessao: string): string {
  return `Visitante #${idSessao.slice(-4).toUpperCase()}`;
}

// Junta mensagens novas às que já estão no ecrã, sem repetir e por ordem de data.
// A mesma mensagem pode chegar duas vezes: na resposta da API e no evento do Socket.io.
export function juntarMensagens(atuais: MensagemChat[], novas: MensagemChat[]): MensagemChat[] {
  const semRepetidas = atuais.filter((atual) => !novas.some((nova) => nova._id === atual._id));
  return [...semRepetidas, ...novas].sort((a, b) => a.data.localeCompare(b.data));
}

// Ainda falta ler? Cada lado só lê as mensagens do outro.
export function estaPorLer(mensagem: MensagemChat, lado: LadoChat): boolean {
  return lado === "staff" ? !mensagem.lidaPeloStaff : !mensagem.lidaPeloVisitante;
}

// Ex.: "14:58"
export function textoHora(data: string): string {
  return new Date(data).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" });
}

// "Hoje", "Ontem" ou a data, ex.: "18/12/2026"
export function textoDia(data: string): string {
  const dia = new Date(data).toLocaleDateString("pt-PT");
  const ontem = new Date();
  ontem.setDate(ontem.getDate() - 1);

  if (dia === new Date().toLocaleDateString("pt-PT")) return "Hoje";
  if (dia === ontem.toLocaleDateString("pt-PT")) return "Ontem";
  return dia;
}

// Depois de a visita terminar, a API já não aceita respostas
export function visitaTerminou(sessao: SessaoChat): boolean {
  return new Date(sessao.expiraEm) <= new Date();
}