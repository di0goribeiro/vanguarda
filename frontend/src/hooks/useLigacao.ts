import { useEffect } from "react";
import { socket } from "../api/socket";

// Tempo de espera antes de voltar a ligar, quando é o servidor a desligar
const ESPERA = 2000;

// Mantém a ligação em tempo real aberta enquanto o componente estiver no ecrã.
// quem: id da visita ou da conta. Sem ele não liga, porque a API ia recusar.
export function useLigacao(quem: string | undefined) {
  useEffect(() => {
    if (!quem) return;
    let espera: ReturnType<typeof setTimeout>;

    // Se a rede falhar, o Socket.io volta a ligar sozinho.
    // Se foi o servidor a desligar (uma sessão expirou), temos de ser nós a pedir.
    function aoDesligar(motivo: string) {
      if (motivo === "io server disconnect") {
        espera = setTimeout(() => socket.connect(), ESPERA);
      }
    }

    socket.on("disconnect", aoDesligar);
    socket.connect();

    return () => {
      clearTimeout(espera);
      socket.off("disconnect", aoDesligar);
      socket.disconnect();
    };
  }, [quem]);
}