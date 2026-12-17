import { useId, useState, type SubmitEvent } from "react";
import Campo from "../../components/Campo";
import CampoTexto from "../../components/CampoTexto";
import EscolherImagem from "../../components/EscolherImagem";
import Mensagem from "../../components/Mensagem";
import { useEnvio } from "../../hooks/useEnvio";
import { criarSala, guardarSala } from "../../api/salas";
import { nomePiso, PISOS, type DadosSala, type Sala } from "../../types/sala";

interface Props {
  sala: Sala | null; // null = nova sala
  focar: boolean; // põe o cursor no nome ao abrir (ex.: depois de carregar em "Editar")
  aoGuardar: () => void; // a lista volta a ser pedida à API
  aoFechar: () => void; // volta a "Nova sala"
}

// Campos do formulário (texto, mais fácil de ligar aos inputs)
interface Formulario {
  nome: string;
  descricao: string;
  piso: string;
  imagemUrl: string;
  creditos: string;
}

function paraFormulario(sala: Sala | null): Formulario {
  return {
    nome: sala?.nome ?? "",
    descricao: sala?.descricao ?? "",
    piso: String(sala?.piso ?? 0),
    imagemUrl: sala?.imagem?.url ?? "",
    creditos: sala?.imagem?.creditos ?? "",
  };
}

// Formato que a API espera no POST e no PUT
function paraSala(form: Formulario): DadosSala {
  return {
    nome: form.nome,
    descricao: form.descricao,
    piso: Number(form.piso),
    imagem: { url: form.imagemUrl, creditos: form.creditos },
  };
}

// Validação no browser com as mesmas regras e mensagens da API (RNF04)
function validar(form: Formulario): { campo: string; mensagem: string } | null {
  if (form.nome.trim().length < 2) {
    return { campo: "nome", mensagem: "O nome tem de ter pelo menos 2 letras." };
  }
  if (form.descricao.trim().length < 10) {
    return { campo: "descricao", mensagem: "A descrição tem de ter pelo menos 10 caracteres." };
  }
  if (form.imagemUrl && !form.creditos.trim()) {
    return { campo: "imagem.creditos", mensagem: "Indica a fonte e a licença da imagem." };
  }
  return null;
}

// Formulário para criar ou editar uma sala (painel à direita na mockup bo-salas)
export default function FormSala({ sala, focar, aoGuardar, aoFechar }: Props) {
  const [form, setForm] = useState(() => paraFormulario(sala));
  // id da sala a editar. Depois de criar, passa a ser o da sala nova.
  const [id, setId] = useState(sala?._id ?? null);
  const { enviar, aEnviar, erro, erros, sucesso, mostrarErroCampo } = useEnvio();
  const idPiso = useId();

  // Usa a versão mais recente do formulário (o upload da imagem acaba depois de um await)
  function mudar(campo: keyof Formulario, valor: string) {
    setForm((atual) => ({ ...atual, [campo]: valor }));
  }

  async function aoSubmeter(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();

    const problema = validar(form);
    if (problema) {
      mostrarErroCampo(problema.campo, problema.mensagem);
      return;
    }

    await enviar(async () => {
      const dados = paraSala(form);
      const resposta = id ? await guardarSala(id, dados) : await criarSala(dados);
      // Fica igual ao que a API gravou (ex.: sem espaços a mais)
      setForm(paraFormulario(resposta.sala));
      setId(resposta.sala._id);
      aoGuardar();
      return id ? "Sala guardada." : "Sala criada em rascunho. Um Gestor pode publicá-la na lista.";
    });
  }

  const temPontos = (sala?.totalPontos ?? 0) > 0;

  return (
    <form className="cartao formulario lista-painel" onSubmit={aoSubmeter} noValidate>
      <h2>{id ? "Editar sala" : "Nova sala"}</h2>

      <Mensagem tipo="erro" texto={erro} />
      <Mensagem tipo="sucesso" texto={sucesso} />

      <Campo
        rotulo="Nome"
        required
        maxLength={100}
        autoFocus={focar}
        value={form.nome}
        onChange={(e) => mudar("nome", e.target.value)}
        erro={erros.nome}
      />
      <CampoTexto
        rotulo="Descrição"
        required
        rows={4}
        maxLength={2000}
        value={form.descricao}
        onChange={(e) => mudar("descricao", e.target.value)}
        erro={erros.descricao}
      />
      <div className="campo">
        <label htmlFor={idPiso}>Piso</label>
        <select id={idPiso} className="entrada" value={form.piso} onChange={(e) => mudar("piso", e.target.value)}>
          {PISOS.map((piso) => (
            <option key={piso} value={piso}>
              {nomePiso(piso)}
            </option>
          ))}
        </select>
        {erros.piso && <span className="erro-campo">{erros.piso}</span>}
      </div>

      <EscolherImagem
        url={form.imagemUrl}
        textoAlternativo="Imagem da sala"
        aoMudar={(url) => mudar("imagemUrl", url)}
        erro={erros["imagem.url"]}
      />
      <Campo
        rotulo="Fonte e licença"
        maxLength={200}
        ajuda="Ex.: Wikimedia Commons, CC BY-SA 4.0. Obrigatório com imagem."
        value={form.creditos}
        onChange={(e) => mudar("creditos", e.target.value)}
        erro={erros["imagem.creditos"]}
      />

      <div className="linha">
        <button className="botao pequeno" type="submit" disabled={aEnviar}>
          {aEnviar ? "A guardar…" : id ? "Guardar" : "Criar sala"}
        </button>
        <button className="chip" type="button" onClick={aoFechar}>
          Cancelar
        </button>
      </div>

      {temPontos && <span className="mut">Não é possível remover uma sala com pontos associados.</span>}
    </form>
  );
}