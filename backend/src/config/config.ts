import "dotenv/config";
import path from "node:path";

function obrigatoria(nome: string): string {
  const valor = process.env[nome];
  if (!valor) {
    throw new Error(`Falta a variável ${nome} no .env`);
  }
  return valor;
}

const config = {
  db: obrigatoria("MONGODB_URI"),
  secret: obrigatoria("JWT_SECRET"),
  frontendUrl: obrigatoria("FRONTEND_URL"),
  sessaoSegundos: 2 * 60 * 60, // 2 horas
  saltRounds: 10,
  cookieNome: "token",
  pastaUploads: path.resolve(process.env.UPLOADS_DIR ?? path.join(import.meta.dirname, "../../uploads")),
  maxUploadMB: 5,
};

export default config;