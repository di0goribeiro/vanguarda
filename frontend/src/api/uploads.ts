import { enviarFicheiro } from "./cliente";

// Uploads de ficheiros. Usado no museu, nas salas, nos pontos e, mais tarde, nos produtos.

export interface FicheiroEnviado {
  url: string; // ex.: "/uploads/3f2b9c1e-....jpg"
  tipo: string;
  tamanho: number;
}

// As mesmas regras da API: só JPG, PNG ou WebP até 5 MB
const TIPOS_IMAGEM = ["image/jpeg", "image/png", "image/webp"];
const TAMANHO_MAXIMO = 5 * 1024 * 1024;

// Verifica a imagem antes de a enviar. Devolve o erro ou "" se estiver tudo bem.
// A API volta a verificar (até o conteúdo do ficheiro): isto só poupa um envio inútil.
export function erroImagem(ficheiro: File): string {
  if (!TIPOS_IMAGEM.includes(ficheiro.type)) return "Só são aceites imagens JPG, PNG ou WebP.";
  if (ficheiro.size > TAMANHO_MAXIMO) return "A imagem pode ter no máximo 5 MB.";
  return "";
}

export function enviarImagem(ficheiro: File) {
  return enviarFicheiro<FicheiroEnviado>("/api/uploads/imagens", ficheiro);
}
// Documentos: só PDF até 5 MB (como a API)
export function erroPdf(ficheiro: File): string {
  if (ficheiro.type !== "application/pdf") return "Só são aceites documentos PDF.";
  if (ficheiro.size > TAMANHO_MAXIMO) return "O documento pode ter no máximo 5 MB.";
  return "";
}

export function enviarPdf(ficheiro: File) {
  return enviarFicheiro<FicheiroEnviado>("/api/uploads/documentos", ficheiro);
}