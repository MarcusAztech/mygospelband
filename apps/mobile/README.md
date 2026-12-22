# apps/mobile

App em React Native com Expo (SDK 58) e Expo Router. Um código para Android, web e, a partir da F2, iPhone.

## Rodar

```bash
pnpm install                # na raiz
pnpm --filter @mgb/contratos build
pnpm app                    # abre o Expo; leia o QR code com o Expo Go no celular
pnpm --filter @mgb/mobile web
```

No celular, `localhost` é o próprio celular. Defina `EXPO_PUBLIC_API_URL` com o IP do computador
na rede (ex.: `http://192.168.0.10:3000`) ou com o endereço publicado da API.

Abas, como no protótipo: Hoje, Escola, Músicas, Ministério e Perfil.

## Lojas

Como gerar, testar e enviar para Apple e Google: [docs/lojas.md](../../docs/lojas.md).
