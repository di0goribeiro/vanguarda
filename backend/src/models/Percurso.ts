import mongoose, { Schema, Types } from "mongoose";

export interface IPercurso {
  nome: string;
  descricao: string;
  duracaoMin: number;
  pontos: Types.ObjectId[]; // a ordem do array é a ordem da visita
  publicado: boolean;
}

const percursoSchema = new Schema<IPercurso>(
  {
    nome: {
      type: String,
      required: [true, "O nome é obrigatório"],
      trim: true,
      maxlength: [100, "O nome pode ter no máximo 100 caracteres"],
    },
    descricao: {
      type: String,
      required: [true, "A descrição é obrigatória"],
      trim: true,
      maxlength: [2000, "A descrição pode ter no máximo 2000 caracteres"],
    },
    // Duração estimada da visita, em minutos
    duracaoMin: {
      type: Number,
      required: [true, "A duração é obrigatória"],
      min: [5, "A duração mínima é 5 minutos"],
      max: [480, "A duração máxima é 480 minutos"],
    },
    // Pontos de interesse, pela ordem do percurso (o MongoDB guarda a ordem do array)
    pontos: [{ type: Schema.Types.ObjectId, ref: "Ponto" }],
    // Novos percursos começam em rascunho (o visitante não os vê)
    publicado: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

// Encontrar depressa os percursos que usam um ponto (ao remover um ponto)
percursoSchema.index({ pontos: 1 });

// Tira o __v das respostas
percursoSchema.set("toJSON", {
  transform: (_doc, ret) => {
    const dados = ret as unknown as Record<string, unknown>;
    delete dados.__v;
    return dados;
  },
});

export default mongoose.model<IPercurso>("Percurso", percursoSchema);

