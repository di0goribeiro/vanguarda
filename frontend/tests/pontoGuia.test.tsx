import { describe, it, expect, afterEach, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AuthContext } from "../src/contexts/AuthContext";
import AppRoutes from "../src/routes/AppRoutes";
import type { Layout, Ponto } from "../src/types/ponto";
import type { Sala } from "../src/types/sala";
import { sessaoFalsa } from "./sessaoFalsa";
 
// Layout publicado: lado a lado, documentos primeiro e galeria oculta
const LADO_A_LADO: Layout = {
  modelo: "lado-a-lado",
  seccoes: [
    { tipo: "documentos", visivel: true },
    { tipo: "descricao", visivel: true },
    { tipo: "galeria", visivel: false },
    { tipo: "video", visivel: true },
  ],
};
 
const SALA = { _id: "s1", nome: "Idade Média", piso: 0, publicado: true };
 
const ESPADA: Ponto = {
  _id: "p1",
  titulo: "Espada longa",
  descricao: "Espada de lâmina reta e dois gumes, com punho comprido.",
  categoria: "armas-brancas",
  sala: SALA,
  imagem: { url: "/uploads/espada.jpg", creditos: "Wikimedia Commons, domínio público" },
  galeria: [{ url: "/uploads/punho.jpg", creditos: "Foto de Ana Silva, CC BY 4.0" }],
  videoUrl: "https://www.youtube.com/watch?v=abc",
  documentos: [{ nome: "Ficha da espada", url: "/uploads/ficha.pdf" }],
  publicado: true,
  layoutPublicado: LADO_A_LADO,
};
 
const SALAS: Sala[] = [
  { _id: "s1", nome: "Idade Média", descricao: "Espadas e bestas.", piso: 0, publicado: true, totalPontos: 1, pontosPublicados: 1 },
];
 
function resposta(status: number, corpo: object) {
  return new Response(JSON.stringify(corpo), { status });
}
 
// API falsa do guia. "status" força a resposta do GET /api/pontos/:id (ex.: 404 ou 500).
function apiFalsa(opcoes: { ponto?: Ponto; status?: number } = {}) {
  const ponto = opcoes.ponto ?? ESPADA;
 
  const fetchFalso = vi.fn(async (url: string) => {
    const { pathname } = new URL(url, "http://localhost");
 
    if (pathname === "/api/salas") {
      return resposta(200, { salas: SALAS, total: 1, pagina: 1, limite: 50, totalPaginas: 1 });
    }
    if (pathname === "/api/pontos") {
      return resposta(200, { pontos: [ponto], total: 1, pagina: 1, limite: 12, totalPaginas: 1 });
    }
    if (pathname.startsWith("/api/pontos/")) {
      if (opcoes.status === 404) return resposta(404, { erro: "Ponto não encontrado." });
      if (opcoes.status === 500) return resposta(500, { erro: "Erro interno do servidor" });
      return resposta(200, { ponto });
    }
    return resposta(404, { erro: "Rota não encontrada" });
  });
 
  vi.stubGlobal("fetch", fetchFalso);
  return fetchFalso;
}
 
// Caminhos pedidos à API (ex.: "/api/pontos/p1")
function caminhos(fetchFalso: ReturnType<typeof apiFalsa>) {
  return fetchFalso.mock.calls.map(([url]) => new URL(url, "http://localhost").pathname);
}
 
// Abre o endereço como visitante (sem sessão) ou com a sessão de um Gestor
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
 
// Títulos das secções da página, pela ordem (a "Descrição" é só para o leitor de ecrã)
function titulosDasSeccoes() {
  return within(screen.getByRole("article"))
    .getAllByRole("heading", { level: 2 })
    .map((h) => h.textContent);
}
 
afterEach(() => {
  vi.unstubAllGlobals();
});
 
