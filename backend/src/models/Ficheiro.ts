import mongoose, { Schema } from "mongoose";

// Ficheiro enviado (imagem ou PDF).
// Fica guardado na BD porque o disco do Render (plano grátis) apaga-se a cada reinício.
export interface IFicheiro {
  nome: string; // ex.: "3f2b9c1e-....jpg" (o mesmo do url /uploads/<nome>)
  tipo: string; // ex.: "image/jpeg"
  tamanho: number; // em bytes (no máximo 5 MB)
  dados: Buffer;
}

const ficheiroSchema = new Schema<IFicheiro>(
  {
    nome: { type: String, required: true, unique: true },
    tipo: { type: String, required: true },
    tamanho: { type: Number, required: true },
    dados: { type: Buffer, required: true },
  },
  { timestamps: true }
);

export default mongoose.model<IFicheiro>("Ficheiro", ficheiroSchema);