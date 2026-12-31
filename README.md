# Last Trick

Coletânea de jogos de cartas clássicos para 4 lugares: **Sueca**, **Copas** e **King**. De 1 a 4 pessoas; a IA completa a mesa. O grupo entra uma vez e pode mudar de jogo sem sair da mesa.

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

A Sueca joga-se para a direita; a Copas e o King para a esquerda. É sempre obrigatório assistir; o servidor recusa cartas não permitidas.

- **Sueca:** 40 cartas; ás 11, 7 10, rei 4, valete 3, dama 2. A última carta de quem dá é o trunfo. 61 a 90 pontos é 1 jogo, 91 ou mais 2, todas as vazas 4 (bandeira). Acaba aos 4 jogos. Com 60 a 60 ninguém marca e a mão seguinte vale mais um. Os pontos só aparecem no fim da mão.
- **Copas:** passam-se 3 cartas (esquerda, direita, frente, nenhuma). Começa o 2 de paus. Sem pontos na primeira vaza; não se sai a copas antes de cair uma. Dama de espadas 13. Quem fizer todas dá 26 aos outros. Joga-se 1, 4 ou 10 séries (mãos), à escolha; um empate no primeiro lugar fica empate.
- **King:** casas −20, copas −20, homens −30, damas −50, rei de copas −160, duas últimas −90 cada; depois quatro leilões. Quem dá joga primeiro. Nas mãos de copas e do rei não se sai a copas tendo outro naipe, e o rei de copas joga-se assim que não se puder assistir. As mãos com um total fixo param quando já saiu tudo.
- **Leilões do King:** o dono é quem dá. A começar pela esquerda dele, os outros oferecem casas por 1+ 2+ 3+ 1− 4+ 5+ 6+ 2− 7+ 8+ (uma negativa vale três positivas); quem está mais perto da esquerda pode igualar. O dono aceita ou recusa (8+ não pode recusar) e, recusado, o comprador pode subir. Quem compra escolhe o trunfo e paga 25 ou 75 por casa oferecida, mesmo que fique negativo. Positivos: +25 por casa. Negativos: 325, −75 por casa. Sem ofertas acima de 3+, o dono pode fechar a mão (4 casas para ele, 3 para cada um).

## Código

- `shared/trick.js`: uma mão de vazas, comum a todos; `shared/sueca.js`, `copas.js`, `king.js`: o que cada jogo tem de seu
- `shared/match.js`: uma partida completa, sem relógio nem rede. Um jogo novo entra em `GAMES`, com textos em `client/i18n.js` e `client/guide.js`
- `shared/ai.js`: as AIs imaginam as cartas escondidas e jogam cada hipótese até ao fim; só usam o que esse jogador pode saber
- `server/room.js`: fases, tempos e lugares; nunca envia a mão de um jogador aos outros
- `client/scene.js`: mesa 3D; `client/textures.js`: desenho do baralho; `client/main.js`: interface

## Línguas, menu e som

Português, inglês, espanhol, francês, alemão e italiano, nas colunas de `client/i18n.js`. O botão You+3, o menu, o nickname e os níveis de música e efeitos vêm de `client/you3.js`, igual em todos os jogos You+3: muda-se no repositório youplus3-com e corre-se lá `node tools/share.mjs`.