describe("Guia: página do ponto (T37)", () => {
  it("o endereço do QR Code abre a página do ponto, sem sessão", async () => {
    const fetchFalso = apiFalsa();
    abrir("/guia/pontos/p1");
 
    expect(await screen.findByRole("heading", { level: 1, name: "Espada longa" })).toBeInTheDocument();
    expect(screen.getByText("Armas brancas")).toBeInTheDocument();
    expect(screen.getByText(ESPADA.descricao)).toBeInTheDocument();
    expect(caminhos(fetchFalso)).toContain("/api/pontos/p1");
  });
 
  it("mostra a imagem com texto alternativo e a fonte (RNF09, RNF14)", async () => {
    apiFalsa();
    abrir("/guia/pontos/p1");
 
    expect(await screen.findByRole("img", { name: "Imagem de Espada longa" })).toHaveAttribute("src", "/uploads/espada.jpg");
    expect(screen.getByText("Fonte: Wikimedia Commons, domínio público")).toBeInTheDocument();
  });
 
  it("usa o layout publicado: modelo, ordem das secções e secções ocultas", async () => {
    apiFalsa();
    abrir("/guia/pontos/p1");
 
    await screen.findByRole("heading", { level: 1, name: "Espada longa" });
    expect(screen.getByRole("article")).toHaveClass("lado-a-lado");
    expect(titulosDasSeccoes()).toEqual(["Documentos", "Descrição", "Vídeo"]); // galeria oculta
    expect(screen.queryByRole("heading", { name: "Galeria" })).not.toBeInTheDocument();
  });
 
  it("modelo imagem em destaque", async () => {
    apiFalsa({ ponto: { ...ESPADA, layoutPublicado: { ...LADO_A_LADO, modelo: "destaque" } } });
    abrir("/guia/pontos/p1");
 
    await screen.findByRole("heading", { level: 1, name: "Espada longa" });
    expect(screen.getByRole("article")).toHaveClass("destaque");
  });
 
  it("sem layout publicado usa o de defeito: destaque e todas as secções", async () => {
    apiFalsa({ ponto: { ...ESPADA, layoutPublicado: undefined } });
    abrir("/guia/pontos/p1");
 
    await screen.findByRole("heading", { level: 1, name: "Espada longa" });
    expect(screen.getByRole("article")).toHaveClass("destaque");
    expect(titulosDasSeccoes()).toEqual(["Descrição", "Galeria", "Vídeo", "Documentos"]);
  });
 
  it("o vídeo abre noutro separador e o PDF fica com link", async () => {
    apiFalsa();
    abrir("/guia/pontos/p1");
 
    const video = await screen.findByRole("link", { name: "Ver vídeo no YouTube" });
    expect(video).toHaveAttribute("href", ESPADA.videoUrl);
    expect(video).toHaveAttribute("target", "_blank");
    expect(video).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.getByRole("link", { name: "Ficha da espada (PDF)" })).toHaveAttribute("href", "/uploads/ficha.pdf");
  });
 
  it("o link de voltar abre a sala do ponto", async () => {
    apiFalsa();
    abrir("/guia/pontos/p1");
 
    expect(await screen.findByRole("link", { name: "← Idade Média" })).toHaveAttribute("href", "/guia/salas?sala=s1");
  });
 
  it("a navegação do guia também abre a página: cartão da peça nas Salas", async () => {
    apiFalsa();
    abrir("/guia/salas");
 
    fireEvent.click(await screen.findByRole("link", { name: /Espada longa/ }));
 
    expect(await screen.findByRole("heading", { level: 1, name: "Espada longa" })).toBeInTheDocument();
    expect(screen.getByRole("article")).toBeInTheDocument();
  });
 
  it("ponto que não existe ou em rascunho (404 da API): Peça não encontrada", async () => {
    apiFalsa({ status: 404 });
    abrir("/guia/pontos/p9");
 
    expect(await screen.findByRole("heading", { level: 1, name: "Peça não encontrada" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver as salas" })).toHaveAttribute("href", "/guia/salas");
  });
 
  it("com sessão, um ponto em rascunho também não aparece no guia", async () => {
    apiFalsa({ ponto: { ...ESPADA, publicado: false } });
    abrir("/guia/pontos/p1", true);
 
    expect(await screen.findByRole("heading", { level: 1, name: "Peça não encontrada" })).toBeInTheDocument();
    expect(screen.queryByText(ESPADA.descricao)).not.toBeInTheDocument();
  });
 
  it("com sessão, um ponto de uma sala em rascunho também não aparece no guia", async () => {
    apiFalsa({ ponto: { ...ESPADA, sala: { ...SALA, publicado: false } } });
    abrir("/guia/pontos/p1", true);
 
    expect(await screen.findByRole("heading", { level: 1, name: "Peça não encontrada" })).toBeInTheDocument();
  });
 
  it("erro do servidor: mostra a mensagem e Tentar outra vez repete o pedido", async () => {
    const fetchFalso = apiFalsa({ status: 500 });
    abrir("/guia/pontos/p1");
 
    expect(await screen.findByRole("alert")).toHaveTextContent("Erro interno do servidor");
    fireEvent.click(screen.getByRole("button", { name: "Tentar outra vez" }));
 
    await screen.findByRole("alert");
    expect(caminhos(fetchFalso).filter((c) => c === "/api/pontos/p1")).toHaveLength(2);
  });
 
  it("o id do endereço não muda o caminho do pedido (encodeURIComponent)", async () => {
    const fetchFalso = apiFalsa({ status: 404 });
    abrir("/guia/pontos/..%2Fsalas");
 
    await screen.findByRole("heading", { level: 1, name: "Peça não encontrada" });
    expect(caminhos(fetchFalso)).toContain("/api/pontos/..%2Fsalas");
  });
});