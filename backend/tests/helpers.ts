import request from "supertest";
import app from "../src/app.js";
import User from "../src/models/User.js";
import type { IUser } from "../src/models/User.js";

export const PASSWORD = "Password123";

// Cria um utilizador na BD de testes
export async function criarUser(
  username: string,
  estado: IUser["estado"] = "ativa",
  perfil: IUser["perfil"] = "utilizador"
) {
  return User.create({
    nome: "Teste",
    username,
    email: `${username}@teste.pt`,
    password: PASSWORD,
    estado,
    perfil,
  });
}

// Faz login e devolve o cookie da sessão (ex.: "token=...")
export async function fazerLogin(username: string): Promise<string> {
  const res = await request(app)
    .post("/api/auth/login")
    .send({ username, password: PASSWORD });

  const cookies = res.headers["set-cookie"] as unknown as string[];
  return cookies[0].split(";")[0];
}