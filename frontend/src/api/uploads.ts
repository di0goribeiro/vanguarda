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

const LARGURA_MAXIMA = 1200; // chega para o ecrã maior do guia

// Reduz a imagem antes de a enviar, para o guia abrir mais depressa .
// Se o browser não conseguir, ou se não ficar mais leve, devolve o ficheiro original.
export async function reduzirImagem(ficheiro: File): Promise<File> {
  try {
    const imagem = await createImageBitmap(ficheiro);
    const escala = Math.min(1, LARGURA_MAXIMA / imagem.width); // nunca aumenta

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(imagem.width * escala);
    canvas.height = Math.round(imagem.height * escala);
    canvas.getContext("2d")?.drawImage(imagem, 0, 0, canvas.width, canvas.height);

    // WebP com 80% de qualidade: ocupa menos do que JPG e PNG
    const dados = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.8));

    if (!dados || dados.size >= ficheiro.size) return ficheiro;
    return new File([dados], "imagem", { type: dados.type });
  } catch {
    return ficheiro;
  }
}

export async function enviarImagem(ficheiro: File) {
  return enviarFicheiro<FicheiroEnviado>("/api/uploads/imagens", await reduzirImagem(ficheiro));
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