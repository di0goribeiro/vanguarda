import { describe, it, expect, afterEach, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AuthContext } from "../src/contexts/AuthContext";
import AppRoutes from "../src/routes/AppRoutes";
import type { Sala } from "../src/types/sala";
import type { Perfil } from "../src/types/user";
import { sessaoFalsa } from "./sessaoFalsa";

const SALAS: Sala[] = [
  {
    _id: "s1",
    nome: "Sala 1 · Idade Média",
    descricao: "Espadas, maças e bestas dos séculos XI a XIV.",
    piso: 0,
    imagem: { url: "", creditos: "" },
    publicado: true,
    totalPontos: 2,
  },
  {
    _id: "s2",
    nome: "Sala 2 · Armaduras",
    descricao: "Elmos, couraças e armaduras completas dos séculos XV e XVI.",
    piso: 1,
    imagem: { url: "/uploads/armaduras.jpg", creditos: "Wikimedia Commons, CC BY-SA 4.0" },
    publicado: false,
    totalPontos: 0,
  },
];

function resposta(status: number, corpo: object | null) {
  return new Response(corpo === null ? null : JSON.stringify(corpo), { status });
}

// API falsa com as salas em memória: listar, criar, editar, publicar, remover e upload.
// totalPaginas: para testar a paginação. erros: resposta de erro forçada para um pedido (ex.: "DELETE").
function apiDasSalas(iniciais: Sala[], opcoes: { totalPaginas?: number; erros?: Record<string, [number, object]> } = {}) {
  let salas = iniciais.map((s) => ({ ...s }));
  let novas = 0;

  const fetchFalso = vi.fn(async (url: string, pedido?: RequestInit) => {
    const metodo = pedido?.method ?? "GET";
    const { pathname, searchParams } = new URL(url, "http://localhost");
    const corpo = typeof pedido?.body === "string" ? JSON.parse(pedido.body) : null;
    const forcado = opcoes.erros?.[metodo];
    if (forcado && pathname.startsWith("/api/salas")) return resposta(...forcado);

    if (metodo === "GET" && pathname === "/api/salas") {
      const q = searchParams.get("q")?.toLowerCase() ?? "";
      const publicado = searchParams.get("publicado");
      const lista = salas.filter(
        (s) => s.nome.toLowerCase().includes(q) && (publicado === null || String(s.publicado) === publicado),
      );
      const pagina = Number(searchParams.get("page"));
      return resposta(200, {
        salas: lista,
        total: lista.length,
        pagina,
        limite: 10,
        totalPaginas: opcoes.totalPaginas ?? 1,
      });
    }
    if (metodo === "POST" && pathname === "/api/salas") {
      novas++;
      const sala = { ...corpo, _id: `nova${novas}`, publicado: false, totalPontos: 0 };
      salas.push(sala);
      return resposta(201, { sala });
    }
    const id = pathname.split("/")[3];
    const sala = salas.find((s) => s._id === id);
    if (sala && metodo === "PUT") {
      Object.assign(sala, corpo);
      return resposta(200, { sala });
    }
    if (sala && metodo === "PATCH") {
      sala.publicado = corpo.publicado;
      return resposta(200, { sala });
    }
    if (sala && metodo === "DELETE") {
      salas = salas.filter((s) => s._id !== id);
      return resposta(204, null);
    }
    if (metodo === "POST" && pathname === "/api/uploads/imagens") {
      return resposta(201, { url: "/uploads/nova.png", tipo: "image/png", tamanho: 4 });
    }
    return resposta(404, { erro: "Não encontrado." });
  });

  vi.stubGlobal("fetch", fetchFalso);
  return fetchFalso;
}

// Pedidos feitos com um método (e, se indicado, um url que começa por...)
function pedidos(fetchFalso: ReturnType<typeof apiDasSalas>, metodo: string, inicio = "/api/salas") {
  return fetchFalso.mock.calls.filter(([u, o]) => (o?.method ?? "GET") === metodo && u.startsWith(inicio));
}

