// Stockfish (WASM) num Web Worker, falando UCI. A força é limitada por Elo.
export const ELO_MIN = 400;
export const ELO_MAX = 3200;

export function nomeDoElo(elo) {
  if (elo < 700) return 'Iniciante';
  if (elo < 1000) return 'Novato';
  if (elo < 1400) return 'Casual';
  if (elo < 1800) return 'Jogador de clube';
  if (elo < 2200) return 'Avançado';
  if (elo < 2500) return 'Mestre';
  if (elo < 2900) return 'Grande Mestre';
  if (elo < ELO_MAX) return 'Super GM';
  return 'Stockfish no máximo';
}

export class Motor {
  constructor() {
    this.eloMin = 1320;
    this.eloMax = 3190;
    this.fila = Promise.resolve();
    this.aoResponder = null;
    this.worker = new Worker(`${import.meta.env.BASE_URL}stockfish/stockfish-19-lite-single.js`);
    this.pronto = new Promise((ok, falha) => {
      this.worker.onerror = (e) => falha(new Error(e.message || 'Falha ao carregar o Stockfish'));
      this.worker.onmessage = ({ data }) => {
        const linha = typeof data === 'string' ? data : '';
        const m = linha.match(/option name UCI_Elo .*min (\d+) max (\d+)/);
        if (m) {
          this.eloMin = Number(m[1]);
          this.eloMax = Number(m[2]);
        }
        if (linha === 'uciok') this.worker.postMessage('isready');
        if (linha === 'readyok') ok();
        if (linha.startsWith('bestmove') && this.aoResponder) {
          const responder = this.aoResponder;
          this.aoResponder = null;
          responder(linha.split(' ')[1]);
        }
      };
    });
    this.worker.postMessage('uci');
  }

  /**
   * Abaixo do Elo mínimo do Stockfish, parte dos lances é sorteada (ver `chanceDeErro`);
   * aqui o motor só precisa jogar no seu nível mais fraco.
   */
  melhorLance(fen, { elo, ms }) {
    const rodar = async () => {
      await this.pronto;
      const limitar = elo < ELO_MAX;
      this.worker.postMessage(`setoption name UCI_LimitStrength value ${limitar}`);
      if (limitar) {
        const e = Math.max(this.eloMin, Math.min(this.eloMax, Math.round(elo)));
        this.worker.postMessage(`setoption name UCI_Elo value ${e}`);
      }
      this.worker.postMessage(`position fen ${fen}`);
      return new Promise((ok) => {
        this.aoResponder = ok;
        this.worker.postMessage(`go movetime ${Math.round(ms)}`);
      });
    };
    this.fila = this.fila.then(rodar, rodar);
    return this.fila;
  }

  /** Probabilidade de um lance aleatório para Elos abaixo do que o Stockfish simula. */
  chanceDeErro(elo) {
    if (elo >= this.eloMin) return 0;
    return 0.6 * Math.pow((this.eloMin - elo) / (this.eloMin - ELO_MIN), 1.2);
  }

  parar() {
    this.worker.postMessage('stop');
  }
}
