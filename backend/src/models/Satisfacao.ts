import mongoose, { Schema, Types } from "mongoose";

// Avaliação da visita: no máximo uma por sessão de visitante.
export interface ISatisfacao {
  sessao: Types.ObjectId;
  global: number; // classificação global
  clareza: number; // clareza dos conteúdos
  comentario: string; // opcional ("" = sem comentário)
  data: Date;
}

const satisfacaoSchema = new Schema<ISatisfacao>({
  sessao: { type: Schema.Types.ObjectId, ref: "Sessao", required: true },
  global: { type: Number, required: true, min: 1, max: 5 },
  clareza: { type: Number, required: true, min: 1, max: 5 },
  comentario: { type: String, trim: true, maxlength: 1000, default: "" },
  data: { type: Date, default: Date.now },
});

// Índice único: a BD recusa uma segunda resposta da mesma sessão
satisfacaoSchema.index({ sessao: 1 }, { unique: true });

// Índice de texto: pesquisar comentários no backoffice (T46)
satisfacaoSchema.index({ comentario: "text" }, { default_language: "portuguese" });

satisfacaoSchema.set("toJSON", {
  transform: (_doc, ret) => {
    const dados = ret as unknown as Record<string, unknown>;
    delete dados.__v;
    return dados;
  },
});

// 3.º argumento: nome da coleção igual ao modelo de dados
export default mongoose.model<ISatisfacao>("Satisfacao", satisfacaoSchema, "satisfacao");