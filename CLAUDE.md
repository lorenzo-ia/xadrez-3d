# CLAUDE.md

## O projeto

Xadrez 3D realista no navegador. Three.js desenha (PBR, sombras, câmera orbital),
chess.js cuida das regras e o Stockfish em WebAssembly é o adversário, com Elo de 400
a 3200. Sem servidor: `npm run build` gera um site estático. Idioma: português (Brasil).

## Comandos

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # gera dist/ (base './', abre de qualquer pasta)
npm run preview    # serve o dist/
```

## Estrutura

- `src/main.js` fluxo do jogo, painel e configurações (salvas no `localStorage`,
  chave `xadrez3d.cfg`).
- `src/engine.js` o Stockfish num Web Worker, falando UCI.
- `src/view.js` tabuleiro, animações e seleção por clique; `src/stage.js` render,
  luzes e câmera.
- `src/pieces.js` geometria das peças (Staunton); `src/materials.js` texturas e presets.
- `public/stockfish/` o Stockfish (GPLv3), copiado do pacote npm `stockfish`.

## Regras

- Força do computador: o `UCI_Elo` do Stockfish só vai de 1320 a 3190. Abaixo disso,
  `motor.chanceDeErro(elo)` mistura lances aleatórios. Mexer no Elo = mexer nos dois.
- Regras do xadrez vêm do chess.js. Não reimplementar validação de lance.
- Atualizou o pacote `stockfish`: copiar de novo os arquivos para `public/stockfish/`
  (inclusive o `Copying.txt`) e conferir o nome no `new Worker(...)` do `engine.js`.
- Peças e texturas são geradas por código: não adicionar modelos 3D nem imagens
  pesadas sem o usuário pedir.
- Conferir mudança visual com `npm run dev` no navegador. O agente não vê a tela:
  pedir para o usuário olhar ou tirar print.
- Mudou um arquivo de `src/` de papel: atualizar a lista do README.
- Commits em português, no infinitivo, com prefixo (`feat:`, `fix:`, `docs:`,
  `refactor:`, `build:`).
