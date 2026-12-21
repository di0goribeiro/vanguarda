import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app.js";

// Ficheiro à parte: o limite conta todos os pedidos deste ficheiro
describe("Limite para iniciar visitas (429)", () => {
  it("101.º pedido em 15 minutos: 429", async () => {
    for (let i = 1; i <= 100; i++) {
      const res = await request(app).post("/api/sessoes");
      expect(res.status).toBe(201);
    }

    const res = await request(app).post("/api/sessoes");

    expect(res.status).toBe(429);
    expect(res.body.erro).toBe("Demasiadas visitas iniciadas. Tenta daqui a 15 minutos.");
  });
});