import { defineConfig } from "vitest/config";

//Define a configuração do Vitest para testes unitários e de integração.

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    setupFiles: ["tests/setup.ts"],
    hookTimeout: 120000, // a 1.ª vez descarrega o MongoDB
    env: {
      NODE_ENV: "test",
      JWT_SECRET: "segredo-so-para-testes",
      MONGODB_URI: "mongodb://nao-usado-nos-testes",
    },
  },
});