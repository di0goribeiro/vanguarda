import { describe, it, expect, afterEach, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AuthContext } from "../src/contexts/AuthContext";
import AppRoutes from "../src/routes/AppRoutes";
import { textoPreco, type Produto } from "../src/types/produto";
import type { Perfil } from "../src/types/user";
import { sessaoFalsa } from "./sessaoFalsa";

const PRODUTOS: Produto[] = [
  {
    _id: "p1",
    nome: "Mini elmo",
    descricao: "Réplica em metal, 12 cm.",
    categoria: "replicas",
    imagem: { url: "", creditos: "" },
    preco: 29.9,
    stock: 2,
    publicado: true,
  },
  {
    _id: "p2",
    nome: "Catálogo do museu",
    descricao: "Livro ilustrado com 120 páginas.",
    categoria: "livros",
    imagem: { url: "/uploads/catalogo.jpg", creditos: "Foto do museu" },
    preco: 18,
    stock: 30,
    publicado: false,
  },
];

function resposta(status: number, corpo: object | null) {
  return new Response(corpo === null ? null : JSON.stringify(corpo), { status });
}

// API falsa com os produtos em memória.
// erroAoCriar: resposta forçada no POST (para testar os erros da API).
function apiFalsa(iniciais: Produto[], opcoes: { totalPaginas?: number; erroAoCriar?: object } = {}) {
  let produtos = iniciais.map((p) => ({ ...p }));

  const fetchFalso = vi.fn(async (url: string, pedido?: RequestInit) => {
    const metodo = pedido?.method ?? "GET";
    const { pathname, searchParams } = new URL(url, "http://localhost");
    const corpo = typeof pedido?.body === "string" ? JSON.parse(pedido.body) : null;

    if (metodo === "GET" && pathname === "/api/produtos") {
      const categoria = searchParams.get("categoria");
      const lista = produtos.filter((p) => !categoria || p.categoria === categoria);
      return resposta(200, {
        produtos: lista,
        total: lista.length,
        pagina: Number(searchParams.get("page")),
        limite: 10,
        totalPaginas: opcoes.totalPaginas ?? 1,
      });
    }
    if (metodo === "POST" && pathname === "/api/produtos") {
      if (opcoes.erroAoCriar) return resposta(400, opcoes.erroAoCriar);
      const produto = { ...corpo, _id: "novo", publicado: false };
      produtos.push(produto);
      return resposta(201, { produto });
    }

    const id = pathname.split("/")[3];
    const produto = produtos.find((p) => p._id === id);
    if (produto && (metodo === "PUT" || metodo === "PATCH")) {
      Object.assign(produto, corpo);
      return resposta(200, { produto });
    }
    if (produto && metodo === "DELETE") {
      produtos = produtos.filter((p) => p._id !== id);
      return resposta(204, null);
    }
    return resposta(404, { erro: "Não encontrado." });
  });

  vi.stubGlobal("fetch", fetchFalso);
  return fetchFalso;
}

type FetchFalso = ReturnType<typeof apiFalsa>;

// Pedidos feitos com um método
const pedidos = (fetchFalso: FetchFalso, metodo: string) =>
  fetchFalso.mock.calls.filter(([, opcoes]) => (opcoes?.method ?? "GET") === metodo);

// Parâmetros do último GET (ex.: { page: "1", sort: "stock" })
function ultimaLista(fetchFalso: FetchFalso) {
  const [url] = pedidos(fetchFalso, "GET").at(-1)!;
  return Object.fromEntries(new URL(url, "http://localhost").searchParams);
}

const corpoDe = (chamada: FetchFalso["mock"]["calls"][number]) => JSON.parse(String(chamada[1]?.body));

function abrir(perfil: Perfil = "gestor") {
  const user = { _id: "1", nome: "Marta Gomes", username: "x", email: "x@example.com", perfil, estado: "ativa" as const };
  render(
    <MemoryRouter initialEntries={["/backoffice/produtos"]}>
      <AuthContext value={sessaoFalsa(user)}>
        <AppRoutes />
      </AuthContext>
    </MemoryRouter>,
  );
}

