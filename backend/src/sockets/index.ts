import type { Server as HttpServer } from "node:http";
import type { Request } from "express";
import { Server } from "socket.io";
import cookieParser from "cookie-parser";
import jwt from "jsonwebtoken";
import config from "../config/config.js";
import { contaDoToken } from "../middlewares/auth.js";
import { sessaoDoCookie } from "../middlewares/visitante.js";

let io: Server | undefined;

// Salas do Socket.io: cada ligação só recebe o que é enviado para as suas salas
export const SALA_STAFF = "staff";
export const SALA_GESTAO = "gestao"; // só Gestor e Administrador (avisos de encomendas)
export const salaSessao = (id: string): string => `sessao:${id}`;
const salaUser = (id: string): string => `user:${id}`;

export function iniciarSockets(httpServer: HttpServer): Server {
  io = new Server(httpServer, {
    cors: { origin: config.frontendUrl, credentials: true },
    serveClient: false, // o frontend usa o pacote socket.io-client
    maxHttpBufferSize: 100_000, // cada envio pode ter no máximo 100 KB
  });

  // Lê os cookies do pedido de ligação (o mesmo cookieParser do app.ts)
  io.engine.use(cookieParser());

  // Só deixa ligar quem tem sessão: conta do backoffice ou visita iniciada
  io.use(async (socket, next) => {
    try {
      const req = socket.request as Request;
      const token: unknown = req.cookies?.[config.cookieNome];
      const user = await contaDoToken(token);
      const sessao = await sessaoDoCookie(req);

      if (!user && !sessao) {
        next(new Error("Sessão em falta ou expirada."));
        return;
      }

      const salas: string[] = [];
      const validades: number[] = [];

      if (user) {
        salas.push(SALA_STAFF, salaUser(user.id));
        if (user.perfil !== "utilizador") salas.push(SALA_GESTAO);
        const { exp } = jwt.decode(token as string) as { exp: number };
        validades.push(exp * 1000); // o JWT guarda segundos
      }
      if (sessao) {
        salas.push(salaSessao(sessao.id));
        validades.push(sessao.expiraEm.getTime());
      }

      socket.data.salas = salas;
      socket.data.expiraEm = Math.min(...validades);
      next();
    } catch (err) {
      console.error(err);
      next(new Error("Erro interno do servidor"));
    }
  });

  io.on("connection", (socket) => {
    // É o servidor que escolhe as salas, nunca o cliente
    socket.join(socket.data.salas);

    // A ligação termina quando a sessão expira
    const temporizador = setTimeout(() => socket.disconnect(true), socket.data.expiraEm - Date.now());
    socket.on("disconnect", () => clearTimeout(temporizador));
  });

  return io;
}

// Termina as ligações de uma conta (logout, password nova, perfil mudado ou conta desativada)
export function desligarUser(id: string): void {
  io?.in(salaUser(id)).disconnectSockets(true);
}

// Envia um evento a quem estiver nas salas indicadas (quem está em duas só o recebe uma vez)
export function emitir(salas: string[], evento: string, dados: unknown): void {
  io?.to(salas).emit(evento, dados);
}