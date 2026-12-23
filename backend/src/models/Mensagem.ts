import mongoose, { Schema, Types } from "mongoose";

export const TAMANHO_MAX_MENSAGEM = 1000;

// Mensagem do chat de apoio. A conversa é a sessão do visitante: cada visita tem uma só conversa.
export interface IMensagem {
  sessao: Types.ObjectId;
  autorTipo: "visitante" | "staff";
  autor?: Types.ObjectId; // conta que respondeu (o visitante não tem conta)
  texto: string;
  data: Date;
  lidaPeloStaff: boolean;
  lidaPeloVisitante: boolean;
}

const mensagemSchema = new Schema<IMensagem>({
  sessao: { type: Schema.Types.ObjectId, ref: "Sessao", required: true },
  autorTipo: { type: String, enum: ["visitante", "staff"], required: true },
  autor: { type: Schema.Types.ObjectId, ref: "User" },
  texto: { type: String, required: true, trim: true, maxlength: TAMANHO_MAX_MENSAGEM },
  data: { type: Date, default: Date.now },
  lidaPeloStaff: { type: Boolean, default: false },
  lidaPeloVisitante: { type: Boolean, default: false },
});

// Ler depressa uma conversa por ordem de data
mensagemSchema.index({ sessao: 1, data: 1 });

mensagemSchema.set("toJSON", {
  transform: (_doc, ret) => {
    const dados = ret as unknown as Record<string, unknown>;
    delete dados.__v;
    return dados;
  },
});

// 3.º argumento: nome da coleção igual ao modelo de dados
export default mongoose.model<IMensagem>("Mensagem", mensagemSchema, "mensagens");