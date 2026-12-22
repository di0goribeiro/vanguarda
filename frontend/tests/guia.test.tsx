import { describe, it, expect, afterEach, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AuthContext } from "../src/contexts/AuthContext";
import AppRoutes from "../src/routes/AppRoutes";
import type { Museu } from "../src/types/museu";
import type { Ponto } from "../src/types/ponto";
import type { Sala } from "../src/types/sala";
import { numeroRomano } from "../src/types/sala";
import { sessaoFalsa } from "./sessaoFalsa";
 
const MUSEU: Museu = {
  nome: "Vanguarda · Museu das Armas Antigas",
  descricao: "Armas e armaduras da Europa, da Idade Média ao século XVIII.",
  horario: "Terça a domingo, 10h às 18h",
};
 
// A primeira sala tem 3 pontos, mas um está em rascunho: o guia mostra 2
const SALAS: Sala[] = [
  { _id: "s1", nome: "Idade Média", descricao: "Espadas, bestas e as primeiras defesas.", piso: 0, publicado: true, totalPontos: 3, pontosPublicados: 2 },
  { _id: "s2", nome: "Armaduras", descricao: "Elmos e armaduras de placas.", piso: 1, publicado: true, totalPontos: 1, pontosPublicados: 1 },
];
 
const SALA_1 = { _id: "s1", nome: "Idade Média", piso: 0 };
const SALA_2 = { _id: "s2", nome: "Armaduras", piso: 1 };
 
const PONTOS: Ponto[] = [
  {
    _id: "p1",
    titulo: "Espada longa",
    descricao: "Espada de duas mãos.",
    categoria: "armas-brancas",
    sala: SALA_1,
    imagem: { url: "/uploads/espada.jpg", creditos: "Wikimedia Commons" },
    publicado: true,
  },
  { _id: "p2", titulo: "Besta", descricao: "Arma de arremesso.", categoria: "armas-de-arremesso", sala: SALA_1, publicado: true },
  { _id: "p3", titulo: "Elmo fechado", descricao: "Elmo do século XV.", categoria: "armaduras", sala: SALA_2, publicado: true },
];
 
function resposta(status: number, corpo: object) {
  return new Response(JSON.stringify(corpo), { status });
}
 
interface Opcoes {
  salas?: Sala[];
  totalPaginas?: number;
  erroPontos?: boolean; // GET /api/pontos responde 500
}
 
// API falsa do guia: museu, salas e pontos (com filtro por sala e pesquisa no título)
function apiDoGuia(opcoes: Opcoes = {}) {
  const salas = opcoes.salas ?? SALAS;
 
  const fetchFalso = vi.fn(async (url: string) => {
    const { pathname, searchParams } = new URL(url, "http://localhost");
 
    if (pathname === "/api/museu") return resposta(200, { museu: MUSEU });
    if (pathname === "/api/salas") {
      return resposta(200, { salas, total: salas.length, pagina: 1, limite: 50, totalPaginas: 1 });
    }
    if (pathname === "/api/pontos") {
      if (opcoes.erroPontos) return resposta(500, { erro: "Erro interno do servidor" });
      const sala = searchParams.get("sala");
      const q = searchParams.get("q")?.toLowerCase() ?? "";
      const lista = PONTOS.filter((p) => (!sala || p.sala?._id === sala) && p.titulo.toLowerCase().includes(q));
      return resposta(200, {
        pontos: lista,
        total: lista.length,
        pagina: Number(searchParams.get("page")),
        limite: 12,
        totalPaginas: opcoes.totalPaginas ?? 1,
      });
    }
    return resposta(404, { erro: "Rota não encontrada" });
  });
 
  vi.stubGlobal("fetch", fetchFalso);
  return fetchFalso;
}
 
// Parâmetros dos pedidos GET feitos a um caminho (ex.: "/api/pontos")
function pedidos(fetchFalso: ReturnType<typeof apiDoGuia>, caminho: string) {
  return fetchFalso.mock.calls
    .map(([url]) => new URL(url, "http://localhost"))
    .filter((u) => u.pathname === caminho)
    .map((u) => u.searchParams);
}
 
// O guia é público: por defeito abre sem sessão (visitante)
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
 
afterEach(() => {
  vi.unstubAllGlobals();
});
 
