# Xadrez 3D

Xadrez 3D realista no navegador: Three.js (render PBR, sombras, câmera orbital), chess.js (regras)
e Stockfish em WebAssembly (adversário com Elo ajustável de 400 a 3200).

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # gera dist/ (sirva com `npm run preview` ou qualquer servidor estático)
```

- `src/pieces.js` — geometria procedural das peças (Staunton)
- `src/materials.js` — texturas procedurais e presets de peças, tabuleiro e mesa
- `src/stage.js` — renderizador, luzes, câmera
- `src/view.js` — tabuleiro, animações dos lances, seleção por clique
- `src/engine.js` — Stockfish (UCI) com limite de Elo
- `src/main.js` — fluxo do jogo e painel

O Stockfish (GPLv3) fica em `public/stockfish/`, copiado do pacote npm `stockfish`.
