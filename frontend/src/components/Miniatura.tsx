import { useState } from "react";

interface Props {
  url?: string;
  alt?: string;
}

// Imagem pequena (48 px) das listas.
// Sem link, ou se o ficheiro não existir, mostra o quadrado "Sem imagem"
// em vez do ícone de imagem partida do browser.
export default function Miniatura({ url, alt = "" }: Props) {
  const [urlComErro, setUrlComErro] = useState(""); // link que falhou (se o link mudar, tenta outra vez)

  if (!url || url === urlComErro) {
    return (
      <span className="miniatura vazia" role="img" aria-label="Sem imagem">
        Sem imagem
      </span>
    );
  }

  return <img className="miniatura" src={url} alt={alt} loading="lazy" onError={() => setUrlComErro(url)} />;
}