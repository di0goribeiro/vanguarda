import { describe, it, expect, afterEach, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AuthContext } from "../src/contexts/AuthContext";
import AppRoutes from "../src/routes/AppRoutes";
import { sessaoFalsa } from "./sessaoFalsa";

const SALA = { _id: "s1", nome: "Idade Média", descricao: "Espadas e bestas.", piso: 0, publicado: true, totalPontos: 3, pontosPublicados: 2 };

const PONTOS = [
  { _id: "p1", titulo: "Espada longa", descricao: "Espada de duas mãos.", categoria: "armas-brancas", sala: SALA, publicado: true },
  { _id: "p2", titulo: "Besta", descricao: "Arma de arremesso.", categoria: "armas-de-arremesso", sala: SALA, publicado: true },
];

const PERCURSO = { _id: "c1", nome: "Cavaleiros medievais", descricao: "Um cavaleiro.", duracaoMin: 20, pontos: PONTOS, publicado: true };

// "certa" só existe aqui, na API falsa: nunca vai no GET /api/desafios
const DESAFIOS = [
  { _id: "d1", ponto: "p1", pergunta: "Em que período foi mais usada?", opcoes: ["Séculos X a XII", "Séculos XIV a XVI", "Século XIX"], pontuacao: 10, certa: 1 },
  { _id: "d2", ponto: "p2", pergunta: "O que dispara a besta?", opcoes: ["Virotes", "Balas"], pontuacao: 5, certa: 0 },
];

interface Avaliacao {
  global: number;
  clareza: number;
  comentario: string;
}

interface Opcoes {
  iniciada?: boolean;
  vistos?: string[]; // ids dos pontos já vistos
  respostas?: Record<string, number>; // id do desafio → opção já escolhida
  falhaMarcar?: number; // POST /api/visitas responde com este erro
  avaliacao?: Avaliacao; // a visita já foi avaliada
  semLigacao?: boolean; // POST /api/satisfacao falha sem resposta
  desafioEscondido?: boolean; // com sessão da equipa, a API manda também um desafio de uma peça em rascunho
  erroSessao?: boolean; // GET /api/sessoes/atual responde 500
}

