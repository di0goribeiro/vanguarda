// Junta ao expect os testes do DOM (toBeInTheDocument, ...)
import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

// Limpa o ecrã entre testes
afterEach(() => {
  cleanup();
});