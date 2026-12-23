import mongoose, { Schema, Types } from "mongoose";

// Código de login por QR: serve uma só vez e dura 60 segundos.
export interface IQrLogin {
  tokenHash: string;
  user: Types.ObjectId;
  expiraEm: Date;
  usado: boolean;
}

const qrLoginSchema = new Schema<IQrLogin>({
  // Hash do token do QR (o token em claro nunca é guardado)
  tokenHash: { type: String, required: true, unique: true },
  // Conta que gerou o código: é com ela que o outro dispositivo entra
  user: { type: Schema.Types.ObjectId, ref: "User", required: true },
  expiraEm: { type: Date, required: true },
  usado: { type: Boolean, default: false },
});

// Índice TTL: o MongoDB apaga sozinho os códigos depois de expirarem
qrLoginSchema.index({ expiraEm: 1 }, { expireAfterSeconds: 0 });

// 3.º argumento: nome da coleção igual ao modelo de dados
export default mongoose.model<IQrLogin>("QrLogin", qrLoginSchema, "qrlogins");