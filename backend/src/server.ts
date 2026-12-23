import "dotenv/config";
import { createServer } from "node:http";
import app from "./app.js";
import connectDB from "./config/db.ts";
import { iniciarSockets } from "./sockets/index.js";

// No Render, a porta vem de process.env.PORT (Aula 11)
const PORT = Number(process.env.PORT) || 3000;

await connectDB();

// O Express e o Socket.io usam o mesmo servidor HTTP e a mesma porta.
const httpServer = createServer(app);
iniciarSockets(httpServer);

// 0.0.0.0: aceita ligações de fora do contentor (exigido pelo Render)
httpServer.listen(PORT, "0.0.0.0", () => {
  console.log(`Servidor na porta ${PORT}`);
});