const linha = async (nome: string) => (await screen.findByRole("cell", { name: nome })).closest("tr") as HTMLElement;
const escrever = (nome: string, valor: string) =>
  fireEvent.change(screen.getByLabelText(nome), { target: { value: valor } });
const clicar = (nome: string) => fireEvent.click(screen.getByRole("button", { name: nome }));

// Preenche o formulário de um produto novo
function preencher(preco: string, stock: string) {
  escrever("Nome", "Pack de 6 postais");
  escrever("Descrição", "Postais com peças da coleção.");
  escrever("Categoria", "postais");
  escrever("Preço (€)", preco);
  escrever("Stock", stock);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Backoffice: lista de produtos", () => {
  it("mostra categoria, preço, stock e estado (mockup bo-produtos)", async () => {
    apiFalsa(PRODUTOS);
    abrir();

    const elmo = within(await linha("Mini elmo"));
    expect(elmo.getByText("Réplicas")).toBeInTheDocument();
    expect(elmo.getByText("29,90 €")).toBeInTheDocument();
    expect(elmo.getByText("2")).toHaveClass("alerta"); // stock baixo
    expect(elmo.getByText("Publicado")).toBeInTheDocument();

    const catalogo = within(await linha("Catálogo do museu"));
    expect(catalogo.getByText("18,00 €")).toBeInTheDocument();
    expect(catalogo.getByText("30")).not.toHaveClass("alerta");
    expect(catalogo.getByText("Rascunho")).toBeInTheDocument();
    expect(screen.getByText("A mostrar 1–2 de 2 produtos")).toBeInTheDocument();
  });

  it("stock 0 aparece como 'Esgotado'", async () => {
    apiFalsa([{ ...PRODUTOS[0], stock: 0 }]);
    abrir();

    expect(within(await linha("Mini elmo")).getByText("Esgotado")).toBeInTheDocument();
  });

  it("pesquisa, filtros e ordenação vão no mesmo pedido", async () => {
    const fetchFalso = apiFalsa(PRODUTOS);
    abrir();
    await linha("Mini elmo");
    expect(ultimaLista(fetchFalso)).toEqual({ page: "1", sort: "stock" });

    escrever("Pesquisar", "  livro ");
    escrever("Filtrar por categoria", "livros");
    escrever("Estado", "false");
    escrever("Ordenar por", "-preco");

    await waitFor(() =>
      expect(ultimaLista(fetchFalso)).toEqual({
        page: "1",
        sort: "-preco",
        q: "livro",
        categoria: "livros",
        publicado: "false",
      }),
    );
  });

  it("muda de página", async () => {
    const fetchFalso = apiFalsa(PRODUTOS, { totalPaginas: 2 });
    abrir();
    await linha("Mini elmo");

    clicar("Seguinte");

    await waitFor(() => expect(ultimaLista(fetchFalso).page).toBe("2"));
  });

  it("sem resultados: 'Limpar filtros' volta a mostrar tudo", async () => {
    apiFalsa(PRODUTOS);
    abrir();
    await linha("Mini elmo");

    escrever("Filtrar por categoria", "outros");
    expect(await screen.findByText("Nenhum produto encontrado.")).toBeInTheDocument();

    clicar("Limpar filtros");
    expect(await linha("Mini elmo")).toBeInTheDocument();
  });

  it("textoPreco mostra sempre os cêntimos", () => {
    expect(textoPreco(0)).toBe("0,00 €");
    expect(textoPreco(6.5)).toBe("6,50 €");
  });
});

