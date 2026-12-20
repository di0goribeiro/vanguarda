import { useId, type ChangeEvent } from "react";
import Campo from "./Campo";
import Carregando from "./Carregando";
import Mensagem from "./Mensagem";
import { useEnvio } from "../hooks/useEnvio";
import { enviarImagem, erroImagem } from "../api/uploads";
import type { ImagemGaleria } from "../types/ponto";
import Miniatura from "./Miniatura";

// Máximo da API (validators/pontoSchemas.ts)
export const MAX_GALERIA = 10;

interface Props {
  imagens: ImagemGaleria[];
  // Recebe uma função que calcula a lista nova a partir da atual.
  // Assim o upload (que acaba depois de um await) não apaga o que se escreveu entretanto.
  aoMudar: (mudanca: (atuais: ImagemGaleria[]) => ImagemGaleria[]) => void;
  erros: Record<string, string>; // erros do formulário (ex.: "galeria.0.creditos")
}

// Imagens extra do ponto (secção "galeria" da página do ponto).
// Cada imagem é enviada logo para /api/uploads/imagens; a lista só fica gravada ao guardar o formulário.
export default function EscolherGaleria({ imagens, aoMudar, erros }: Props) {
  const id = useId();
  const envio = useEnvio();
  const cheia = imagens.length >= MAX_GALERIA;

  async function aoEscolher(e: ChangeEvent<HTMLInputElement>) {
    const ficheiro = e.target.files?.[0];
    e.target.value = ""; // deixa escolher o mesmo ficheiro outra vez
    if (!ficheiro) return;

    const problema = erroImagem(ficheiro);
    if (problema) {
      envio.mostrarErroCampo("ficheiro", problema);
      return;
    }

    await envio.enviar(async () => {
      const resposta = await enviarImagem(ficheiro);
      aoMudar((atuais) => [...atuais, { url: resposta.url, creditos: "" }]);
      return "Imagem adicionada. Indica a fonte e a licença e guarda o formulário.";
    });
  }

  function mudarCreditos(posicao: number, creditos: string) {
    aoMudar((atuais) => atuais.map((imagem, i) => (i === posicao ? { ...imagem, creditos } : imagem)));
  }

  function remover(posicao: number) {
    aoMudar((atuais) => atuais.filter((_, i) => i !== posicao));
  }

  return (
    <div className="escolher-lista">
      {imagens.length === 0 && <p className="mut">Sem imagens na galeria.</p>}

      {imagens.length > 0 && (
        <ul className="lista-ficheiros">
          {imagens.map((imagem, i) => (
            <li key={imagem.url} className="item-ficheiro">
              <Miniatura url={imagem.url} alt={`Imagem ${i + 1} da galeria`} />
              <Campo
                rotulo={`Fonte e licença da imagem ${i + 1}`}
                maxLength={200}
                value={imagem.creditos}
                onChange={(e) => mudarCreditos(i, e.target.value)}
                erro={erros[`galeria.${i}.creditos`] || erros[`galeria.${i}.url`]}
              />
              <button
                type="button"
                className="chip"
                aria-label={`Remover imagem ${i + 1} da galeria`}
                onClick={() => remover(i)}
              >
                Remover
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="campo">
        <label htmlFor={id}>Adicionar imagem à galeria</label>
        <input
          id={id}
          className="entrada-ficheiro"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={envio.aEnviar || cheia}
          onChange={aoEscolher}
        />
        <span className="mut">
          {cheia ? `A galeria já tem ${MAX_GALERIA} imagens (o máximo).` : `JPG, PNG ou WebP até 5 MB. Até ${MAX_GALERIA} imagens.`}
        </span>
      </div>

      {envio.aEnviar && <Carregando texto="A enviar a imagem…" />}
      <Mensagem tipo="erro" texto={envio.erros.ficheiro || envio.erro || erros.galeria || ""} />
      <Mensagem tipo="sucesso" texto={envio.sucesso} />
    </div>
  );
}