// API falsa com estado: guarda o que o visitante faz, como a verdadeira
function apiFalsa(opcoes: Opcoes = {}) {
  const estado = {
    iniciada: opcoes.iniciada ?? false,
    vistos: [...(opcoes.vistos ?? [])],
    respostas: { ...opcoes.respostas } as Record<string, number>,
    avaliacao: opcoes.avaliacao ?? null,
  };

  const json = (status: number, corpo: object) => new Response(JSON.stringify(corpo), { status });
  const paginas = { total: 2, pagina: 1, limite: 50, totalPaginas: 1 };
  const titulo = (id: string) => PONTOS.find((p) => p._id === id)?.titulo;

  const concluido = () => estado.vistos.length === 2 && Object.keys(estado.respostas).length === 2;
  const distincoes = () => (concluido() ? [{ _id: "x1", percurso: { _id: "c1", nome: PERCURSO.nome } }] : []);

  function listaRespostas() {
    return Object.entries(estado.respostas).map(([id, opcao]) => {
      const { certa, ponto, ...desafio } = DESAFIOS.find((d) => d._id === id)!;
      const correta = opcao === certa;
      return {
        _id: `r-${id}`,
        desafio: { ...desafio, indiceCorreto: certa, ponto: { _id: ponto, titulo: titulo(ponto) } },
        opcao,
        correta,
        pontos: correta ? desafio.pontuacao : 0,
      };
    });
  }

  const fetchFalso = vi.fn(async (url: string, pedido?: RequestInit) => {
    const { pathname, searchParams } = new URL(url, "http://localhost");
    const metodo = pedido?.method ?? "GET";
    const corpo = pedido?.body ? JSON.parse(String(pedido.body)) : {};

    if (metodo === "POST" && pathname === "/api/sessoes") {
      estado.iniciada = true;
      return json(201, { mensagem: "Visita iniciada." });
    }
    if (pathname === "/api/sessoes/atual" && opcoes.erroSessao) return json(500, { erro: "Erro interno do servidor" });

    // Rotas do visitante: sem visita iniciada, 401
    if (["/api/sessoes/atual", "/api/visitas", "/api/visitas/progresso", "/api/respostas", "/api/distincoes", "/api/satisfacao", "/api/satisfacao/minha"].includes(pathname)) {
      if (!estado.iniciada) return json(401, { erro: "Visita não iniciada ou expirada. Inicia a visita." });
    }
    if (pathname === "/api/sessoes/atual") return json(200, { sessao: {} });

    if (metodo === "POST" && pathname === "/api/visitas") {
      if (opcoes.falhaMarcar) return json(opcoes.falhaMarcar, { erro: "Ponto não encontrado." });
      estado.vistos.push(corpo.ponto);
      return json(201, { distincoes: distincoes() });
    }
    if (metodo === "POST" && pathname === "/api/respostas") {
      if (corpo.desafio in estado.respostas) return json(409, { erro: "Já respondeste a este desafio. Só a primeira resposta conta." });
      estado.respostas[corpo.desafio] = corpo.opcao;
      return json(201, { distincoes: distincoes() });
    }
    if (pathname === "/api/visitas") {
      const visitas = estado.vistos.map((id) => ({ _id: `v-${id}`, ponto: PONTOS.find((p) => p._id === id), data: "" }));
      return json(200, { visitas, total: visitas.length });
    }
    if (pathname === "/api/respostas") {
      const respostas = listaRespostas();
      return json(200, { respostas, pontuacao: respostas.reduce((t, r) => t + r.pontos, 0) });
    }
    if (pathname === "/api/visitas/progresso") {
      const vistos = estado.vistos.length;
      const desafiosRespondidos = Object.keys(estado.respostas).length;
      const item = { percurso: "c1", nome: PERCURSO.nome, total: 2, vistos, percentagem: vistos * 50, totalDesafios: 2, desafiosRespondidos, concluido: concluido() };
      return json(200, { progresso: [item] });
    }
    if (pathname === "/api/distincoes") return json(200, { distincoes: distincoes() });

    if (metodo === "POST" && pathname === "/api/satisfacao") {
      if (opcoes.semLigacao) throw new TypeError("Failed to fetch");
      if (estado.avaliacao) return json(409, { erro: "Já avaliaste esta visita. Só podes responder uma vez." });
      estado.avaliacao = corpo;
      return json(201, { mensagem: "Obrigado pela tua avaliação.", satisfacao: corpo });
    }
    if (pathname === "/api/satisfacao/minha") return json(200, { satisfacao: estado.avaliacao });

    // Conteúdos públicos
    if (pathname === "/api/desafios") {
      const ponto = searchParams.get("ponto");
      const desafios = DESAFIOS.filter((d) => !ponto || d.ponto === ponto).map((d) => ({
        _id: d._id,
        pergunta: d.pergunta,
        opcoes: d.opcoes,
        pontuacao: d.pontuacao,
        publicado: true,
        ponto: { _id: d.ponto, titulo: titulo(d.ponto), sala: "s1", publicado: true },
      }));
      if (opcoes.desafioEscondido) {
        const peca = { _id: "p3", titulo: "Montante", sala: "s1", publicado: false };
        desafios.push({ ...desafios[0], _id: "d3", pergunta: "Quanto pesa o montante?", ponto: peca });
      }
      return json(200, { desafios, ...paginas });
    }
    if (pathname === "/api/museu") return json(200, { museu: { nome: "Vanguarda", descricao: "Armas antigas." } });
    if (pathname === "/api/salas") return json(200, { salas: [SALA], ...paginas });
    if (pathname === "/api/pontos") return json(200, { pontos: PONTOS, ...paginas });
    if (pathname.startsWith("/api/pontos/")) return json(200, { ponto: PONTOS.find((p) => pathname.endsWith(p._id)) });
    if (pathname === "/api/percursos") return json(200, { percursos: [PERCURSO], ...paginas });
    if (pathname === "/api/percursos/c1") return json(200, { percurso: PERCURSO });
    return json(404, { erro: "Rota não encontrada" });
  });

  vi.stubGlobal("fetch", fetchFalso);
  return { fetchFalso, estado };
}