function abrir(perfil: Perfil = "gestor") {
  const user = {
    _id: "1",
    nome: "Marta Gomes",
    username: "gestor.demo",
    email: "g@example.com",
    perfil,
    estado: "ativa" as const,
  };
  render(
    <MemoryRouter initialEntries={["/backoffice/salas"]}>
      <AuthContext value={sessaoFalsa(user)}>
        <AppRoutes />
      </AuthContext>
    </MemoryRouter>,
  );
}

// Linha da tabela com o nome da sala
const linha = async (nome: string) => (await screen.findByRole("cell", { name: nome })).closest("tr") as HTMLElement;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Backoffice: lista de salas", () => {
  it("mostra nome, piso, nº de pontos e estado de cada sala", async () => {
    apiDasSalas(SALAS);
    abrir();

    const primeira = within(await linha("Sala 1 · Idade Média"));
    expect(primeira.getByText("R/C")).toBeInTheDocument();
    expect(primeira.getByText("2")).toBeInTheDocument();
    expect(primeira.getByText("Publicada")).toBeInTheDocument();

    const segunda = within(await linha("Sala 2 · Armaduras"));
    expect(segunda.getByText("1.º piso")).toBeInTheDocument();
    expect(segunda.getByText("Rascunho")).toBeInTheDocument();
    expect(screen.getByText(/2 salas/)).toBeInTheDocument();
  });

  it("pesquisa pelo nome (pede à API com q)", async () => {
    const fetchFalso = apiDasSalas(SALAS);
    abrir();
    await linha("Sala 1 · Idade Média");

    fireEvent.change(screen.getByLabelText("Pesquisar"), { target: { value: "armad" } });

    await vi.waitFor(() => expect(screen.queryByRole("cell", { name: "Sala 1 · Idade Média" })).not.toBeInTheDocument());
    expect(await screen.findByRole("cell", { name: "Sala 2 · Armaduras" })).toBeInTheDocument();
    const urls = pedidos(fetchFalso, "GET").map(([u]) => u);
    expect(urls.at(-1)).toContain("q=armad");
  });

  it("filtro por estado e ordenação vão no pedido", async () => {
    const fetchFalso = apiDasSalas(SALAS);
    abrir();
    await linha("Sala 1 · Idade Média");

    fireEvent.change(screen.getByLabelText("Estado"), { target: { value: "false" } });
    await vi.waitFor(() => expect(screen.queryByRole("cell", { name: "Sala 1 · Idade Média" })).not.toBeInTheDocument());

    fireEvent.change(screen.getByLabelText("Ordenar por"), { target: { value: "-nome" } });
    await vi.waitFor(() => {
      const ultimo = pedidos(fetchFalso, "GET").at(-1)?.[0];
      expect(ultimo).toContain("publicado=false");
      expect(ultimo).toContain("sort=-nome");
    });
  });

  it("paginação: 'Seguinte' pede a página 2", async () => {
    const fetchFalso = apiDasSalas(SALAS, { totalPaginas: 2 });
    abrir();
    await linha("Sala 1 · Idade Média");
    expect(screen.getByText("Página 1 de 2")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Anterior" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Seguinte" }));

    expect(await screen.findByText("Página 2 de 2")).toBeInTheDocument();
    expect(pedidos(fetchFalso, "GET").at(-1)?.[0]).toContain("page=2");
  });

  it("sem salas mostra 'Ainda não há salas.'", async () => {
    apiDasSalas([]);
    abrir();

    expect(await screen.findByText("Ainda não há salas.")).toBeInTheDocument();
  });

  it("erro ao carregar mostra 'Tentar outra vez'", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => resposta(500, { erro: "Erro interno do servidor" })),
    );
    abrir();

    expect(await screen.findByRole("alert")).toHaveTextContent("Erro interno do servidor");
    expect(screen.getByRole("button", { name: "Tentar outra vez" })).toBeInTheDocument();
  });
});

