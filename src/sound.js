// Sons sintetizados (Web Audio): batida de madeira no lance, captura e aviso de xeque.
let ctx = null;

function audio() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function batida(t, volume, tom) {
  const a = audio();
  const n = a.sampleRate * 0.08;
  const buf = a.createBuffer(1, n, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
  const ruido = a.createBufferSource();
  ruido.buffer = buf;
  const filtro = a.createBiquadFilter();
  filtro.type = 'bandpass';
  filtro.frequency.value = tom;
  filtro.Q.value = 1.4;
  const g = a.createGain();
  g.gain.value = volume;
  ruido.connect(filtro).connect(g).connect(a.destination);
  ruido.start(t);

  const o = a.createOscillator();
  const go = a.createGain();
  o.frequency.setValueAtTime(tom * 0.22, t);
  o.frequency.exponentialRampToValueAtTime(tom * 0.1, t + 0.09);
  go.gain.setValueAtTime(volume * 0.9, t);
  go.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
  o.connect(go).connect(a.destination);
  o.start(t);
  o.stop(t + 0.12);
}

function nota(t, freq, dur, volume) {
  const a = audio();
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = 'sine';
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(volume, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur);
}

export const som = {
  ativo: true,
  tocar(tipo) {
    if (!this.ativo) return;
    try {
      const t = audio().currentTime;
      if (tipo === 'lance') batida(t, 0.5, 900);
      if (tipo === 'captura') { batida(t, 0.7, 700); batida(t + 0.07, 0.45, 1100); }
      if (tipo === 'xeque') { nota(t, 880, 0.25, 0.12); nota(t + 0.09, 1175, 0.3, 0.1); }
      if (tipo === 'fim') [523, 659, 784, 1047].forEach((f, i) => nota(t + i * 0.13, f, 0.5, 0.1));
    } catch { /* áudio indisponível */ }
  },
};
