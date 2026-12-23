import { describe, expect, it, vi } from "vitest";
import textoManifest from "../public/manifest.json?raw";
import paginaOffline from "../public/offline.html?raw";
import codigoSw from "../public/sw.js?raw";
import { CHAVE_TEMA } from "../src/contexts/ThemeProvider";

const SITE = "https://museu.test";

interface Icone {
  sizes: string;
  purpose: string;
}

interface PedidoFalso {
  mode: string;
  url: string;
}

// Corre o sw.js com um browser falso e devolve uma função que lhe entrega um pedido.
// A função devolve a resposta do service worker, ou undefined se ele não mexer no pedido.
function ligarSw(fetchFalso: () => Promise<string>) {
  const ouvintes: Record<string, (event: object) => void> = {};
  const self = {
    location: { origin: SITE },
    skipWaiting: vi.fn(),
    addEventListener: (nome: string, funcao: (event: object) => void) => {
      ouvintes[nome] = funcao;
    },
  };
  // A cache falsa devolve o nome do ficheiro pedido
  const caches = { match: (caminho: string) => Promise.resolve(`cache:${caminho}`) };
  new Function("self", "caches", "fetch", codigoSw)(self, caches, fetchFalso);

  return (request: PedidoFalso) => {
    let resposta: Promise<string> | undefined;
    ouvintes.fetch({ request, respondWith: (r: Promise<string>) => (resposta = r) });
    return resposta;
  };
}

const comInternet = () => Promise.resolve("internet");
const semInternet = () => Promise.reject(new TypeError("Failed to fetch"));

describe("Manifest", () => {
  const manifest = JSON.parse(textoManifest);

  it("tem o que é preciso para instalar a app", () => {
    expect(manifest).toMatchObject({ short_name: "Vanguarda", start_url: "/guia", display: "standalone" });
    const icones = manifest.icons.map((i: Icone) => `${i.sizes} ${i.purpose}`);
    expect(icones).toEqual(["192x192 any", "512x512 any", "512x512 maskable"]);
  });
});

describe("Página offline", () => {
  it("diz que não há ligação e deixa tentar outra vez", () => {
    expect(paginaOffline).toContain("Estás sem ligação");
    expect(paginaOffline).toContain("Tentar outra vez");
  });

  it("usa a mesma chave do tema que a app", () => {
    expect(paginaOffline).toContain(`"${CHAVE_TEMA}"`);
  });
});

describe("Service worker", () => {
  it("com internet, abre a página pedida", async () => {
    const pedir = ligarSw(comInternet);
    expect(await pedir({ mode: "navigate", url: `${SITE}/guia/salas` })).toBe("internet");
  });

  it("sem internet, abre a página offline com o logótipo", async () => {
    const pedir = ligarSw(semInternet);
    expect(await pedir({ mode: "navigate", url: `${SITE}/guia/salas` })).toBe("cache:/offline.html");
    expect(await pedir({ mode: "no-cors", url: `${SITE}/logo.svg` })).toBe("cache:/logo.svg");
  });

  it("não mexe nos pedidos à API", () => {
    const pedir = ligarSw(semInternet);
    expect(pedir({ mode: "same-origin", url: `${SITE}/api/salas` })).toBeUndefined();
  });
});