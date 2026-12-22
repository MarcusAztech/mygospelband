# MyGospelBand

> Nome provisório. O nome final do produto ainda está em decisão.

Plataforma de ensino de música para igrejas, com gestão de ministério/banda e hardware próprio
(módulo de controle, captador por corda, caixinhas para bateria e teclado sem MIDI, fita LED).

## Três formas de usar

1. **Comunidade (código aberto, não comercial)**: este repositório. Pode usar, estudar e modificar; não pode vender.
2. **Self-host**: você roda na sua infraestrutura, com chave de API própria ou créditos pré-pagos.
3. **Serviço hospedado**: assinatura (Individual, Grupo e planos de Igreja), com crédito mensal de IA.

O hardware é vendido à parte, por reserva.

## Pilha

| Parte | Tecnologia | Pasta |
|---|---|---|
| App (celular e tablet) | React Native + Expo, TypeScript | `apps/mobile` |
| Site, painel web e telão | TypeScript | `apps/web` |
| Luz do culto (roda no computador da igreja) | TypeScript | `apps/luz` |
| Módulo de controle simulado (sem placa) | TypeScript | `apps/modulo` |
| Protocolo das placas (MIDI) | TypeScript | `packages/protocolo` |
| API (REST/OpenAPI + MCP) | TypeScript | `services/api` |
| Motor de avaliação | Rust | `engine/avaliacao` |
| Análise de áudio | Python | `services/audio` |
| Banco de dados | PostgreSQL | `db/migrations` |
| Contratos compartilhados (OpenAPI, tipos) | — | `packages/contratos` |

Princípio do projeto: **toda funcionalidade nasce com API (OpenAPI) e ferramenta MCP**.

## Rodar localmente

Precisa de Node 22, pnpm 10 e Docker.

```bash
cp .env.example .env
pnpm install
docker compose up -d      # PostgreSQL 17 e fila
pnpm db:migrar
pnpm build
pnpm api                  # API em http://localhost:3000 (OpenAPI em /v1/openapi.json)
pnpm app                  # app no Expo (Expo Go no celular ou navegador)
pnpm test                 # inclui o teste de vazamento entre igrejas
```

## Documentação

- Especificação completa (quadro): ver `docs/README.md`.
- Decisões de arquitetura: `docs/adr/`.

## Licença

[PolyForm Noncommercial 1.0.0](LICENSE.md). Uso comercial não é permitido pela licença comunitária.
Contribuições exigem aceite do [CLA](CLA.md). Veja [CONTRIBUTING.md](CONTRIBUTING.md).

> A escolha da licença e o texto do CLA ainda serão validados com advogado.

Required Notice: Copyright (c) 2026 Marcus / Aztech