// Pedidos POST feitos, por ordem (ex.: ["/api/sessoes", "/api/visitas"])
function envios({ fetchFalso }: ReturnType<typeof apiFalsa>) {
  return fetchFalso.mock.calls.filter(([, pedido]) => pedido?.method === "POST").map(([url]) => url);
}

function abrir(endereco: string) {
  render(
    <MemoryRouter initialEntries={[endereco]}>
      <AuthContext value={sessaoFalsa(null)}>
        <AppRoutes />
      </AuthContext>
    </MemoryRouter>,
  );
}

const botao = (name: string | RegExp) => screen.findByRole("button", { name });
const titulo1 = (name: string) => screen.findByRole("heading", { level: 1, name });

// Escolhe uma opção e submete
async function responderCom(opcao: string) {
  fireEvent.click(await screen.findByRole("radio", { name: new RegExp(opcao) }));
  fireEvent.click(await botao("Submeter resposta"));
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Guia: iniciar a visita (T44)", () => {
  it("Iniciar visita cria a sessão e abre as salas", async () => {
    const api = apiFalsa();
    abrir("/guia");

    fireEvent.click(await botao("Iniciar visita"));

    expect(await titulo1("Idade Média")).toBeInTheDocument();
    expect(envios(api)).toEqual(["/api/sessoes"]);
  });

  it("com a visita iniciada mostra Continuar visita e as peças vistas por sala", async () => {
    apiFalsa({ iniciada: true, vistos: ["p1"] });
    abrir("/guia");

    expect(await screen.findByRole("link", { name: "Continuar visita" })).toHaveAttribute("href", "/guia/salas");
    expect(await screen.findByText("1/2")).toBeInTheDocument();
  });
});

