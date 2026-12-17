import { useId, type ChangeEvent } from "react";
import Campo from "./Campo";
import Carregando from "./Carregando";
import Mensagem from "./Mensagem";
import { useEnvio } from "../hooks/useEnvio";
import { enviarPdf, erroPdf } from "../api/uploads";
import type { Documento } from "../types/ponto";

// Máximo da API (validators/pontoSchemas.ts)
export const MAX_DOCUMENTOS = 5;

interface Props {
  documentos: Documento[];
  // Recebe uma função que calcula a lista nova a partir da atual (como no EscolherGaleria)
  aoMudar: (mudanca: (atuais: Documento[]) => Documento[]) => void;
  erros: Record<string, string>; // erros do formulário (ex.: "documentos.0.nome")
}

// Nome inicial do documento: o nome do ficheiro sem ".pdf"
function nomeDoFicheiro(ficheiro: File): string {
  return ficheiro.name.replace(/\.pdf$/i, "").trim().slice(0, 100) || "Documento";
}

// Anexos PDF do ponto (ex.: ficha técnica da peça).
// Cada PDF é enviado logo para /api/uploads/documentos; a lista só fica gravada ao guardar o formulário.
export default function EscolherDocumentos({ documentos, aoMudar, erros }: Props) {
  const id = useId();
  const envio = useEnvio();
  const cheio = documentos.length >= MAX_DOCUMENTOS;

  async function aoEscolher(e: ChangeEvent<HTMLInputElement>) {
    const ficheiro = e.target.files?.[0];
    e.target.value = ""; // deixa escolher o mesmo ficheiro outra vez
    if (!ficheiro) return;

    const problema = erroPdf(ficheiro);
    if (problema) {
      envio.mostrarErroCampo("ficheiro", problema);
      return;
    }

    await envio.enviar(async () => {
      const resposta = await enviarPdf(ficheiro);
      aoMudar((atuais) => [...atuais, { nome: nomeDoFicheiro(ficheiro), url: resposta.url }]);
      return "Documento adicionado. Guarda o formulário para o usar.";
    });
  }

  function mudarNome(posicao: number, nome: string) {
    aoMudar((atuais) => atuais.map((documento, i) => (i === posicao ? { ...documento, nome } : documento)));
  }

  function remover(posicao: number) {
    aoMudar((atuais) => atuais.filter((_, i) => i !== posicao));
  }

  return (
    <div className="escolher-lista">
      {documentos.length === 0 && <p className="mut">Sem documentos.</p>}

      {documentos.length > 0 && (
        <ul className="lista-ficheiros">
          {documentos.map((documento, i) => (
            <li key={documento.url} className="item-ficheiro">
              <Campo
                rotulo={`Nome do documento ${i + 1}`}
                maxLength={100}
                value={documento.nome}
                onChange={(e) => mudarNome(i, e.target.value)}
                erro={erros[`documentos.${i}.nome`] || erros[`documentos.${i}.url`]}
              />
              <a className="chip" href={documento.url} download aria-label={`Descarregar ${documento.nome}`}>
                PDF
              </a>
              <button
                type="button"
                className="chip"
                aria-label={`Remover documento ${i + 1}`}
                onClick={() => remover(i)}
              >
                Remover
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="campo">
        <label htmlFor={id}>Adicionar documento PDF</label>
        <input
          id={id}
          className="entrada-ficheiro"
          type="file"
          accept="application/pdf"
          disabled={envio.aEnviar || cheio}
          onChange={aoEscolher}
        />
        <span className="mut">
          {cheio ? `Já tem ${MAX_DOCUMENTOS} documentos (o máximo).` : `PDF até 5 MB. Até ${MAX_DOCUMENTOS} documentos.`}
        </span>
      </div>

      {envio.aEnviar && <Carregando texto="A enviar o documento…" />}
      <Mensagem tipo="erro" texto={envio.erros.ficheiro || envio.erro || erros.documentos || ""} />
      <Mensagem tipo="sucesso" texto={envio.sucesso} />
    </div>
  );
}