import mongoose, { Schema, Types } from "mongoose";

// Pergunta de escolha múltipla associada a um ponto de interesse.
export interface IDesafio {
  ponto: Types.ObjectId;
  pergunta: string;
  opcoes: string[]; // 2 a 4 opções
  indiceCorreto: number; // posição da opção correta (0 = primeira)
  pontuacao: number;
  publicado: boolean;
}

const desafioSchema = new Schema<IDesafio>(
  {
    ponto: {
      type: Schema.Types.ObjectId,
      ref: "Ponto",
      required: [true, "O ponto de interesse é obrigatório"],
      index: true, // encontrar depressa os desafios de um ponto
    },
    pergunta: {
      type: String,
      required: [true, "A pergunta é obrigatória"],
      trim: true,
      maxlength: [300, "A pergunta pode ter no máximo 300 caracteres"],
    },
    opcoes: {
      type: [{ type: String, trim: true, maxlength: [150, "Cada opção pode ter no máximo 150 caracteres"] }],
      validate: {
        validator: (opcoes: string[]) => opcoes.length >= 2 && opcoes.length <= 4,
        message: "Um desafio tem de ter 2 a 4 opções",
      },
    },
    // select:false: nunca sai da BD a não ser que se peça com "+indiceCorreto".
    // Assim a resposta certa não vai para o visitante (só a API a usa para validar).
    indiceCorreto: {
      type: Number,
      required: [true, "Marca a opção correta"],
      min: [0, "Marca a opção correta"],
      max: [3, "Marca a opção correta"],
      select: false,
    },
    pontuacao: {
      type: Number,
      required: [true, "A pontuação é obrigatória"],
      min: [1, "A pontuação mínima é 1"],
      max: [100, "A pontuação máxima é 100"],
    },
    // Novos desafios começam em rascunho (o visitante não os vê)
    publicado: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

// Tira o __v das respostas
desafioSchema.set("toJSON", {
  transform: (_doc, ret) => {
    const dados = ret as unknown as Record<string, unknown>;
    delete dados.__v;
    return dados;
  },
});

// 3.º argumento: nome da coleção igual ao modelo de dados
export default mongoose.model<IDesafio>("Desafio", desafioSchema, "desafios");