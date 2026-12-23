// Junta ao expect os testes do DOM (toBeInTheDocument, ...)
import "@testing-library/jest-dom/vitest";
import { afterEach, vi } from "vitest";
import { cleanup } from "@testing-library/react";

// Nenhum teste liga ao Socket.io a sério
vi.mock("../src/api/socket", async () => {
  const { socketFalso } = await import("./socketFalso");
  return { socket: socketFalso };
});

// Limpa o ecrã entre testes
afterEach(() => {
  cleanup();
});