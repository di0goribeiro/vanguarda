import { useId, useState, type ChangeEvent, type DragEvent } from "react";
import Carregando from "./Carregando";
import Mensagem from "./Mensagem";
import { useEnvio } from "../hooks/useEnvio";
import { enviarImagem, erroImagem } from "../api/uploads";

interface Props {
  url: string; // imagem atual ("" = sem imagem)
  textoAlternativo: string; // alt da pré-visualização
  aoMudar: (url: string) => void; // recebe o url novo ("" ao remover)
  erro?: string; // erro do link da imagem vindo da API (imagem.url)
}

// Pré-visualização + zona para arrastar ou escolher uma imagem
// A imagem é enviada logo para /api/uploads/imagens; o url só fica gravado ao guardar o formulário.
export default function EscolherImagem({ url, textoAlternativo, aoMudar, erro }: Props) {
  const id = useId();
  const idAjuda = `${id}-ajuda`;
  const [porCima, setPorCima] = useState(false); // há um ficheiro a ser arrastado por cima
  const [urlComErro, setUrlComErro] = useState(""); // url que o browser não conseguiu abrir
  const envio = useEnvio();

  async function tratarFicheiro(ficheiro: File | undefined) {
    if (!ficheiro) return;

    // Verifica no browser antes de enviar
    const problema = erroImagem(ficheiro);
    if (problema) {
      envio.mostrarErroCampo("ficheiro", problema);
      return;
    }

    await envio.enviar(async () => {
      const resposta = await enviarImagem(ficheiro);
      aoMudar(resposta.url);
      return "Imagem enviada. Carrega em “Guardar alterações” para a usar.";
    });
  }

  function aoEscolher(e: ChangeEvent<HTMLInputElement>) {
    tratarFicheiro(e.target.files?.[0]);
    e.target.value = ""; // deixa escolher o mesmo ficheiro outra vez
  }

  function aoArrastar(e: DragEvent<HTMLDivElement>) {
    e.preventDefault(); // sem isto o browser abria a imagem numa página nova
    setPorCima(true);
  }

  function aoLargar(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setPorCima(false);
    tratarFicheiro(e.dataTransfer.files[0]);
  }

  // Erro do upload: o do campo "ficheiro" é o mais claro (ex.: "máximo 5 MB")
  const erroEnvio = envio.erros.ficheiro || envio.erro;

  return (
    <div className="escolher-imagem">
      {url && url !== urlComErro ? (
        <img className="imagem-previa" src={url} alt={textoAlternativo} onError={() => setUrlComErro(url)} />
      ) : (
        <div className="imagem-vazia">
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="3" y="4" width="18" height="16" rx="2" />
            <circle cx="9" cy="10" r="2" />
            <path d="m21 16-5-5-9 9" />
          </svg>
          {url ? (
            <>
              <b>Imagem não encontrada</b>
              <span>Envia outra ou remove-a.</span>
            </>
          ) : (
            <span>Sem imagem</span>
          )}
        </div>
      )}

      {url && (
        <button type="button" className="botao-link" onClick={() => aoMudar("")}>
          Remover imagem
        </button>
      )}

      <div
        className={porCima ? "zona-imagem por-cima" : "zona-imagem"}
        onDragOver={aoArrastar}
        onDragLeave={() => setPorCima(false)}
        onDrop={aoLargar}
      >
        <label htmlFor={id}>Arrasta uma nova imagem para aqui ou escolhe um ficheiro</label>
        <input
          id={id}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={envio.aEnviar}
          aria-describedby={idAjuda}
          onChange={aoEscolher}
        />
        <span id={idAjuda}>JPG, PNG ou WebP até 5 MB.</span>
      </div>

      {envio.aEnviar && <Carregando texto="A enviar a imagem…" />}
      <Mensagem tipo="erro" texto={erroEnvio || erro || ""} />
      <Mensagem tipo="sucesso" texto={envio.sucesso} />
    </div>
  );
}