describe("Guia: Início (T36)", () => {
  it("tem os botões Iniciar visita e Ver percursos", async () => {
    apiDoGuia();
    abrir("/guia");
 
    expect(await screen.findByRole("button", { name: "Iniciar visita" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver percursos" })).toHaveAttribute("href", "/guia/percursos");
  });
 
  it("lista as salas com número, piso e nº de peças, e cada uma abre o ecrã Salas", async () => {
    apiDoGuia();
    abrir("/guia");
 
    const lista = await screen.findByRole("region", { name: "As salas" });
    const sala1 = within(lista).getByRole("link", { name: /Idade Média/ });
    expect(sala1).toHaveTextContent("I");
    expect(sala1).toHaveTextContent("R/C · 2 peças");
    expect(sala1).toHaveAttribute("href", "/guia/salas?sala=s1");
    expect(within(lista).getByRole("link", { name: /Armaduras/ })).toHaveTextContent("1.º piso · 1 peça");
  });
 
  it("pede só as salas publicadas, mesmo com sessão aberta", async () => {
    const fetchFalso = apiDoGuia();
    abrir("/guia", true);
 
    await screen.findByRole("region", { name: "As salas" });
    expect(pedidos(fetchFalso, "/api/salas")[0].get("publicado")).toBe("true");
  });
 
  it("sem salas publicadas não mostra a lista", async () => {
    apiDoGuia({ salas: [] });
    abrir("/guia");
 
    expect(await screen.findByRole("heading", { name: MUSEU.nome })).toBeInTheDocument();
    await vi.waitFor(() => expect(screen.queryByText(/A carregar as salas/)).not.toBeInTheDocument());
    expect(screen.queryByRole("region", { name: "As salas" })).not.toBeInTheDocument();
  });
});
 
describe("Guia: Salas (T36)", () => {
  it("sem sala escolhida abre a primeira, com descrição e peças publicadas", async () => {
    const fetchFalso = apiDoGuia();
    abrir("/guia/salas");
 
    expect(await screen.findByRole("heading", { level: 1, name: "Idade Média" })).toBeInTheDocument();
    expect(screen.getByText("Espadas, bestas e as primeiras defesas.")).toBeInTheDocument();
    expect(screen.getByText("Sala I · R/C")).toBeInTheDocument();
 
    const espada = await screen.findByRole("link", { name: /Espada longa/ });
    expect(espada).toHaveAttribute("href", "/guia/pontos/p1");
    expect(espada).toHaveTextContent("Armas brancas");
    expect(screen.getByRole("link", { name: /Besta/ })).toBeInTheDocument();
    expect(screen.queryByText("Elmo fechado")).not.toBeInTheDocument();
 
    const filtros = pedidos(fetchFalso, "/api/pontos")[0];
    expect(filtros.get("sala")).toBe("s1");
    expect(filtros.get("publicado")).toBe("true");
  });
 
  it("abre a sala do url e marca o separador dela", async () => {
    apiDoGuia();
    abrir("/guia/salas?sala=s2");
 
    expect(await screen.findByRole("heading", { level: 1, name: "Armaduras" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "II · Armaduras" })).toHaveAttribute("aria-current", "page");
    expect(await screen.findByRole("link", { name: /Elmo fechado/ })).toBeInTheDocument();
  });
 
  it("muda de sala nos separadores", async () => {
    apiDoGuia();
    abrir("/guia/salas");
 
    fireEvent.click(await screen.findByRole("link", { name: "II · Armaduras" }));
 
    expect(await screen.findByRole("heading", { level: 1, name: "Armaduras" })).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: /Elmo fechado/ })).toBeInTheDocument();
  });
 
  it("sala que não está publicada (ou não existe) mostra um aviso", async () => {
    apiDoGuia();
    abrir("/guia/salas?sala=rascunho");
 
    expect(await screen.findByText(/Esta sala não existe ou já não está disponível/)).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument(); // não mostra peças
  });
 
  it("sem salas publicadas mostra uma mensagem", async () => {
    apiDoGuia({ salas: [] });
    abrir("/guia/salas");
 
    expect(await screen.findByText("Ainda não há salas para visitar. Volta mais tarde.")).toBeInTheDocument();
  });
 
  it("sala sem peças publicadas mostra uma mensagem", async () => {
    apiDoGuia({ salas: [{ ...SALAS[0], _id: "vazia", nome: "Pólvora" }] });
    abrir("/guia/salas");
 
    expect(await screen.findByText("Esta sala ainda não tem peças para ver.")).toBeInTheDocument();
  });
 
  it("a pesquisa procura em todas as salas e diz a sala de cada peça", async () => {
    const fetchFalso = apiDoGuia();
    abrir("/guia/salas");
 
    fireEvent.change(await screen.findByLabelText("Pesquisar peças em todas as salas"), { target: { value: "elmo" } });
 
    expect(await screen.findByRole("heading", { level: 1, name: "Resultados para “elmo”" })).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: /Elmo fechado/ })).toHaveTextContent("Armaduras · Armaduras");
    expect(screen.getByText("1 peça encontrada")).toBeInTheDocument();
 
    const filtros = pedidos(fetchFalso, "/api/pontos").at(-1);
    expect(filtros?.get("q")).toBe("elmo");
    expect(filtros?.has("sala")).toBe(false);
  });
 
  it("pesquisa sem resultados", async () => {
    apiDoGuia();
    abrir("/guia/salas");
 
    fireEvent.change(await screen.findByLabelText("Pesquisar peças em todas as salas"), { target: { value: "canhão" } });
 
    expect(await screen.findByText("Nenhuma peça encontrada. Experimenta outra palavra.")).toBeInTheDocument();
  });
 
  it("escolher uma sala limpa a pesquisa", async () => {
    apiDoGuia();
    abrir("/guia/salas");
 
    const caixa = await screen.findByLabelText("Pesquisar peças em todas as salas");
    fireEvent.change(caixa, { target: { value: "elmo" } });
    await screen.findByRole("heading", { name: "Resultados para “elmo”" });
 
    fireEvent.click(screen.getByRole("link", { name: "I · Idade Média" }));
 
    expect(caixa).toHaveValue("");
    expect(await screen.findByRole("heading", { level: 1, name: "Idade Média" })).toBeInTheDocument();
  });
 
  it("tem paginação quando há mais peças", async () => {
    const fetchFalso = apiDoGuia({ totalPaginas: 2 });
    abrir("/guia/salas");
 
    fireEvent.click(await screen.findByRole("button", { name: "Seguinte" }));
 
    expect(await screen.findByText("Página 2 de 2")).toBeInTheDocument();
    expect(pedidos(fetchFalso, "/api/pontos").at(-1)?.get("page")).toBe("2");
  });
 
  it("erro da API mostra a mensagem e o botão Tentar outra vez", async () => {
    apiDoGuia({ erroPontos: true });
    abrir("/guia/salas");
 
    expect(await screen.findByRole("alert")).toHaveTextContent("Erro interno do servidor");
    expect(screen.getByRole("button", { name: "Tentar outra vez" })).toBeInTheDocument();
  });
 
  it("peça sem imagem, ou com imagem partida, mostra “Sem imagem”", async () => {
    apiDoGuia();
    abrir("/guia/salas");
 
    const espada = await screen.findByRole("link", { name: /Espada longa/ });
    fireEvent.error(espada.querySelector("img") as HTMLImageElement);
 
    expect(within(espada).getByRole("img", { name: "Sem imagem" })).toBeInTheDocument();
    expect(within(screen.getByRole("link", { name: /Besta/ })).getByRole("img", { name: "Sem imagem" })).toBeInTheDocument();
  });
});
 
