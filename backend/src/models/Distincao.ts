import mongoose, { Schema, Types } from "mongoose";

// Distinção virtual: a sessão de visitante concluiu o percurso.
export interface IDistincao {
  sessao: Types.ObjectId;
  percurso: Types.ObjectId;
  data: Date;
}

const distincaoSchema = new Schema<IDistincao>({
  sessao: { type: Schema.Types.ObjectId, ref: "Sessao", required: true },
  percurso: { type: Schema.Types.ObjectId, ref: "Percurso", required: true },
  data: { type: Date, default: Date.now },
});

// Índice único (sessao, percurso): cada visita só ganha a distinção de um percurso uma vez.
// Também serve para procurar depressa as distinções de uma sessão (sessao vem primeiro).
distincaoSchema.index({ sessao: 1, percurso: 1 }, { unique: true });

// Encontrar depressa as distinções de um percurso (ao remover o percurso)
distincaoSchema.index({ percurso: 1 });

distincaoSchema.set("toJSON", {
  transform: (_doc, ret) => {
    const dados = ret as unknown as Record<string, unknown>;
    delete dados.__v;
    return dados;
  },
});

// 3.º argumento: nome da coleção igual ao modelo de dados
export default mongoose.model<IDistincao>("Distincao", distincaoSchema, "distincoes");