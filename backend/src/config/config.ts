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
  frontendUrl: obrigatoria("FRONTEND_URL"),
  sessaoSegundos: 2 * 60 * 60, // 2 horas
  saltRounds: 10,
  cookieNome: "token",
  // Sessão de visitante (sem conta): cookie próprio, válido 12 horas
  cookieVisitante: "visita",
  sessaoVisitanteSegundos: 12 * 60 * 60,
  qrLoginSegundos: 60, // validade do QR Code de login
  maxUploadMB: 5,
  // Quantos proxies estão à frente da API. No PC = 0; no Render com a Vercel à frente, ver o guia de deploy.
  trustProxy: Number.parseInt(process.env.TRUST_PROXY ?? "0", 10) || 0,
};

export default config;