describe("Guia: marcar como visto (RF20)", () => {
  it("marca o ponto e passa a mostrar Visto", async () => {
    const api = apiFalsa({ iniciada: true });
    abrir("/guia/pontos/p1");

    const marcar = await botao("Marcar como visto");
    await vi.waitFor(() => expect(marcar).toBeEnabled());
    fireEvent.click(marcar);

    expect(await screen.findByText("✓ Visto")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Marcar como visto" })).not.toBeInTheDocument();
    expect(envios(api)).toEqual(["/api/visitas"]);
  });

  it("quem chega pelo QR Code sem visita: inicia-a e marca o ponto", async () => {
    const api = apiFalsa();
    abrir("/guia/pontos/p1");

    const marcar = await botao("Marcar como visto");
    await vi.waitFor(() => expect(marcar).toBeEnabled());
    fireEvent.click(marcar);

    expect(await screen.findByText("✓ Visto")).toBeInTheDocument();
    expect(envios(api)).toEqual(["/api/sessoes", "/api/visitas"]);
  });

  it("erro da API: mostra a mensagem e o ponto não fica visto", async () => {
    apiFalsa({ iniciada: true, falhaMarcar: 404 });
    abrir("/guia/pontos/p1");

    const marcar = await botao("Marcar como visto");
    await vi.waitFor(() => expect(marcar).toBeEnabled());
    fireEvent.click(marcar);

    expect(await screen.findByRole("alert")).toHaveTextContent("Ponto não encontrado.");
    expect(screen.queryByText("✓ Visto")).not.toBeInTheDocument();
  });

  it("nas salas, a peça vista tem a etiqueta e a sala diz quantas faltam", async () => {
    apiFalsa({ iniciada: true, vistos: ["p1"] });
    abrir("/guia/salas");

    expect(await screen.findByRole("link", { name: /Espada longa.*Visto/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Besta/ })).not.toHaveTextContent("Visto");
    expect(screen.getByText(/vistas 1 de 2/)).toBeInTheDocument();
  });
});

describe("Guia: progresso do percurso (RF20)", () => {
  it("mostra o progresso, o próximo ponto e continua nele", async () => {
    apiFalsa({ iniciada: true, vistos: ["p1"], respostas: { d1: 1 } });
    abrir("/guia/percursos/c1");

    expect(await screen.findByText("1 de 2 pontos · 1 de 2 desafios")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Continuar percurso" })).toHaveAttribute("href", "/guia/pontos/p2?percurso=c1");
    expect(await screen.findByRole("link", { name: /Espada longa.*Desafio respondido.*Visto/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Besta.*Tem desafio.*Próximo/ })).toBeInTheDocument();
  });

  it("sem visita iniciada está tudo a zero", async () => {
    apiFalsa();
    abrir("/guia/percursos/c1");

    expect(await screen.findByText("0 de 2 pontos · 0 de 2 desafios")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Começar percurso" })).toBeInTheDocument();
  });

  it("a lista de percursos diz se é novo, em curso ou concluído", async () => {
    apiFalsa({ iniciada: true, vistos: ["p1"] });
    abrir("/guia/percursos");
    expect(await screen.findByText("Em curso")).toBeInTheDocument();
  });
});

describe("Guia: responder a desafios (RF22)", () => {
  it("abre a partir da página do ponto; Submeter só funciona com uma opção escolhida", async () => {
    apiFalsa({ iniciada: true });
    abrir("/guia/pontos/p1?percurso=c1");

    fireEvent.click(await screen.findByRole("link", { name: "Responder ao desafio (+10)" }));

    expect(await titulo1("Em que período foi mais usada?")).toBeInTheDocument();
    expect(screen.getByText("Pergunta 1 de 1 · Espada longa · vale 10 pontos")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "← Espada longa" })).toHaveAttribute("href", "/guia/pontos/p1?percurso=c1");
    expect(await botao("Submeter resposta")).toBeDisabled();
    fireEvent.click(screen.getByRole("radio", { name: /XIV/ }));
    expect(await botao("Submeter resposta")).toBeEnabled();
  });

  it("resposta certa: mostra o resultado e a pontuação total", async () => {
    apiFalsa({ iniciada: true });
    abrir("/guia/desafios?ponto=p1");
    await responderCom("XIV");

    expect(await screen.findByText("Certo! Ganhaste 10 pontos.")).toBeInTheDocument();
    expect(screen.getByText(/Pontuação total: 10 pontos/)).toBeInTheDocument();
    expect(screen.getByText("Correta")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Submeter resposta" })).not.toBeInTheDocument();
  });

  it("resposta errada: 0 pontos, marca a escolhida e a correta", async () => {
    apiFalsa({ iniciada: true });
    abrir("/guia/desafios?ponto=p1");
    await responderCom("XIX");

    expect(await screen.findByText("Quase! Não ganhaste pontos.")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /XIX.*A tua resposta/ })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /XIV.*Correta/ })).toBeInTheDocument();
  });

  it("já respondido: mostra o resultado anterior e não deixa mudar", async () => {
    const api = apiFalsa({ iniciada: true, respostas: { d1: 2 } });
    abrir("/guia/desafios?ponto=p1");

    expect(await screen.findByText("Quase! Não ganhaste pontos.")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /XIV/ })).toBeDisabled();
    expect(envios(api)).toEqual([]);
  });

  it("409 (respondeu noutro separador): explica e mostra a primeira resposta", async () => {
    const api = apiFalsa({ iniciada: true });
    abrir("/guia/desafios?ponto=p1");
    await screen.findByRole("radio", { name: /XIV/ });
    api.estado.respostas.d1 = 0; // respondido noutro separador
    await responderCom("XIV");

    expect(await screen.findByText(/Já respondeste a este desafio/)).toBeInTheDocument();
    expect(screen.getByText("Quase! Não ganhaste pontos.")).toBeInTheDocument();
  });

  it("desafio da sala: passa pelas perguntas de todas as peças", async () => {
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    apiFalsa({ iniciada: true });
    abrir("/guia/salas");

    const caixa = await screen.findByRole("region", { name: "Desafio da sala" });
    expect(caixa).toHaveTextContent("Responde a 2 perguntas sobre Idade Média.");
    fireEvent.click(within(caixa).getByRole("link", { name: "Responder" }));

    expect(await screen.findByRole("link", { name: "← Sala I · Idade Média" })).toBeInTheDocument();
    await responderCom("XIV");
    fireEvent.click(await botao("Pergunta seguinte"));

    expect(await titulo1("O que dispara a besta?")).toBeInTheDocument();
    expect(screen.getByText("Pergunta 2 de 2 · Besta · vale 5 pontos")).toBeInTheDocument();
    expect(await botao("Submeter resposta")).toBeDisabled();
  });

  it("não conta nem mostra o desafio de uma peça em rascunho", async () => {
    apiFalsa({ desafioEscondido: true });
    abrir("/guia/salas?sala=s1");
    expect(await screen.findByText(/Responde a 2 perguntas/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("link", { name: "Responder" }));
    expect(await screen.findByText(/Pergunta 1 de 2/)).toBeInTheDocument();
  });

  it("a pontuação ao lado lista os desafios da visita", async () => {
    apiFalsa({ iniciada: true, respostas: { d1: 1 } });
    abrir("/guia/desafios?ponto=p1");

    const lado = await screen.findByRole("complementary", { name: "A tua pontuação" });
    expect(lado).toHaveTextContent("1 de 2 desafios respondidos");
    expect(within(lado).getByRole("link", { name: /Espada longa.*\+10/ })).toBeInTheDocument();
    expect(within(lado).getByRole("link", { name: /Besta.*Por fazer/ })).toHaveAttribute("href", "/guia/desafios?ponto=p2");
  });
});

