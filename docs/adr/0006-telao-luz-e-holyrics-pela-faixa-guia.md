# ADR 0006: telão, luzes e Holyrics seguem a faixa guia

- Situação: aceita (23/12/2026)

## Contexto

No culto, a banda, a letra projetada e as luzes precisam mudar juntas. A faixa guia (ADR 0004) já dá a todos o mesmo
plano da música e a mesma hora. O telão, o programa de luz e o Holyrics andavam cada um na mão.

## Decisão

- Quem comanda a música é a faixa guia. Os outros leem o mesmo plano e calculam sozinhos: não há comando novo na API.
- A conta de que pedaço da letra vale agora fica em `@mgb/contratos` (`partes.ts`) e serve ao telão e ao Holyrics. A letra
  troca um tempo antes da parte; a luz troca no começo dela.
- As partes casam pelo nome. Parte com mais de uma tela divide os compassos pelo número de linhas.
- A mão de quem opera vale mais: mexeu no telão, na luz ou no Holyrics, o automático só volta na próxima música ou quando pedirem.
- O programa que roda no computador da igreja (`apps/luz`) é a ponte com o Holyrics, pela API Server local dele. O app no
  navegador não fala com o Holyrics: a página é HTTPS e o Holyrics atende por HTTP na rede da igreja.
- O programa só abre músicas e troca slides. Criar ou editar no Holyrics pede assinatura dele e fica de fora.

## Consequências

- Sem os compassos no mapa, a tela fica no primeiro pedaço da parte e alguém passa o resto.
- Sem partes escritas na letra ou descritas nos slides, o Holyrics só abre a música.
- Sem internet antes de a música começar, nada sincroniza. A sincronia só pelo Wi-Fi fica para depois.
