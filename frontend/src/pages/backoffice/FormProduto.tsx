import { useId, useState, type SubmitEvent } from "react";
import Campo from "../../components/Campo";
import CampoTexto from "../../components/CampoTexto";
import EscolherImagem from "../../components/EscolherImagem";
import Mensagem from "../../components/Mensagem";
import { useEnvio } from "../../hooks/useEnvio";
import { criarProduto, guardarProduto } from "../../api/produtos";
import {
  CATEGORIAS_PRODUTO,
  NOMES_CATEGORIAS_PRODUTO,
  type CategoriaProduto,
  type DadosProduto,
  type Produto,
} from "../../types/produto";

interface Props {
  produto: Produto | null; // null = novo produto
  focar: boolean; // põe o cursor no nome ao abrir (ex.: depois de carregar em "Editar")
  aoGuardar: () => void; // a lista volta a ser pedida à API
  aoFechar: () => void; // volta a "Novo produto"
}

// Campos do formulário (texto, mais fácil de ligar aos inputs)
interface Formulario {
  nome: string;
  descricao: string;
  categoria: string;
  preco: string; // com vírgula, ex.: "24,90"
  stock: string;
  imagemUrl: string;
  creditos: string;
}

function paraFormulario(produto: Produto | null): Formulario {
  return {
    nome: produto?.nome ?? "",
    descricao: produto?.descricao ?? "",
    categoria: produto?.categoria ?? CATEGORIAS_PRODUTO[0],
    preco: produto ? produto.preco.toFixed(2).replace(".", ",") : "",
    stock: produto ? String(produto.stock) : "",
    imagemUrl: produto?.imagem?.url ?? "",
    creditos: produto?.imagem?.creditos ?? "",
  };
}

// "24,90" → 24.9 (em Portugal escreve-se com vírgula, a API recebe um número)
const paraNumero = (texto: string) => Number(texto.trim().replace(",", "."));

// Formato que a API espera no POST e no PUT
function paraProduto(form: Formulario): DadosProduto {
  return {
    nome: form.nome,
    descricao: form.descricao,
    categoria: form.categoria as CategoriaProduto,
    preco: paraNumero(form.preco),
    stock: paraNumero(form.stock),
    imagem: { url: form.imagemUrl, creditos: form.creditos },
  };
}

// Validação no browser com as regras da API (RNF04)
function validar(form: Formulario): { campo: string; mensagem: string } | null {
  const preco = paraNumero(form.preco);
  const stock = paraNumero(form.stock);

  if (form.nome.trim().length < 2) {
    return { campo: "nome", mensagem: "O nome tem de ter pelo menos 2 letras." };
  }
  if (form.descricao.trim().length < 10) {
    return { campo: "descricao", mensagem: "A descrição tem de ter pelo menos 10 caracteres." };
  }
  // Number("") dá 0, por isso o campo vazio tem de ser visto à parte
  if (form.preco.trim() === "" || Number.isNaN(preco)) {
    return { campo: "preco", mensagem: "Escreve o preço, ex.: 24,90." };
  }
  if (preco < 0) {
    return { campo: "preco", mensagem: "O preço não pode ser negativo." };
  }
  if (form.stock.trim() === "" || !Number.isInteger(stock)) {
    return { campo: "stock", mensagem: "O stock tem de ser um número inteiro." };
  }
  if (stock < 0) {
    return { campo: "stock", mensagem: "O stock não pode ser negativo." };
  }
  if (form.imagemUrl && !form.creditos.trim()) {
    return { campo: "imagem.creditos", mensagem: "Indica a fonte e a licença da imagem." };
  }
  return null;
}

// Formulário para criar ou editar um produto (painel à direita da lista)
export default function FormProduto({ produto, focar, aoGuardar, aoFechar }: Props) {
  const [form, setForm] = useState(() => paraFormulario(produto));
  // id do produto a editar. Depois de criar, passa a ser o do produto novo.
  const [id, setId] = useState(produto?._id ?? null);
  const { enviar, aEnviar, erro, erros, sucesso, mostrarErroCampo } = useEnvio();
  const idCategoria = useId();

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
      const dados = paraProduto(form);
      const resposta = id ? await guardarProduto(id, dados) : await criarProduto(dados);
      // Fica igual ao que a API gravou (ex.: sem espaços a mais)
      setForm(paraFormulario(resposta.produto));
      setId(resposta.produto._id);
      aoGuardar();
      return id ? "Produto guardado." : "Produto criado em rascunho. Publica-o na lista para aparecer na loja.";
    });
  }

  return (
    <form className="cartao formulario lista-painel" onSubmit={aoSubmeter} noValidate>
      <h2>{id ? "Editar produto" : "Novo produto"}</h2>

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
        <label htmlFor={idCategoria}>Categoria</label>
        <select
          id={idCategoria}
          className="entrada"
          value={form.categoria}
          onChange={(e) => mudar("categoria", e.target.value)}
        >
          {CATEGORIAS_PRODUTO.map((categoria) => (
            <option key={categoria} value={categoria}>
              {NOMES_CATEGORIAS_PRODUTO[categoria]}
            </option>
          ))}
        </select>
        {erros.categoria && <span className="erro-campo">{erros.categoria}</span>}
      </div>

      <div className="dois-campos">
        <Campo
          rotulo="Preço (€)"
          required
          inputMode="decimal"
          placeholder="24,90"
          value={form.preco}
          onChange={(e) => mudar("preco", e.target.value)}
          erro={erros.preco}
        />
        <Campo
          rotulo="Stock"
          required
          inputMode="numeric"
          placeholder="10"
          value={form.stock}
          onChange={(e) => mudar("stock", e.target.value)}
          erro={erros.stock}
        />
      </div>

      <EscolherImagem
        url={form.imagemUrl}
        textoAlternativo="Imagem do produto"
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
          {aEnviar ? "A guardar…" : id ? "Guardar" : "Criar produto"}
        </button>
        <button className="chip" type="button" onClick={aoFechar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}