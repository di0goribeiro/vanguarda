import swaggerJsdoc from "swagger-jsdoc";

const specs = swaggerJsdoc({
  definition: {
    openapi: "3.0.0",
    info: { title: "API Vanguarda", version: "1.0.0" },
  },
  apis: ["./src/routes/*.js"],
});

export default specs;