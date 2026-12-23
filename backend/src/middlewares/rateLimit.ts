import rateLimit from "express-rate-limit";

// 5 tentativas falhadas por minuto; a 6.ª dá 429
export const loginLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,
  message: { erro: "Demasiadas tentativas. Tenta daqui a 1 minuto." },
});


// Iniciar visita: 100 por 15 minutos por IP (no museu muitos visitantes partilham o mesmo Wi-Fi)
export const sessaoLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  message: { erro: "Demasiadas visitas iniciadas. Tenta daqui a 15 minutos." },
});

// Chat: 20 mensagens por minuto por visita (usar depois do requireVisitante)
export const mensagemLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  keyGenerator: (req) => req.sessao?.id ?? "",
  message: { erro: "Demasiadas mensagens seguidas. Espera um minuto." },
});