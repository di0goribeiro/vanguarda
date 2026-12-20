import { useId, useState, type SubmitEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import Campo from "../../components/Campo";
import CampoTexto from "../../components/CampoTexto";
import EscolherDocumentos from "../../components/EscolherDocumentos";
import EscolherGaleria from "../../components/EscolherGaleria";
import EscolherImagem from "../../components/EscolherImagem";
import Mensagem from "../../components/Mensagem";
import { useApi } from "../../hooks/useApi";
import { useAuth } from "../../hooks/useAuth";
import { useEnvio } from "../../hooks/useEnvio";
import { criarPonto, guardarPonto, mudarPublicacaoPonto, urlQrCode } from "../../api/pontos";
import { URL_SALAS } from "../../api/salas";
import { GESTOR_OU_ADMIN } from "../../types/user";
import type { ListaSalas } from "../../types/sala";
import {
  CATEGORIAS,
  NOMES_CATEGORIAS,
  type Categoria,
  type DadosPonto,
  type Documento,
  type ImagemGaleria,
  type Ponto,
} from "../../types/ponto";

// Sites de vídeo aceites pela API (validators/links.ts)
const SITES_VIDEO = ["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"];

const MSG_CREDITOS = "Indica a fonte e a licença da imagem.";

// Campos do formulário (texto, mais fácil de ligar aos inputs)
interface Formulario {
  titulo: string;
  descricao: string;
  categoria: string;
  sala: string; // id da sala
  imagemUrl: string;
  creditos: string;
  videoUrl: string;
  galeria: ImagemGaleria[];
  documentos: Documento[];
}

function paraFormulario(ponto: Ponto | null): Formulario {
  return {
    titulo: ponto?.titulo ?? "",
    descricao: ponto?.descricao ?? "",
    categoria: ponto?.categoria ?? "",
    sala: ponto?.sala?._id ?? "",
    imagemUrl: ponto?.imagem?.url ?? "",
    creditos: ponto?.imagem?.creditos ?? "",
    videoUrl: ponto?.videoUrl ?? "",
    galeria: (ponto?.galeria ?? []).map((imagem) => ({ url: imagem.url, creditos: imagem.creditos ?? "" })),
    documentos: ponto?.documentos ?? [],
  };
}

// Formato que a API espera no POST e no PUT
function paraPonto(form: Formulario): DadosPonto {
  return {
    titulo: form.titulo,
    descricao: form.descricao,
    categoria: form.categoria as Categoria,
    sala: form.sala,
    imagem: { url: form.imagemUrl, creditos: form.creditos },
    galeria: form.galeria,
    videoUrl: form.videoUrl.trim(),
    documentos: form.documentos,
  };
}

// Vazio ou link https do YouTube
function videoValido(valor: string): boolean {
  if (!valor.trim()) return true;
  try {
    const url = new URL(valor.trim());
    return url.protocol === "https:" && SITES_VIDEO.includes(url.hostname);
  } catch {
    return false; // não é um link
  }
}

// Validação no browser com as mesmas regras da API. Devolve o primeiro erro ou null.
function validar(form: Formulario): { campo: string; mensagem: string } | null {
  if (form.titulo.trim().length < 2) {
    return { campo: "titulo", mensagem: "O título tem de ter pelo menos 2 letras." };
  }
  if (!form.sala) {
    return { campo: "sala", mensagem: "Escolhe a sala." };
  }
  if (!form.categoria) {
    return { campo: "categoria", mensagem: "Escolhe a categoria." };
  }
  if (form.descricao.trim().length < 10) {
    return { campo: "descricao", mensagem: "A descrição tem de ter pelo menos 10 caracteres." };
  }
  if (form.imagemUrl && !form.creditos.trim()) {
    return { campo: "imagem.creditos", mensagem: MSG_CREDITOS };
  }
  if (!videoValido(form.videoUrl)) {
    return { campo: "videoUrl", mensagem: "O vídeo tem de ser um link https do YouTube" };
  }
  const semNome = form.documentos.findIndex((documento) => !documento.nome.trim());
  if (semNome >= 0) {
    return { campo: `documentos.${semNome}.nome`, mensagem: "O nome do documento é obrigatório." };
  }
  const semCreditos = form.galeria.findIndex((imagem) => !imagem.creditos.trim());
  if (semCreditos >= 0) {
    return { campo: `galeria.${semCreditos}.creditos`, mensagem: MSG_CREDITOS };
  }
  return null;
}

interface Props {
  ponto: Ponto | null; // null = novo ponto
}

// Formulário do ponto de interesse (mockups bo-ponto-editar e bom-ponto-editar):
// dados, imagem principal, vídeo, PDFs, galeria, QR Code e publicar.
// Esconder botões é só para a interface: quem protege é a API.
export default function FormPonto({ ponto }: Props) {
  const { user } = useAuth();
  const gestor = !!user && GESTOR_OU_ADMIN.includes(user.perfil);
  const navigate = useNavigate();
  const location = useLocation();
  const idSala = useId();
  const idCategoria = useId();
  const idQr = useId();

  // Salas para escolher (50 é o máximo da API por página)
  const salas = useApi<ListaSalas>(`${URL_SALAS}?limit=50&sort=piso`);

  const [form, setForm] = useState(() => paraFormulario(ponto));
  // Última versão gravada na API (título do topo, estado e id)
  const [gravado, setGravado] = useState(ponto);
  const { enviar, aEnviar, erro, erros, sucesso, mostrarErroCampo } = useEnvio();
  const publicacao = useEnvio();

  const id = gravado?._id ?? null;
  const publicado = gravado?.publicado ?? false;
  // O Utilizador só edita rascunhos (a API dá 403 num ponto publicado)
  const bloqueado = publicado && !gestor;
  // Mensagem deixada pela criação do ponto (ver aoSubmeter)
  const acabadoDeCriar = (location.state as { criado?: boolean } | null)?.criado === true;

  // Usa a versão mais recente do formulário (os uploads acabam depois de um await)
  function mudar(campo: "titulo" | "descricao" | "categoria" | "sala" | "imagemUrl" | "creditos" | "videoUrl", valor: string) {
    setForm((atual) => ({ ...atual, [campo]: valor }));
  }

  function mudarGaleria(mudanca: (atuais: ImagemGaleria[]) => ImagemGaleria[]) {
    setForm((atual) => ({ ...atual, galeria: mudanca(atual.galeria) }));
  }

  function mudarDocumentos(mudanca: (atuais: Documento[]) => Documento[]) {
    setForm((atual) => ({ ...atual, documentos: mudanca(atual.documentos) }));
  }

  async function aoSubmeter(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();

    const problema = validar(form);
    if (problema) {
      mostrarErroCampo(problema.campo, problema.mensagem);
      return;
    }

    await enviar(async () => {
      const dados = paraPonto(form);
      if (!id) {
        // Ponto novo: passa para o endereço dele (/backoffice/pontos/<id>) já em modo editar
        const resposta = await criarPonto(dados);
        navigate(`/backoffice/pontos/${encodeURIComponent(resposta.ponto._id)}`, {
          replace: true,
          state: { criado: true },
        });
        return;
      }
      const resposta = await guardarPonto(id, dados);
      // Fica igual ao que a API gravou (ex.: sem espaços a mais)
      setForm(paraFormulario(resposta.ponto));
      setGravado(resposta.ponto);
      return "Ponto guardado.";
    });
  }

  // Só Gestor e Administrador veem o botão (a API dá 403 ao Utilizador)
  async function mudarEstado() {
    if (!id) return;
    await publicacao.enviar(async () => {
      const resposta = await mudarPublicacaoPonto(id, !publicado);
      setGravado(resposta.ponto);
      return resposta.ponto.publicado
        ? "Ponto publicado. O visitante vê-o no guia se a sala também estiver publicada."
        : "Ponto voltou a rascunho. O visitante deixa de o ver.";
    });
  }

  const textoSucesso =
    sucesso || publicacao.sucesso || (acabadoDeCriar && !erro ? "Ponto criado em rascunho." : "");

  return (
    <section className="pagina">
      <Link className="voltar" to="/backoffice/pontos">
        ← Pontos de interesse
      </Link>

      <div className="linha entre">
        <h1>{gravado ? `Editar: ${gravado.titulo}` : "Novo ponto"}</h1>
        <div className="linha">
          {id && <span className={publicado ? "etiqueta ok" : "etiqueta"}>{publicado ? "Publicado" : "Rascunho"}</span>}
          {id && gestor && (
            <button type="button" className="chip" disabled={publicacao.aEnviar} onClick={mudarEstado}>
              {publicado ? "Despublicar" : "Publicar"}
            </button>
          )}
          {id && (
            <Link className="chip" to={`/backoffice/pontos/${encodeURIComponent(id)}/layout`}>
              Layout da página
            </Link>
          )}
          {!bloqueado && (
            // O botão está fora do <form>: o atributo "form" liga-o ao formulário
            <button className="botao pequeno" type="submit" form="form-ponto" disabled={aEnviar}>
              {aEnviar ? "A guardar…" : id ? "Guardar" : "Criar ponto"}
            </button>
          )}
        </div>
      </div>

      {!gestor && !bloqueado && <p className="mut">O ponto fica em rascunho até um Gestor o publicar.</p>}
      {bloqueado && (
        <Mensagem tipo="aviso" texto="Este ponto está publicado. Só um Gestor ou Administrador o pode alterar." />
      )}
      <Mensagem tipo="erro" texto={erro || publicacao.erro} />
      <Mensagem tipo="sucesso" texto={textoSucesso} />

      <div className="ponto-grelha">
        <form id="form-ponto" className="cartao ponto-dados" onSubmit={aoSubmeter} noValidate>
          {/* fieldset desativado = todos os campos e botões lá dentro ficam desativados */}
          <fieldset className="sem-moldura formulario" disabled={bloqueado}>
            <Campo
              rotulo="Título"
              required
              maxLength={120}
              value={form.titulo}
              onChange={(e) => mudar("titulo", e.target.value)}
              erro={erros.titulo}
            />

            <div className="grelha-2">
              <div className="campo">
                <label htmlFor={idSala}>Sala</label>
                <select
                  id={idSala}
                  className="entrada"
                  required
                  aria-invalid={erros.sala ? true : undefined}
                  value={form.sala}
                  onChange={(e) => mudar("sala", e.target.value)}
                >
                  <option value="">{salas.aCarregar ? "A carregar salas…" : "Escolhe a sala"}</option>
                  {salas.dados?.salas.map((sala) => (
                    <option key={sala._id} value={sala._id}>
                      {sala.nome}
                    </option>
                  ))}
                </select>
                {erros.sala && <span className="erro-campo">{erros.sala}</span>}
                {salas.erro && <span className="erro-campo">Não foi possível carregar as salas.</span>}
              </div>
              <div className="campo">
                <label htmlFor={idCategoria}>Categoria</label>
                <select
                  id={idCategoria}
                  className="entrada"
                  required
                  aria-invalid={erros.categoria ? true : undefined}
                  value={form.categoria}
                  onChange={(e) => mudar("categoria", e.target.value)}
                >
                  <option value="">Escolhe a categoria</option>
                  {CATEGORIAS.map((categoria) => (
                    <option key={categoria} value={categoria}>
                      {NOMES_CATEGORIAS[categoria]}
                    </option>
                  ))}
                </select>
                {erros.categoria && <span className="erro-campo">{erros.categoria}</span>}
              </div>
            </div>

            <CampoTexto
              rotulo="Descrição"
              required
              rows={6}
              maxLength={5000}
              value={form.descricao}
              onChange={(e) => mudar("descricao", e.target.value)}
              erro={erros.descricao}
            />

            <h2>Imagem principal</h2>
            <EscolherImagem
              url={form.imagemUrl}
              textoAlternativo={`Imagem de ${form.titulo || "o ponto"}`}
              aoMudar={(url) => mudar("imagemUrl", url)}
              erro={erros["imagem.url"]}
            />
            <Campo
              rotulo="Fonte e licença da imagem"
              maxLength={200}
              ajuda="Ex.: Wikimedia Commons, domínio público. Obrigatório com imagem."
              value={form.creditos}
              onChange={(e) => mudar("creditos", e.target.value)}
              erro={erros["imagem.creditos"]}
            />

            <h2>Vídeo e documentos</h2>
            <Campo
              rotulo="Link de vídeo (YouTube)"
              type="url"
              maxLength={500}
              placeholder="https://www.youtube.com/watch?v=…"
              ajuda="Só links https do YouTube. Vazio = sem vídeo."
              value={form.videoUrl}
              onChange={(e) => mudar("videoUrl", e.target.value)}
              erro={erros.videoUrl}
            />
            <EscolherDocumentos documentos={form.documentos} aoMudar={mudarDocumentos} erros={erros} />

            <h2>Galeria</h2>
            <EscolherGaleria imagens={form.galeria} aoMudar={mudarGaleria} erros={erros} />
          </fieldset>
        </form>

        {id && (
          <aside className="cartao ponto-lado" aria-labelledby={idQr}>
            <h2 id={idQr}>QR Code do ponto</h2>
            {/* A API gera o PNG. Só com sessão: o visitante lê o QR impresso. */}
            <img className="qr-imagem" src={urlQrCode(id)} alt={`QR Code de ${gravado?.titulo}`} width={150} height={150} />
            <span className="mut">Abre /guia/pontos/{id}</span>
            <a className="chip" href={urlQrCode(id)} download>
              Descarregar PNG
            </a>
          </aside>
        )}
      </div>
    </section>
  );
}