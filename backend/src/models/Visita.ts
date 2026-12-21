import mongoose, { Schema, Types } from "mongoose";

// Ponto visto por uma sessão de visitante.
export interface IVisita {
  sessao: Types.ObjectId;
  ponto: Types.ObjectId;
  data: Date;
}

const visitaSchema = new Schema<IVisita>({
  sessao: { type: Schema.Types.ObjectId, ref: "Sessao", required: true },
  ponto: { type: Schema.Types.ObjectId, ref: "Ponto", required: true },
  data: { type: Date, default: Date.now },
});

// Índice único (sessao, ponto): o mesmo ponto só conta uma vez em cada visita.
// Também serve para procurar depressa as visitas de uma sessão (sessao vem primeiro).
visitaSchema.index({ sessao: 1, ponto: 1 }, { unique: true });

// Tira o __v das respostas
visitaSchema.set("toJSON", {
  transform: (_doc, ret) => {
    const dados = ret as unknown as Record<string, unknown>;
    delete dados.__v;
    return dados;
  },
});

// 3.º argumento: nome da coleção igual ao modelo de dados
export default mongoose.model<IVisita>("Visita", visitaSchema, "visitas");