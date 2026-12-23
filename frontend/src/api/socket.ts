import { io } from "socket.io-client";

// Ligação em tempo real (Socket.io): uma só para toda a app.
// Usa o mesmo endereço da app, por isso o browser envia os cookies da sessão.
// autoConnect: false → só liga quando houver visita ou sessão (hook useLigacao).
export const socket = io({ autoConnect: false });