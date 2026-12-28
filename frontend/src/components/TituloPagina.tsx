import { useEffect } from "react";
import { useLocation } from "react-router";

const NOME_SITE = "Vanguarda · Museu das Armas Antigas";

interface DadosPagina {
  inicio: string; // como começa o endereço
  titulo: string;
  descricao: string;
}

// Título e descrição de cada página pública do guia 
const PAGINAS: DadosPagina[] = [
  { inicio: "/guia/salas", titulo: "Salas", descricao: "As salas do museu Vanguarda e as peças de cada época." },
  { inicio: "/guia/pontos", titulo: "Peça do museu", descricao: "História, imagens e documentos de uma peça do museu Vanguarda." },
  { inicio: "/guia/percursos", titulo: "Percursos", descricao: "Percursos de visita ao museu Vanguarda, com a duração e as peças de cada um." },
  { inicio: "/guia/desafios", titulo: "Desafios", descricao: "Responde às perguntas sobre as peças do museu Vanguarda e ganha distinções." },
  { inicio: "/guia/loja", titulo: "Loja", descricao: "Réplicas, livros e postais da loja do museu Vanguarda." },
  { inicio: "/backoffice", titulo: "Backoffice", descricao: "Área de gestão do museu Vanguarda." },
];

const DESCRICAO_GERAL =
  "Guia de visita do Vanguarda, o museu das armas antigas: salas, peças, percursos, desafios e loja.";

// Muda o <title> e a descrição do index.html sempre que se muda de página. Não mostra nada no ecrã.
export default function TituloPagina() {
  const { pathname } = useLocation();

  useEffect(() => {
    const pagina = PAGINAS.find((p) => pathname.startsWith(p.inicio));

    document.title = pagina ? `${pagina.titulo} | Vanguarda` : NOME_SITE;
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute("content", pagina?.descricao ?? DESCRICAO_GERAL);
  }, [pathname]);

  return null;
}