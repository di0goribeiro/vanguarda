import { describe, it, expect, afterEach, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AuthContext } from "../src/contexts/AuthContext";
import AppRoutes from "../src/routes/AppRoutes";
import type { Ponto } from "../src/types/ponto";
import { textoDuracao, type Percurso, type PontoDoPercurso } from "../src/types/percurso";
import { sessaoFalsa } from "./sessaoFalsa";

const SALA1 = { _id: "s1", nome: "Idade Média", piso: 0, publicado: true };
const SALA2 = { _id: "s2", nome: "Armaduras", piso: 1, publicado: true };
const SALA_RASCUNHO = { _id: "s9", nome: "Sala nova", piso: 2, publicado: false };

// Ponto como vem dentro de um percurso
function pontoDoPercurso(id: string, titulo: string, extra: Partial<PontoDoPercurso> = {}): PontoDoPercurso {
  return {
    _id: id,
    titulo,
    categoria: "armas-brancas",
    imagem: { url: `/uploads/${id}.jpg`, creditos: "Wikimedia Commons" },
    publicado: true,
    sala: SALA1,
    ...extra,
  };
}

// Ordem do percurso de propósito fora da ordem alfabética: Elmo, Espada, Armadura
const ELMO = pontoDoPercurso("p2", "Elmo de cavaleiro", { sala: SALA2 });
const ESPADA = pontoDoPercurso("p1", "Espada longa");
const ARMADURA = pontoDoPercurso("p3", "Armadura completa", { sala: SALA2 });

const CAVALEIROS: Percurso = {
  _id: "c1",
  nome: "Cavaleiros medievais",
  descricao: "Conhece as armas e as proteções de um cavaleiro do século XV.",
  duracaoMin: 20,
  pontos: [ELMO, ESPADA, ARMADURA],
  publicado: true,
};

const POLVORA: Percurso = {
  _id: "c2",
  nome: "Da espada à pólvora",
  descricao: "Das lâminas às primeiras armas de fogo.",
  duracaoMin: 90,
  pontos: [ESPADA],
  publicado: true,
};

// Página completa de um ponto (GET /api/pontos/:id)
function pontoCompleto(p: PontoDoPercurso): Ponto {
  return {
    _id: p._id,
    titulo: p.titulo,
    descricao: `Descrição de ${p.titulo}.`,
    categoria: p.categoria,
    sala: p.sala ?? SALA1,
    imagem: p.imagem,
    galeria: [],
    documentos: [],
    publicado: p.publicado,
  };
}

function resposta(status: number, corpo: object) {
  return new Response(JSON.stringify(corpo), { status });
}

interface Opcoes {
  percursos?: Percurso[];
  status?: number; // força a resposta de GET /api/percursos e /api/percursos/:id (ex.: 404 ou 500)
}

// API falsa do guia: percursos e pontos
function apiFalsa(opcoes: Opcoes = {}) {
  const percursos = opcoes.percursos ?? [CAVALEIROS, POLVORA];

  const fetchFalso = vi.fn(async (url: string) => {
    const { pathname } = new URL(url, "http://localhost");

    if (pathname.startsWith("/api/percursos")) {
      if (opcoes.status === 404) return resposta(404, { erro: "Percurso não encontrado." });
      if (opcoes.status === 500) return resposta(500, { erro: "Erro interno do servidor" });
    }
    if (pathname === "/api/percursos") {
      return resposta(200, { percursos, total: percursos.length, pagina: 1, limite: 50, totalPaginas: 1 });
    }
    if (pathname.startsWith("/api/percursos/")) {
      const id = decodeURIComponent(pathname.split("/")[3]);
      const percurso = percursos.find((p) => p._id === id);
      return percurso ? resposta(200, { percurso }) : resposta(404, { erro: "Percurso não encontrado." });
    }
    if (pathname.startsWith("/api/pontos/")) {
      const id = pathname.split("/")[3];
      const ponto = [ELMO, ESPADA, ARMADURA].find((p) => p._id === id);
      return ponto ? resposta(200, { ponto: pontoCompleto(ponto) }) : resposta(404, { erro: "Ponto não encontrado." });
    }
    return resposta(404, { erro: "Rota não encontrada" });
  });

  vi.stubGlobal("fetch", fetchFalso);
  return fetchFalso;
}