describe("Backoffice: criar e editar salas", () => {
  it("criar sala: envia os dados, confirma e a sala aparece na lista em rascunho", async () => {
    const fetchFalso = apiDasSalas(SALAS);
    abrir("utilizador");
    await linha("Sala 1 · Idade Média");

    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Sala 3 · Pólvora" } });
    fireEvent.change(screen.getByLabelText("Descrição"), { target: { value: "Arcabuzes, mosquetes e pistolas." } });
    fireEvent.change(screen.getByLabelText("Piso"), { target: { value: "-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Criar sala" }));

    expect(await screen.findByText(/Sala criada em rascunho/)).toBeInTheDocument();
    const [, post] = pedidos(fetchFalso, "POST")[0];
    expect(JSON.parse(String(post?.body))).toMatchObject({ nome: "Sala 3 · Pólvora", piso: -1 });

    const nova = within(await linha("Sala 3 · Pólvora"));
    expect(nova.getByText("Cave -1")).toBeInTheDocument();
    expect(nova.getByText("Rascunho")).toBeInTheDocument();
    // O formulário passa a editar a sala criada
    expect(screen.getByRole("heading", { name: "Editar sala" })).toBeInTheDocument();
  });

  it("validação no browser: nome curto e imagem sem créditos não chegam à API", async () => {
    const fetchFalso = apiDasSalas(SALAS);
    abrir();
    await linha("Sala 1 · Idade Média");

    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "S" } });
    fireEvent.click(screen.getByRole("button", { name: "Criar sala" }));
    expect(screen.getByText("O nome tem de ter pelo menos 2 letras.")).toBeInTheDocument();
    expect(screen.getByLabelText("Nome")).toHaveAttribute("aria-invalid", "true");

    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Sala 3" } });
    fireEvent.change(screen.getByLabelText("Descrição"), { target: { value: "Arcabuzes e mosquetes." } });
    fireEvent.change(screen.getByLabelText(/escolhe um ficheiro/), {
      target: { files: [new File([new Uint8Array(4)], "polvora.png", { type: "image/png" })] },
    });
    await screen.findByText(/Imagem enviada/);
    fireEvent.click(screen.getByRole("button", { name: "Criar sala" }));
    expect(screen.getByText("Indica a fonte e a licença da imagem.")).toBeInTheDocument();

    expect(pedidos(fetchFalso, "POST")).toHaveLength(0);
  });

  it("editar: abre a sala no formulário, guarda com PUT e a lista atualiza", async () => {
    const fetchFalso = apiDasSalas(SALAS);
    abrir();

    fireEvent.click(await screen.findByRole("button", { name: "Editar Sala 2 · Armaduras" }));
    expect(screen.getByRole("heading", { name: "Editar sala" })).toBeInTheDocument();
    expect(screen.getByLabelText("Nome")).toHaveValue("Sala 2 · Armaduras");
    expect(screen.getByLabelText("Nome")).toHaveFocus();
    expect(screen.getByLabelText("Fonte e licença")).toHaveValue("Wikimedia Commons, CC BY-SA 4.0");

    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Sala 2 · Armaduras e elmos" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("Sala guardada.")).toBeInTheDocument();
    expect(pedidos(fetchFalso, "PUT")[0][0]).toBe("/api/salas/s2");
    expect(await screen.findByRole("cell", { name: "Sala 2 · Armaduras e elmos" })).toBeInTheDocument();
  });

  it("'Cancelar' volta a 'Nova sala' com o formulário vazio", async () => {
    apiDasSalas(SALAS);
    abrir();

    fireEvent.click(await screen.findByRole("button", { name: "Editar Sala 2 · Armaduras" }));
    fireEvent.click(within(screen.getByRole("heading", { name: "Editar sala" }).closest("form") as HTMLElement).getByRole("button", { name: "Cancelar" }));

    expect(screen.getByRole("heading", { name: "Nova sala" })).toBeInTheDocument();
    expect(screen.getByLabelText("Nome")).toHaveValue("");
  });

  it("erros da API aparecem no campo certo", async () => {
    apiDasSalas(SALAS, {
      erros: { PUT: [400, { erro: "Dados inválidos.", erros: [{ campo: "imagem.url", mensagem: "Link inválido." }] }] },
    });
    abrir();

    fireEvent.click(await screen.findByRole("button", { name: "Editar Sala 2 · Armaduras" }));
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("Dados inválidos.")).toBeInTheDocument();
    expect(screen.getByText("Link inválido.")).toBeInTheDocument();
  });
});

