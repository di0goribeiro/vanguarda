import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import textoRobots from "../public/robots.txt?raw";
import textoSitemap from "../public/sitemap.xml?raw";
import { reduzirImagem } from "../src/api/uploads";
import TituloPagina from "../src/components/TituloPagina";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("Título e descrição das páginas (SEO)", () => {
  const descricao = () => document.querySelector('meta[name="description"]')?.getAttribute("content");

  function abrir(endereco: string) {
    render(
      <MemoryRouter initialEntries={[endereco]}>
        <TituloPagina />
      </MemoryRouter>,
    );
  }

  beforeEach(() => {
    document.head.innerHTML = '<meta name="description" content="" />';
  });

  it.each([
    ["/guia", "Vanguarda · Museu das Armas Antigas", "Guia de visita"],
    ["/guia/salas", "Salas | Vanguarda", "As salas do museu"],
    ["/guia/pontos/123", "Peça do museu | Vanguarda", "História, imagens e documentos"],
    ["/guia/loja", "Loja | Vanguarda", "Réplicas, livros e postais"],
    ["/backoffice/login", "Backoffice | Vanguarda", "Área de gestão"],
  ])("%s", (endereco, titulo, inicioDescricao) => {
    abrir(endereco);
    expect(document.title).toBe(titulo);
    expect(descricao()).toContain(inicioDescricao);
  });
});

describe("robots.txt e sitemap.xml", () => {
  it("o robots.txt esconde o backoffice e indica o sitemap", () => {
    expect(textoRobots).toContain("Disallow: /backoffice");
    expect(textoRobots).toContain("/sitemap.xml");
  });

  it("o sitemap só tem páginas do guia", () => {
    const enderecos = [...textoSitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((resultado) => resultado[1]);
    expect(enderecos).toHaveLength(5);
    enderecos.forEach((endereco) => expect(endereco).toContain("/guia"));
  });
});

describe("Reduzir a imagem antes do envio", () => {
  const original = new File(["x".repeat(1000)], "espada.jpg", { type: "image/jpeg" });
  let tela: { width: number; height: number }; // o canvas usado

  // O jsdom não abre imagens: aqui a imagem tem o tamanho pedido e o canvas devolve um ficheiro com "bytes"
  function browserFalso(largura: number, altura: number, bytes: number) {
    vi.stubGlobal("createImageBitmap", async () => ({ width: largura, height: altura }));
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage: () => {} } as unknown as null);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(function (this: HTMLCanvasElement, devolver) {
      tela = { width: this.width, height: this.height };
      devolver(new Blob(["x".repeat(bytes)], { type: "image/webp" }));
    });
  }

  it("uma imagem grande passa a 1200 px de largura, em WebP", async () => {
    browserFalso(2400, 1600, 100);
    const reduzida = await reduzirImagem(original);
    expect(tela).toEqual({ width: 1200, height: 800 });
    expect(reduzida.type).toBe("image/webp");
    expect(reduzida.size).toBe(100);
  });

  it("uma imagem pequena não é aumentada", async () => {
    browserFalso(600, 400, 100);
    await reduzirImagem(original);
    expect(tela).toEqual({ width: 600, height: 400 });
  });

  it("se não ficar mais leve, envia a original", async () => {
    browserFalso(600, 400, 5000);
    expect(await reduzirImagem(original)).toBe(original);
  });

  it("se o browser não conseguir abrir a imagem, envia a original", async () => {
    vi.stubGlobal("createImageBitmap", async () => {
      throw new Error("imagem estragada");
    });
    expect(await reduzirImagem(original)).toBe(original);
  });
});