describe("Guia: distinção (RF23)", () => {
  it("aparece ao dar a última resposta do percurso", async () => {
    apiFalsa({ iniciada: true, vistos: ["p1", "p2"], respostas: { d1: 1 } });
    abrir("/guia/desafios?ponto=p2");
    await responderCom("Virotes");

    expect(await screen.findByText("Ganhaste uma distinção!")).toBeInTheDocument();
    expect(screen.getByText("Cavaleiros medievais")).toBeInTheDocument();
  });

  it("aparece ao marcar o último ponto do percurso", async () => {
    apiFalsa({ iniciada: true, vistos: ["p1"], respostas: { d1: 1, d2: 1 } });
    abrir("/guia/pontos/p2");

    const marcar = await botao("Marcar como visto");
    await vi.waitFor(() => expect(marcar).toBeEnabled());
    fireEvent.click(marcar);

    expect(await screen.findByText("Ganhaste uma distinção!")).toBeInTheDocument();
  });
});

describe("Guia: a minha visita (RF24)", () => {
  it("resume percurso, pontos visitados, desafios, pontuação e distinção", async () => {
    apiFalsa({ iniciada: true, vistos: ["p1", "p2"], respostas: { d1: 1, d2: 1 } });
    abrir("/guia/visita");

    expect(await titulo1("A minha visita")).toBeInTheDocument();
    expect(screen.getByText("pontos visitados").previousSibling).toHaveTextContent("2");
    expect(screen.getByText("desafios respondidos").previousSibling).toHaveTextContent("2");
    expect(screen.getByText("pontuação").previousSibling).toHaveTextContent("10");
    expect(screen.getByText("Distinção por concluir o percurso")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Percursos" })).toHaveTextContent("2 de 2 pontos · 2 de 2 desafios");
    expect(screen.getByRole("region", { name: "Pontos visitados" })).toHaveTextContent("Espada longaIdade Média");
    const desafios = screen.getByRole("region", { name: "Desafios respondidos" });
    expect(desafios).toHaveTextContent("Certo · +10");
    expect(desafios).toHaveTextContent("Errado · +0");
  });

  it("sem visita iniciada mostra o botão para a iniciar", async () => {
    apiFalsa();
    abrir("/guia/visita");

    expect(await screen.findByText(/Ainda não iniciaste a visita/)).toBeInTheDocument();
    expect(await botao("Iniciar visita")).toBeInTheDocument();
  });

  it("erro da API: mostra a mensagem e Tentar outra vez", async () => {
    apiFalsa({ erroSessao: true });
    abrir("/guia/visita");

    expect(await screen.findByRole("alert")).toHaveTextContent("Erro interno do servidor");
    expect(await botao("Tentar outra vez")).toBeInTheDocument();
  });
});

describe("Guia: avaliar a visita (RF25)", () => {
  // Escolhe um valor numa das escalas
  async function escolher(escala: RegExp, valor: string) {
    const grupo = await screen.findByRole("group", { name: escala });
    fireEvent.click(within(grupo).getByRole("radio", { name: valor }));
  }

  it("abre a partir do resumo; Enviar só funciona com as duas classificações", async () => {
    apiFalsa({ iniciada: true });
    abrir("/guia/visita");
    fireEvent.click(await screen.findByRole("link", { name: "Avaliar a visita" }));

    expect(await titulo1("Como correu a visita?")).toBeInTheDocument();
    expect(await botao("Enviar avaliação")).toBeDisabled();
    await escolher(/Classificação global/, "5");
    expect(await botao("Enviar avaliação")).toBeDisabled();
    await escolher(/Clareza/, "4");
    expect(await botao("Enviar avaliação")).toBeEnabled();
  });

  it("envia as classificações e o comentário e agradece", async () => {
    const api = apiFalsa({ iniciada: true });
    abrir("/guia/satisfacao");
    await escolher(/Classificação global/, "5");
    await escolher(/Clareza/, "4");
    fireEvent.change(screen.getByLabelText("Comentário (opcional)"), { target: { value: "Gostei das armaduras." } });
    fireEvent.click(await botao("Enviar avaliação"));

    expect(await titulo1("Obrigado pela tua avaliação!")).toBeInTheDocument();
    expect(screen.getByText("5 de 5")).toBeInTheDocument();
    expect(screen.getByText("4 de 5")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Enviar avaliação" })).not.toBeInTheDocument();
    expect(api.estado.avaliacao).toEqual({ global: 5, clareza: 4, comentario: "Gostei das armaduras." });
  });

  it("visita já avaliada: mostra a avaliação em vez do formulário", async () => {
    apiFalsa({ iniciada: true, avaliacao: { global: 3, clareza: 2, comentario: "" } });
    abrir("/guia/visita");
    fireEvent.click(await screen.findByRole("link", { name: "Ver a minha avaliação" }));

    expect(await screen.findByText("3 de 5")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Enviar avaliação" })).not.toBeInTheDocument();
  });

  it("409 (avaliou noutro separador): explica e mostra a primeira avaliação", async () => {
    const api = apiFalsa({ iniciada: true });
    abrir("/guia/satisfacao");
    await escolher(/Classificação global/, "5");
    await escolher(/Clareza/, "5");
    api.estado.avaliacao = { global: 1, clareza: 2, comentario: "" }; // enviada noutro separador
    fireEvent.click(await botao("Enviar avaliação"));

    expect(await screen.findByText(/Já avaliaste esta visita/)).toBeInTheDocument();
    expect(screen.getByText("1 de 5")).toBeInTheDocument();
  });

  it("sem ligação: mostra o erro e não perde o que foi escrito", async () => {
    apiFalsa({ iniciada: true, semLigacao: true });
    abrir("/guia/satisfacao");
    await escolher(/Classificação global/, "5");
    await escolher(/Clareza/, "4");
    fireEvent.change(screen.getByLabelText("Comentário (opcional)"), { target: { value: "Bom museu." } });
    fireEvent.click(await botao("Enviar avaliação"));

    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível ligar ao servidor");
    expect(screen.getByLabelText("Comentário (opcional)")).toHaveValue("Bom museu.");
  });

  it("sem visita iniciada não mostra o formulário", async () => {
    apiFalsa();
    abrir("/guia/satisfacao");

    expect(await screen.findByText(/Não tens nenhuma visita a decorrer/)).toBeInTheDocument();
    expect(await botao("Iniciar visita")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Enviar avaliação" })).not.toBeInTheDocument();
  });
});