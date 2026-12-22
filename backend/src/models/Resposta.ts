import mongoose, { Schema, Types } from "mongoose";

// Resposta de uma sessão de visitante a um desafio.
export interface IResposta {
  sessao: Types.ObjectId;
  desafio: Types.ObjectId;
  opcao: number; // posição da opção escolhida (0 = primeira)
  correta: boolean;
  pontos: number; // pontos ganhos (0 se errou)
  data: Date;
}

const respostaSchema = new Schema<IResposta>({
  sessao: { type: Schema.Types.ObjectId, ref: "Sessao", required: true },
  desafio: { type: Schema.Types.ObjectId, ref: "Desafio", required: true },
  opcao: { type: Number, required: true, min: 0, max: 3 },
  correta: { type: Boolean, required: true },
  // Guardados no momento da resposta: se a pontuação do desafio mudar depois, a da visita não muda
  pontos: { type: Number, required: true, min: 0 },
  data: { type: Date, default: Date.now },
});

// Índice único (sessao, desafio): só a 1.ª resposta de cada visita conta.
// Também serve para procurar depressa as respostas de uma sessão (sessao vem primeiro).
respostaSchema.index({ sessao: 1, desafio: 1 }, { unique: true });

// Encontrar depressa as respostas de um desafio (ao remover o desafio)
respostaSchema.index({ desafio: 1 });

respostaSchema.set("toJSON", {
  transform: (_doc, ret) => {
    const dados = ret as unknown as Record<string, unknown>;
    delete dados.__v;
    return dados;
  },
});

// 3.º argumento: nome da coleção igual ao modelo de dados
export default mongoose.model<IResposta>("Resposta", respostaSchema, "respostas");