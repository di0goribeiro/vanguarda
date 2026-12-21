import crypto from "node:crypto";

// Token aleatório com 32 bytes (256 bits). Vai só no cookie do visitante.
export function gerarToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

// Hash SHA-256 do token: é só isto que fica na BD.
export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}