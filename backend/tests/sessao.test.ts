import { describe, it, expect } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import app from "../src/app.js";
import config from "../src/config/config.js";
import User from "../src/models/User.js";
import { criarUser, fazerLogin } from "./helpers.js";

describe("Sessão (401)", () => {
  it("com sessão válida: 200", async () => {
    await criarUser("ana");
    const cookie = await fazerLogin("ana");

    const res = await request(app).get("/api/me").set("Cookie", cookie);

    expect(res.status).toBe(200);
  });

  it("sem cookie: 401", async () => {
    const res = await request(app).get("/api/me");

    expect(res.status).toBe(401);
    expect(res.body.erro).toBe("Sessão em falta. Faz login.");
  });

  it("token assinado com outro segredo: 401", async () => {
    const user = await criarUser("ana");
    const falso = jwt.sign({ id: user.id, tokenVersion: 0 }, "segredo-errado");

    const res = await request(app).get("/api/me").set("Cookie", `token=${falso}`);

    expect(res.status).toBe(401);
  });

  it("token expirado: 401", async () => {
    const user = await criarUser("ana");
    const expirado = jwt.sign(
      { id: user.id, tokenVersion: 0, exp: Math.floor(Date.now() / 1000) - 60 },
      config.secret
    );

    const res = await request(app).get("/api/me").set("Cookie", `token=${expirado}`);

    expect(res.status).toBe(401);
  });

  it("token antigo depois do logout: 401", async () => {
    await criarUser("ana");
    const cookie = await fazerLogin("ana");

    await request(app).post("/api/auth/logout").set("Cookie", cookie);
    const res = await request(app).get("/api/me").set("Cookie", cookie);

    expect(res.status).toBe(401);
  });

  it("conta desativada depois do login: 401", async () => {
    const user = await criarUser("ana");
    const cookie = await fazerLogin("ana");

    await User.findByIdAndUpdate(user.id, { estado: "desativada" });
    const res = await request(app).get("/api/me").set("Cookie", cookie);

    expect(res.status).toBe(401);
  });
});