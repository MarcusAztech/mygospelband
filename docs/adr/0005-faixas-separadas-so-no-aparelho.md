# ADR 0005: faixas separadas ficam só no aparelho de quem colocou

- Situação: aceita (22/12/2026)

## Contexto

A banda quer tocar com faixas de baixo, teclado ou coro. Essas gravações quase sempre têm dono, e guardar ou repassar pelo
serviço seria cópia. A revisão crítica do produto já tinha decidido que a faixa separada não sai da conta de quem enviou.

## Decisão

- O arquivo fica no navegador (IndexedDB), por pessoa e versão da música. Nunca é enviado: não há rota na API nem
  ferramenta no MCP, de propósito. É a exceção à regra de que tudo nasce com API.
- O som segue o plano da banda (ADR 0004): se um refrão repete, o áudio volta para o refrão.
- As faixas são abertas em mono, a 32 kHz, para caber na memória de um tablet.

## Consequências

- Só o aparelho que tem as faixas toca. Trocar de aparelho pede colocar de novo.
- O navegador pode apagar os arquivos se faltar espaço ou, no Safari, depois de dias sem uso. A pessoa guarda os originais.
- O áudio precisa ter o BPM do cadastro e a ordem do mapa, com os compassos de todas as partes preenchidos.
- O dia em que houver faixas licenciadas por editoras, elas vêm por outro caminho.
