# ADR 0006: controlador de luz próprio fala Art-Net e se descreve por HTTP

- Situação: aceita para o simulado; a placa ainda não existe
- Data: 23/12/2026

## Contexto

As luzes do palco devem ser do MyGospelBand, mas a fabricação está congelada. O programa `apps/luz` já fala com fitas WLED e refletores DMX por Art-Net. Falta decidir como uma placa nossa entra sem refazer o programa, e sem a igreja ter de digitar canal de aparelho.

## Decisão

- A placa recebe a luz por Art-Net (ArtDmx, UDP 6454), como qualquer conversor.
- Ela responde `GET /mgb/luz` com o que tem ligado:

```json
{
  "tipo": "mygospelband-luz", "versao": 1, "nome": "Controlador do palco",
  "luzes": [
    { "nome": "Refletor 1", "universo": 0, "canal": 1, "canais": "drgb", "trechos": 1 },
    { "nome": "Fita do palco", "universo": 0, "canal": 5, "canais": "rgb", "trechos": 12 }
  ]
}
```

- `canais` usa as letras do cadastro de refletor (`d`, `r`, `g`, `b`, `w`, `p`, `P`, `t`, `T`, `[valor fixo]`, `-`, e desde o ADR 0009 também `a`, `u`, `c`, `m`, `y` e faixas como `d(8-134)`). Fita repete os canais uma vez por trecho.
- A posição das luzes não fica na placa: quem marca é a pessoa, na foto, e o programa guarda.

## Consequências

- O mesmo código serve à placa, ao simulado e aos conversores de mercado.
- A placa também funciona com outros programas de luz, como o QLC+.
- Art-Net não confirma a chegada nem tem senha: a placa deve ficar na rede da equipe.
- Falta decidir, na placa de verdade, o que ela faz sem sinal. A proposta é manter a última luz, para o palco não apagar se o computador cair.
