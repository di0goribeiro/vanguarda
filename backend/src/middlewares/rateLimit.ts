import rateLimit from "express-rate-limit";

// 5 tentativas falhadas por minuto; a 6.ª dá 429
export const loginLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,
  message: { erro: "Demasiadas tentativas. Tenta daqui a 1 minuto." },
});