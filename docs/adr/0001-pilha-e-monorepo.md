# ADR 0001 — Monorepo e pilha

- Situação: aceita (20/12/2026)

## Decisão

Um único repositório (monorepo) com: React Native/Expo (app), TypeScript (site e API),
Rust (motor de avaliação), Python (análise de áudio) e PostgreSQL.

## Por quê

Um app só, painel web e telão no navegador compartilham contratos e tipos. O motor de avaliação
precisa de desempenho previsível (Rust); a análise de áudio aproveita o ecossistema Python (librosa).
