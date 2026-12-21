import mongoose, { Schema } from "mongoose";

// Sessão de visitante (sem conta). Serve para ligar progresso, respostas, mensagens e encomendas.
export interface ISessao {
  tokenHash: string;
  iniciadaEm: Date;
  expiraEm: Date;
}

const sessaoSchema = new Schema<ISessao>({
  // Hash do token do cookie (o token em claro nunca é guardado)
  tokenHash: { type: String, required: true, unique: true, select: false },
  iniciadaEm: { type: Date, default: Date.now },
  expiraEm: { type: Date, required: true },
});

// Tira dados internos das respostas
sessaoSchema.set("toJSON", {
  transform: (_doc, ret) => {
    const dados = ret as unknown as Record<string, unknown>;
    delete dados.tokenHash;
    delete dados.__v;
    return dados;
  },
});

// 3.º argumento: nome da coleção igual ao modelo de dados ("sessoes" e não "sessaos")
export default mongoose.model<ISessao>("Sessao", sessaoSchema, "sessoes");