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
      },
    },
  },
  apis: ["./src/routes/*.js", "./src/app.js"],
});

export default specs;