// Endereços pedidos à API (caminho + query)
function pedidos(fetchFalso: ReturnType<typeof apiFalsa>) {
  return fetchFalso.mock.calls.map(([url]) => {
    const u = new URL(url, "http://localhost");
    return u.pathname + u.search;
  });
}

// Abre o endereço como visitante ou com a sessão de um Gestor
function abrir(endereco: string, comSessao = false) {
  const user = comSessao
    ? { _id: "1", nome: "Gestor", username: "gestor.demo", email: "g@example.com", perfil: "gestor" as const, estado: "ativa" as const }
    : null;

  render(
    <MemoryRouter initialEntries={[endereco]}>
      <AuthContext value={sessaoFalsa(user)}>
        <AppRoutes />
      </AuthContext>
    </MemoryRouter>,
  );
}

// Títulos dos pontos do percurso, pela ordem do ecrã
async function titulosDosPontos() {
  const lista = await screen.findByRole("list", { name: "Pontos do percurso, por ordem" });
  return within(lista)
    .getAllByRole("listitem")
    .map((li) => li.querySelector("b")?.textContent);
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Guia: lista de percursos (T38)", () => {
  it("mostra os percursos publicados, sem sessão, com nº de pontos e duração", async () => {
    const fetchFalso = apiFalsa();
    abrir("/guia/percursos");

    expect(await screen.findByRole("heading", { level: 1, name: "Percursos" })).toBeInTheDocument();
    const cartao = await screen.findByRole("link", { name: /Cavaleiros medievais/ });
    expect(cartao).toHaveAttribute("href", "/guia/percursos/c1");
    expect(within(cartao).getByText("3 pontos · 20 min")).toBeInTheDocument();
    expect(screen.getByText("1 ponto · 1 h 30 min")).toBeInTheDocument();
    expect(pedidos(fetchFalso)).toContain("/api/percursos?publicado=true&limit=50&sort=nome");
  });

  it("o cartão usa a imagem do 1.º ponto do percurso", async () => {
    apiFalsa();
    abrir("/guia/percursos");

    const cartao = await screen.findByRole("link", { name: /Cavaleiros medievais/ });
    expect(cartao.querySelector("img")).toHaveAttribute("src", "/uploads/p2.jpg");
  });

  it("o separador Percursos do menu abre a lista", async () => {
    apiFalsa();
    abrir("/guia/loja");

    fireEvent.click(screen.getByRole("link", { name: "Percursos" }));
    expect(await screen.findByRole("link", { name: /Cavaleiros medievais/ })).toBeInTheDocument();
  });

  it("esconde percursos sem peças para ver e avisa quando não há nenhum", async () => {
    const vazio = { ...POLVORA, pontos: [{ ...ESPADA, publicado: false }] };
    apiFalsa({ percursos: [vazio] });
    abrir("/guia/percursos", true);

    expect(await screen.findByText("Ainda não há percursos para fazer. Volta mais tarde.")).toBeInTheDocument();
    expect(screen.queryByText("Da espada à pólvora")).not.toBeInTheDocument();
  });

  it("erro da API: mostra a mensagem e Tentar outra vez", async () => {
    const fetchFalso = apiFalsa({ status: 500 });
    abrir("/guia/percursos");

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    const antes = fetchFalso.mock.calls.length;
    fireEvent.click(screen.getByRole("button", { name: /Tentar outra vez/ }));
    await vi.waitFor(() => expect(fetchFalso.mock.calls.length).toBe(antes + 1));
  });
});

