import { vi } from "vitest";
import type { MensagemChat } from "../src/types/mensagem";

// Socket.io falso: os testes não abrem ligações a sério.
// O setup.ts usa-o no lugar de src/api/socket.ts em todos os testes.
type Funcao = (dados?: unknown) => void;
const ouvintes = new Map<string, Set<Funcao>>();

export const socketFalso = {
  connect: vi.fn(),
  disconnect: vi.fn(),
  on(evento: string, funcao: Funcao) {
    if (!ouvintes.has(evento)) ouvintes.set(evento, new Set());
    ouvintes.get(evento)!.add(funcao);
  },
  off(evento: string, funcao: Funcao) {
    ouvintes.get(evento)?.delete(funcao);
  },
};

// Faz de conta que o servidor enviou um evento
export function receberEvento(evento: string, dados?: unknown) {
  [...(ouvintes.get(evento) ?? [])].forEach((funcao) => funcao(dados));
}

export function receberMensagem(mensagem: MensagemChat) {
  receberEvento("mensagem", mensagem);
}