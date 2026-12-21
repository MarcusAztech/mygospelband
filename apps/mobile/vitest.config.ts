import { defineConfig } from 'vitest/config';

// Testes da lógica pura do app (avaliação dos exercícios). Telas são conferidas no navegador.
export default defineConfig({ test: { include: ['src/**/*.test.ts'], environment: 'node' } });
