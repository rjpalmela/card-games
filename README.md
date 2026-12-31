# Cartas

Coletânea de jogos de cartas clássicos para 4 lugares: **Sueca**, **Copas** e **King**. De 1 a 4 pessoas; o computador completa a mesa. O grupo entra uma vez e pode mudar de jogo sem sair da mesa.

## Correr

```
npm install
npm run build
npm start        # http://localhost:3000
npm test         # regras e mesas
npm run sim      # força das AIs e duração das partidas
```

No Railway: build `npm run build`, start `node server/index.js`, health check `/health`. Não usar `npm start` em produção (o Railway tomaria cada paragem normal por uma falha). Uma única instância: as mesas vivem na memória do servidor e perdem-se quando este reinicia. A página de termos e privacidade é uma só para todos os jogos You+3: https://youplus3.com/pt/terms/ (`terms.mjs` no repositório youplus3-com). Atualizar se o jogo passar a guardar mais dados.

## Regras escolhidas

Joga-se para a direita nos três jogos. É sempre obrigatório assistir; o servidor recusa cartas não permitidas.

- **Sueca:** 40 cartas; ás 11, 7 10, rei 4, valete 3, dama 2. A última carta de quem dá é o trunfo. 61 a 90 pontos é 1 jogo, 91 ou mais 2, todas as vazas 4 (bandeira). Acaba aos 4 jogos. Com 60 a 60 ninguém marca e a mão seguinte vale mais um. Os pontos só aparecem no fim da mão.
- **Copas:** passam-se 3 cartas (esquerda, direita, frente, nenhuma). Começa o 2 de paus. Sem pontos na primeira vaza; não se sai a copas antes de cair uma. Dama de espadas 13. Quem fizer todas dá 26 aos outros. Acaba aos 50 ou 100; com empate no primeiro lugar joga-se mais uma mão.
- **King:** vazas −20, copas −20, homens −30, damas −50, rei de copas −160, duas últimas −90 cada; depois quatro festas (+25 por vaza, com ou sem trunfo) ou nulos (325, −75 por vaza). O dono da festa escolhe e joga primeiro; não há leilão. Nas mãos de copas e do rei não se sai a copas tendo outro naipe, e o rei de copas joga-se assim que não se puder assistir. As mãos com um total fixo param quando já saiu tudo.

## Código

- `shared/trick.js`: uma mão de vazas, comum a todos; `shared/sueca.js`, `copas.js`, `king.js`: o que cada jogo tem de seu
- `shared/match.js`: uma partida completa, sem relógio nem rede. Um jogo novo entra em `GAMES`, com textos em `client/i18n.js` e `client/guide.js`
- `shared/ai.js`: as AIs imaginam as cartas escondidas e jogam cada hipótese até ao fim; só usam o que esse jogador pode saber
- `server/room.js`: fases, tempos e lugares; nunca envia a mão de um jogador aos outros
- `client/scene.js`: mesa 3D; `client/textures.js`: desenho do baralho; `client/main.js`: interface
