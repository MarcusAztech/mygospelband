# ADR 0004: a banda anda junto pelo relógio do servidor

- Situação: aceita (22/12/2026)

## Contexto

A banda quer contar o mesmo compasso em todos os aparelhos, com clique e voz no fone, e poder repetir um refrão no meio do
culto. Mandar uma mensagem a cada batida não serve: o Wi-Fi da igreja atrasa cada uma de um jeito. O Ableton Link faz isso
na rede local, mas não roda no navegador e pede licença da Ableton para um app fechado ou de loja.

## Decisão

- Um comando leva o plano inteiro: a música, as partes, a hora em que a parte atual começou e o que vem depois
  (`packages/contratos/src/banda-ao-vivo.ts`). Cada aparelho calcula sozinho onde a banda está.
- As horas são do servidor. Cada aparelho acerta a diferença com `GET /v1/hora` e fica com a resposta mais rápida.
- Quem comanda faz a conta e a API só repassa, na memória, como no telão. Se a API reiniciar, ninguém para: quem comandava
  manda o plano de novo.
- Qualquer membro da igreja pode comandar. A tela pede para "assumir" quando outra pessoa está no comando.
- A faixa guia é feita na hora, com clique e a voz do próprio aparelho. Nenhum áudio de gravação passa por aqui.

## Consequências

- Sem internet, cada aparelho segue contando no plano que já tem. O que muda só chega quando ela volta.
- O erro entre aparelhos depende da rede: no máximo metade do tempo de ida e volta até o servidor. Serve para tela e fone;
  não serve para somar o som de vários aparelhos em caixas no mesmo ambiente.
- Vale para uma API só. Com mais de uma, o estado precisa ir para o Postgres (como o telão).
- Pelo app nativo só a tela marca o tempo; o som depende do navegador.
