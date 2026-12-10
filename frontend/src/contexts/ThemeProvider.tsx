import { useEffect, useState, type ReactNode } from "react";
import { ThemeContext, type Tema } from "./ThemeContext";

// Nome da chave no localStorage do browser
export const CHAVE_TEMA = "vanguarda-tema";

// Tema com que a app abre
function temaInicial(): Tema {
  try {
    // Preferência guardada (só aceita os dois valores válidos)
    const guardado = localStorage.getItem(CHAVE_TEMA);
    if (guardado === "claro" || guardado === "escuro") return guardado;
  } catch {
    // localStorage bloqueado (ex.: modo privado): segue sem ele
  }

  // Sem preferência guardada: segue o tema do sistema operativo
  const sistemaEscuro = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  return sistemaEscuro ? "escuro" : "claro";
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [tema, setTema] = useState<Tema>(temaInicial);

  // Sempre que o tema muda: aplica as cores e guarda a preferência
  useEffect(() => {
    // O CSS usa o atributo data-tema do <html> (styles/global.css)
    document.documentElement.dataset.tema = tema;

    try {
      localStorage.setItem(CHAVE_TEMA, tema);
    } catch {
      // Não deu para guardar: o tema funciona na mesma até fechar a página
    }
  }, [tema]);

  function mudarTema() {
    setTema((atual) => (atual === "claro" ? "escuro" : "claro"));
  }

  return (
    <ThemeContext value={{ tema, mudarTema, escolherTema: setTema }}>
      {children}
    </ThemeContext>
  );
}