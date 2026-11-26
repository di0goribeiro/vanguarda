import "dotenv/config";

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
  expiresPassword: 86400, // 24 horas
  saltRounds: 10,
};

export default config;