describe("Backoffice: remover e publicar salas", () => {
  it("remover pede confirmação; 'Cancelar' e Esc não apagam nada", async () => {
    const fetchFalso = apiDasSalas(SALAS);
    abrir();

    fireEvent.click(await screen.findByRole("button", { name: "Remover Sala 2 · Armaduras" }));
    const caixa = screen.getByRole("alertdialog", { name: "Remover a sala “Sala 2 · Armaduras”?" });
    expect(within(caixa).getByRole("button", { name: "Cancelar" })).toHaveFocus();

    fireEvent.click(within(caixa).getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Remover Sala 2 · Armaduras" }));
    fireEvent.keyDown(screen.getByRole("alertdialog"), { key: "Escape" });
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();

    expect(pedidos(fetchFalso, "DELETE")).toHaveLength(0);
  });

  it("remover confirmado: DELETE, mensagem e a sala sai da lista", async () => {
    const fetchFalso = apiDasSalas(SALAS);
    abrir();

    fireEvent.click(await screen.findByRole("button", { name: "Remover Sala 2 · Armaduras" }));
    fireEvent.click(screen.getByRole("button", { name: "Sim, remover" }));

    expect(await screen.findByText("Sala “Sala 2 · Armaduras” removida.")).toBeInTheDocument();
    expect(pedidos(fetchFalso, "DELETE")[0][0]).toBe("/api/salas/s2");
    await vi.waitFor(() => expect(screen.queryByRole("cell", { name: "Sala 2 · Armaduras" })).not.toBeInTheDocument());
  });

  it("sala com pontos: 'Remover' desativado; se a API recusar (409) aparece o erro", async () => {
    apiDasSalas(SALAS, {
      erros: { DELETE: [409, { erro: "Não é possível remover uma sala com pontos associados." }] },
    });
    abrir();

    expect(await screen.findByRole("button", { name: "Remover Sala 1 · Idade Média" })).toBeDisabled();

    // A lista pode estar desatualizada: a API tem a última palavra
    fireEvent.click(screen.getByRole("button", { name: "Remover Sala 2 · Armaduras" }));
    fireEvent.click(screen.getByRole("button", { name: "Sim, remover" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Não é possível remover uma sala com pontos associados.");
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("Gestor publica um rascunho (PATCH) e a etiqueta muda", async () => {
    const fetchFalso = apiDasSalas(SALAS);
    abrir("gestor");

    fireEvent.click(await screen.findByRole("button", { name: "Publicar Sala 2 · Armaduras" }));

    expect(await screen.findByText(/publicada. Já aparece no guia./)).toBeInTheDocument();
    const [url, patch] = pedidos(fetchFalso, "PATCH")[0];
    expect(url).toBe("/api/salas/s2/publicacao");
    expect(JSON.parse(String(patch?.body))).toEqual({ publicado: true });
    await vi.waitFor(async () => expect(within(await linha("Sala 2 · Armaduras")).getByText("Publicada")).toBeInTheDocument());
  });

  it("Utilizador: sem Publicar nem Remover, e só edita rascunhos", async () => {
    apiDasSalas(SALAS);
    abrir("utilizador");

    const publicada = within(await linha("Sala 1 · Idade Média"));
    expect(publicada.queryByRole("button", { name: /Editar/ })).not.toBeInTheDocument();
    expect(publicada.getByText("Só um Gestor edita")).toBeInTheDocument();

    const rascunho = within(await linha("Sala 2 · Armaduras"));
    expect(rascunho.getByRole("button", { name: "Editar Sala 2 · Armaduras" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Publicar|Remover/ })).not.toBeInTheDocument();
  });
});