import { defineConfig } from "vitest/config";

//Define a configuração do Vitest para testes unitários e de integração.

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    setupFiles: ["tests/setup.ts"],
    hookTimeout: 120000, // a 1.ª vez descarrega o MongoDB
    testTimeout: 15000,  // o bcrypt é lento quando os ficheiros correm em paralelo
    env: {
      NODE_ENV: "test",
      JWT_SECRET: "segredo-so-para-testes",
      MONGODB_URI: "mongodb://nao-usado-nos-testes",
      UPLOADS_DIR: "tests/uploads-tmp", // os testes não escrevem em uploads/
    },
  },
});