describe("Guia: um percurso (T38)", () => {
  it("abre a partir do cartão e mostra nome, descrição e duração", async () => {
    apiFalsa();
    abrir("/guia/percursos");

    fireEvent.click(await screen.findByRole("link", { name: /Cavaleiros medievais/ }));
    expect(await screen.findByRole("heading", { level: 1, name: "Cavaleiros medievais" })).toBeInTheDocument();
    expect(screen.getByText(CAVALEIROS.descricao)).toBeInTheDocument();
    expect(screen.getByText("Duração estimada: 20 min · 3 pontos")).toBeInTheDocument();
  });

  it("os pontos aparecem pela ordem definida no percurso", async () => {
    apiFalsa();
    abrir("/guia/percursos/c1");

    expect(await titulosDosPontos()).toEqual(["Elmo de cavaleiro", "Espada longa", "Armadura completa"]);
  });

  it("cada ponto mostra a sala e abre a sua página dentro do percurso", async () => {
    apiFalsa();
    abrir("/guia/percursos/c1");

    const elmo = await screen.findByRole("link", { name: /Elmo de cavaleiro/ });
    expect(within(elmo).getByText("Armaduras")).toBeInTheDocument();
    expect(elmo).toHaveAttribute("href", "/guia/pontos/p2?percurso=c1");
  });

  it("Começar percurso abre o 1.º ponto com \"1 de 3\"", async () => {
    apiFalsa();
    abrir("/guia/percursos/c1");

    fireEvent.click(await screen.findByRole("link", { name: "Começar percurso" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Elmo de cavaleiro" })).toBeInTheDocument();
    expect(await screen.findByText("1 de 3")).toBeInTheDocument();
  });

  it("com sessão, esconde pontos em rascunho e de salas em rascunho", async () => {
    const comRascunhos = {
      ...CAVALEIROS,
      pontos: [ELMO, { ...ESPADA, publicado: false }, { ...ARMADURA, sala: SALA_RASCUNHO }],
    };
    apiFalsa({ percursos: [comRascunhos] });
    abrir("/guia/percursos/c1", true);

    expect(await titulosDosPontos()).toEqual(["Elmo de cavaleiro"]);
    expect(screen.getByText("Duração estimada: 20 min · 1 ponto")).toBeInTheDocument();
  });

  it("no PC a lista dos percursos fica ao lado, com o aberto marcado", async () => {
    apiFalsa();
    abrir("/guia/percursos/c1");

    const lado = await screen.findByRole("complementary", { name: "Todos os percursos" });
    const aberto = await within(lado).findByRole("link", { name: /Cavaleiros medievais/ });
    expect(aberto).toHaveAttribute("aria-current", "page");
    expect(within(lado).getByRole("link", { name: /Da espada à pólvora/ })).not.toHaveAttribute("aria-current");
  });

  it("percurso sem peças para ver: avisa e não mostra Começar", async () => {
    apiFalsa({ percursos: [{ ...CAVALEIROS, pontos: [{ ...ESPADA, publicado: false }] }] });
    abrir("/guia/percursos/c1", true);

    expect(await screen.findByText("Este percurso ainda não tem peças para ver. Volta mais tarde.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Começar percurso" })).not.toBeInTheDocument();
  });

  it("404: mostra \"Percurso não encontrado\" e o link para os percursos", async () => {
    apiFalsa();
    abrir("/guia/percursos/naoexiste");

    expect(await screen.findByRole("heading", { level: 1, name: "Percurso não encontrado" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver os percursos" })).toHaveAttribute("href", "/guia/percursos");
  });

  it("com sessão, um percurso em rascunho também não aparece no guia", async () => {
    apiFalsa({ percursos: [{ ...CAVALEIROS, publicado: false }] });
    abrir("/guia/percursos/c1", true);

    expect(await screen.findByRole("heading", { level: 1, name: "Percurso não encontrado" })).toBeInTheDocument();
    expect(screen.queryByText("Elmo de cavaleiro")).not.toBeInTheDocument();
  });

  it("erro da API: mostra a mensagem e Tentar outra vez", async () => {
    apiFalsa({ status: 500 });
    abrir("/guia/percursos/c1");

    expect(await screen.findByRole("heading", { level: 1, name: "Percurso" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /Tentar outra vez/ }).length).toBeGreaterThan(0);
  });

  it("o id do endereço vai codificado no pedido à API", async () => {
    const fetchFalso = apiFalsa();
    abrir("/guia/percursos/c1%3Fx%3D1");

    await screen.findByRole("heading", { level: 1, name: "Percurso não encontrado" });
    expect(pedidos(fetchFalso)).toContain("/api/percursos/c1%3Fx%3D1");
  });

  it("duração em horas e minutos", () => {
    expect(textoDuracao(45)).toBe("45 min");
    expect(textoDuracao(60)).toBe("1 h");
    expect(textoDuracao(90)).toBe("1 h 30 min");
  });
});

describe("Guia: ponto aberto a partir de um percurso (T38)", () => {
  it("mostra o percurso, a posição e os botões Anterior e Seguinte", async () => {
    apiFalsa();
    abrir("/guia/pontos/p1?percurso=c1");

    const caixa = await screen.findByRole("navigation", { name: "Percurso" });
    expect(within(caixa).getByRole("link", { name: "Percurso: Cavaleiros medievais" })).toHaveAttribute("href", "/guia/percursos/c1");
    expect(within(caixa).getByText("2 de 3")).toBeInTheDocument();
    expect(within(caixa).getByRole("link", { name: "← Anterior" })).toHaveAttribute("href", "/guia/pontos/p2?percurso=c1");
    expect(within(caixa).getByRole("link", { name: "Seguinte →" })).toHaveAttribute("href", "/guia/pontos/p3?percurso=c1");
  });

  it("1.º ponto sem Anterior; último ponto com Voltar ao percurso", async () => {
    apiFalsa();
    abrir("/guia/pontos/p2?percurso=c1");

    let caixa = await screen.findByRole("navigation", { name: "Percurso" });
    expect(within(caixa).queryByRole("link", { name: "← Anterior" })).not.toBeInTheDocument();

    // Vai até ao fim com o Seguinte
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    fireEvent.click(within(caixa).getByRole("link", { name: "Seguinte →" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Espada longa" })).toBeInTheDocument();
    caixa = await screen.findByRole("navigation", { name: "Percurso" });
    fireEvent.click(within(caixa).getByRole("link", { name: "Seguinte →" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Armadura completa" })).toBeInTheDocument();

    caixa = await screen.findByRole("navigation", { name: "Percurso" });
    expect(within(caixa).getByText("3 de 3")).toBeInTheDocument();
    expect(within(caixa).queryByRole("link", { name: "Seguinte →" })).not.toBeInTheDocument();
    expect(within(caixa).getByRole("link", { name: "Voltar ao percurso" })).toHaveAttribute("href", "/guia/percursos/c1");
    expect(scrollTo).toHaveBeenCalledWith(0, 0); // a página nova abre no topo
  });

  it("sem ?percurso= a página do ponto não pede percursos", async () => {
    const fetchFalso = apiFalsa();
    abrir("/guia/pontos/p1");

    expect(await screen.findByRole("heading", { level: 1, name: "Espada longa" })).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Percurso" })).not.toBeInTheDocument();
    expect(pedidos(fetchFalso).some((p) => p.startsWith("/api/percursos"))).toBe(false);
  });

  it("percurso que não existe ou sem este ponto: a página do ponto abre sem a caixa", async () => {
    const fetchFalso = apiFalsa({ percursos: [POLVORA] });
    abrir("/guia/pontos/p2?percurso=c2");

    expect(await screen.findByRole("heading", { level: 1, name: "Elmo de cavaleiro" })).toBeInTheDocument();
    await vi.waitFor(() => expect(pedidos(fetchFalso)).toContain("/api/percursos/c2"));
    expect(screen.queryByRole("navigation", { name: "Percurso" })).not.toBeInTheDocument();
  });

  it("com sessão, um percurso em rascunho não mostra a caixa", async () => {
    const fetchFalso = apiFalsa({ percursos: [{ ...CAVALEIROS, publicado: false }] });
    abrir("/guia/pontos/p1?percurso=c1", true);

    expect(await screen.findByRole("heading", { level: 1, name: "Espada longa" })).toBeInTheDocument();
    await vi.waitFor(() => expect(pedidos(fetchFalso)).toContain("/api/percursos/c1"));
    expect(screen.queryByRole("navigation", { name: "Percurso" })).not.toBeInTheDocument();
  });
});
