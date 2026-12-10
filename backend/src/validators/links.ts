import { z } from "zod";

// Imagem: link externo http(s) ou ficheiro nosso em /uploads/ (jpg, png ou webp)
const IMAGEM = /^(https?:\/\/\S+|\/uploads\/[\w-]+\.(jpe?g|png|webp))$/i;
const MSG_IMAGEM = "O link da imagem tem de começar por http(s):// ou ser uma imagem de /uploads/.";

// PDF: link externo http(s) ou ficheiro nosso em /uploads/ (pdf)
const PDF = /^(https?:\/\/\S+|\/uploads\/[\w-]+\.pdf)$/i;

// Sites de vídeo aceites, só o youtube
const SITES_VIDEO = ["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"];

const texto500 = z.string().trim().max(500, "O link pode ter no máximo 500 caracteres.");

// Obrigatória (ex.: imagens da galeria)
export const linkImagem = texto500.regex(IMAGEM, MSG_IMAGEM);

// Imagem principal: "" limpa a imagem
export const linkImagemOpcional = texto500.refine((v) => v === "" || IMAGEM.test(v), MSG_IMAGEM).optional();

export const linkPdf = texto500.regex(PDF, "O documento tem de começar por http(s):// ou ser um PDF de /uploads/.");

function videoPermitido(valor: string): boolean {
  if (!URL.canParse(valor)) return false;
  const url = new URL(valor);
  return url.protocol === "https:" && SITES_VIDEO.includes(url.hostname);
}

// Vídeo: só https do YouTube; "" tira o vídeo
export const linkVideo = texto500
  .refine((v) => v === "" || videoPermitido(v), "O vídeo tem de ser um link https do YouTube")
  .optional();