describe("Backoffice: criar e editar produtos", () => {
  it("cria com o preço escrito com vírgula e o produto aparece em rascunho", async () => {
    const fetchFalso = apiFalsa(PRODUTOS);
    abrir();
    await linha("Mini elmo");

    preencher("6,50", "80");
    clicar("Criar produto");

    expect(await screen.findByText(/Produto criado em rascunho/)).toBeInTheDocument();
    expect(corpoDe(pedidos(fetchFalso, "POST")[0])).toEqual({
      nome: "Pack de 6 postais",
      descricao: "Postais com peças da coleção.",
      categoria: "postais",
      preco: 6.5,
      stock: 80,
      imagem: { url: "", creditos: "" },
    });
    expect(within(await linha("Pack de 6 postais")).getByText("Rascunho")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Editar produto" })).toBeInTheDocument();
  });

  it.each([
    ["preço negativo", "-1", "10", "O preço não pode ser negativo."],
    ["preço vazio", "", "10", "Escreve o preço, ex.: 24,90."],
    ["preço com letras", "dez", "10", "Escreve o preço, ex.: 24,90."],
    ["stock decimal", "10", "2,5", "O stock tem de ser um número inteiro."],
    ["stock vazio", "10", "", "O stock tem de ser um número inteiro."],
    ["stock negativo", "10", "-3", "O stock não pode ser negativo."],
  ])("%s: mostra o erro e não chega à API", async (_nome, preco, stock, mensagem) => {
    const fetchFalso = apiFalsa(PRODUTOS);
    abrir();
    await linha("Mini elmo");

    preencher(preco, stock);
    clicar("Criar produto");

    expect(screen.getByText(mensagem)).toBeInTheDocument();
    expect(pedidos(fetchFalso, "POST")).toHaveLength(0);
  });

  it("um erro da API aparece no campo certo", async () => {
    const mensagem = "O preço pode ter no máximo 2 casas decimais.";
    apiFalsa(PRODUTOS, { erroAoCriar: { erro: "Dados inválidos.", erros: [{ campo: "preco", mensagem }] } });
    abrir();
    await linha("Mini elmo");

    preencher("9,999", "10");
    clicar("Criar produto");

    expect(await screen.findByText(mensagem)).toBeInTheDocument();
    expect(screen.getByLabelText("Preço (€)")).toHaveAttribute("aria-invalid", "true");
  });

  it("edita: abre os dados do produto, guarda com PUT e a lista atualiza", async () => {
    const fetchFalso = apiFalsa(PRODUTOS);
    abrir();
    await linha("Mini elmo");

    clicar("Editar Mini elmo");
    expect(screen.getByLabelText("Preço (€)")).toHaveValue("29,90");
    expect(screen.getByLabelText("Stock")).toHaveValue("2");

    escrever("Stock", "12");
    clicar("Guardar");

    expect(await screen.findByText("Produto guardado.")).toBeInTheDocument();
    const put = pedidos(fetchFalso, "PUT")[0];
    expect(put[0]).toBe("/api/produtos/p1");
    expect(corpoDe(put)).toMatchObject({ preco: 29.9, stock: 12 });
    expect(within(await linha("Mini elmo")).getByText("12")).toBeInTheDocument();
  });
});

describe("Backoffice: publicar e remover produtos", () => {
  it("publica um rascunho (PATCH) e a etiqueta muda", async () => {
    const fetchFalso = apiFalsa(PRODUTOS);
    abrir();
    await linha("Mini elmo");

    clicar("Publicar Catálogo do museu");

    expect(await screen.findByText("“Catálogo do museu” publicado na loja.")).toBeInTheDocument();
    const patch = pedidos(fetchFalso, "PATCH")[0];
    expect(patch[0]).toBe("/api/produtos/p2/publicacao");
    expect(corpoDe(patch)).toEqual({ publicado: true });
    expect(within(await linha("Catálogo do museu")).getByText("Publicado")).toBeInTheDocument();
  });

  it("remover pede confirmação; só apaga depois do 'Sim'", async () => {
    const fetchFalso = apiFalsa(PRODUTOS);
    abrir();
    await linha("Mini elmo");

    clicar("Remover Mini elmo");
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(pedidos(fetchFalso, "DELETE")).toHaveLength(0);

    clicar("Sim, remover");
    expect(await screen.findByText("Produto “Mini elmo” removido.")).toBeInTheDocument();
    expect(pedidos(fetchFalso, "DELETE")[0][0]).toBe("/api/produtos/p1");
    await linha("Catálogo do museu");
    expect(screen.queryByRole("cell", { name: "Mini elmo" })).not.toBeInTheDocument();
  });

  it("o Utilizador não abre este ecrã", () => {
    const fetchFalso = apiFalsa(PRODUTOS);
    abrir("utilizador");

    expect(screen.getByRole("heading", { name: "Sem permissão" })).toBeInTheDocument();
    expect(fetchFalso).not.toHaveBeenCalled();
  });
});