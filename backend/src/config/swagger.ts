import swaggerJsdoc from "swagger-jsdoc";

const specs = swaggerJsdoc({
  definition: {
    openapi: "3.0.0",
    info: { title: "API Vanguarda", version: "1.0.0" },
    components: {
      securitySchemes: {
        cookieAuth: {
          type: "apiKey",
          in: "cookie",
          name: "token",
        },
        // Sessão de visitante (POST /api/sessoes)
        visitaAuth: {
          type: "apiKey",
          in: "cookie",
          name: "visita",
        },
      },
      // Parâmetros comuns das listagens
      parameters: {
        page: {
          in: "query",
          name: "page",
          schema: { type: "integer", minimum: 1, default: 1 },
          description: "Página",
        },
        limit: {
          in: "query",
          name: "limit",
          schema: { type: "integer", minimum: 1, maximum: 50, default: 10 },
          description: "Resultados por página",
        },
        q: {
          in: "query",
          name: "q",
          schema: { type: "string", maxLength: 100 },
          description: "Pesquisa",
        },
        publicado: {
          in: "query",
          name: "publicado",
          schema: { type: "string", enum: ["true", "false"] },
          description:
            "Estado (só com sessão; o visitante vê sempre só os publicados)",
        },
      },
    },
  },
  apis: ["./src/routes/*.ts", "./src/app.ts"],
});

export default specs;