describe("Guia: foto da sala", () => {
  const COM_FOTO: Sala[] = [
    { ...SALAS[0], imagem: { url: "/uploads/sala1.jpg", creditos: "Wikimedia Commons, CC BY-SA 4.0" } },
    { ...SALAS[1], imagem: { url: "/uploads/sala2.jpg", creditos: "Museu do Exército, CC0" } },
  ];
 
  it("mostra a foto da sala aberta com a fonte e a licença", async () => {
    apiDoGuia({ salas: COM_FOTO });
    abrir("/guia/salas");
 
    expect(await screen.findByRole("img", { name: "Imagem da sala Idade Média" })).toHaveAttribute("src", "/uploads/sala1.jpg");
    expect(screen.getByText("Fonte: Wikimedia Commons, CC BY-SA 4.0")).toBeInTheDocument();
  });
 
  it("sala sem foto não mostra imagem nem fonte", async () => {
    apiDoGuia();
    abrir("/guia/salas");
 
    await screen.findByRole("heading", { level: 1, name: "Idade Média" });
    expect(screen.queryByRole("img", { name: /Imagem da sala/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/Fonte:/)).not.toBeInTheDocument();
  });
 
  it("foto partida fica escondida, mas a da sala seguinte aparece", async () => {
    apiDoGuia({ salas: COM_FOTO });
    abrir("/guia/salas");
 
    fireEvent.error(await screen.findByRole("img", { name: "Imagem da sala Idade Média" }));
    expect(screen.queryByRole("img", { name: "Imagem da sala Idade Média" })).not.toBeInTheDocument();
    expect(screen.queryByText(/Fonte:/)).not.toBeInTheDocument();
 
    fireEvent.click(screen.getByRole("link", { name: "II · Armaduras" }));
    expect(await screen.findByRole("img", { name: "Imagem da sala Armaduras" })).toBeInTheDocument();
  });
});
 
describe("Números romanos das salas", () => {
  it.each([
    [1, "I"],
    [4, "IV"],
    [9, "IX"],
    [14, "XIV"],
    [49, "XLIX"],
  ])("%i → %s", (numero, texto) => {
    expect(numeroRomano(numero)).toBe(texto);
  });
});