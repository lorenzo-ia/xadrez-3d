import { Chess } from 'chess.js';
import { criarPalco, AMBIENTES, VISTAS } from './stage.js';
import { Tabuleiro } from './view.js';
import { Motor, nomeDoElo, ELO_MAX } from './engine.js';
import { MATERIAIS_PECAS, TEMAS_TABULEIRO, MESAS } from './materials.js';
import { som } from './sound.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

// ---------- configuração persistente ----------

const PADRAO = {
  modo: 'ia', cor: 'w', elo: 1500, som: true,
  pecaMaterial: 'madeira', corBrancas: MATERIAIS_PECAS[0].brancas, corPretas: MATERIAIS_PECAS[0].pretas,
  polimento: 0.6, tamanho: 1,
  tema: 'nogueira', corClara: TEMAS_TABULEIRO[0].clara, corEscura: TEMAS_TABULEIRO[0].escura,
  corMoldura: TEMAS_TABULEIRO[0].moldura, mesa: 'madeira', ambiente: 'estudio',
  coordenadas: true, alvos: true, fov: 38, autoGirar: false, virarAuto: false,
};
const CHAVE = 'xadrez3d.cfg';
let salvo = {};
try { salvo = JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch { /* sem armazenamento */ }
const cfg = { ...PADRAO, ...salvo };
const salvar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(cfg)); } catch { /* ignora */ } };

// ---------- cena ----------

const palco = criarPalco($('#cena'));
const tabuleiro = new Tabuleiro(palco);
const jogo = new Chess();

let motor = null;
try { motor = new Motor(); motor.pronto.catch(() => { motor = null; }); } catch { motor = null; }

let ocupado = false; // animando um lance
let pensando = false;
let ficha = 0; // invalida respostas antigas do motor
let selecionada = null;
let lancesDaSelecao = [];
let dica = null;

const temaAtual = () => {
  const base = TEMAS_TABULEIRO.find((t) => t.id === cfg.tema) || TEMAS_TABULEIRO[0];
  return { ...base, clara: cfg.corClara, escura: cfg.corEscura, moldura: cfg.corMoldura };
};

function adiar(fn, ms) {
  let t;
  return () => { clearTimeout(t); t = setTimeout(fn, ms); };
}
const refazerPecas = adiar(() => tabuleiro.definirMaterialDasPecas(cfg.pecaMaterial, cfg.corBrancas, cfg.corPretas, cfg.polimento), 60);
const refazerTema = adiar(() => tabuleiro.definirTema(temaAtual()), 90);

// ---------- regras de vez ----------

const vezHumana = () => cfg.modo === 'pvp' || jogo.turn() === cfg.cor;

function limparSelecao() {
  selecionada = null;
  lancesDaSelecao = [];
  tabuleiro.marcar('selecao', []);
  tabuleiro.marcar('alvos', []);
}

function selecionar(casa) {
  selecionada = casa;
  lancesDaSelecao = jogo.moves({ square: casa, verbose: true });
  tabuleiro.marcar('selecao', [{ casa, forma: 'selecao' }]);
  const vistos = new Set();
  const alvos = [];
  for (const l of lancesDaSelecao) {
    if (vistos.has(l.to)) continue;
    vistos.add(l.to);
    alvos.push({ casa: l.to, forma: l.captured ? 'captura' : 'alvo' });
  }
  tabuleiro.marcar('alvos', cfg.alvos ? alvos : []);
}

function casaDoRei(cor) {
  for (const linha of jogo.board()) for (const c of linha) if (c && c.type === 'k' && c.color === cor) return c.square;
  return null;
}

function atualizarMarcas() {
  const h = jogo.history({ verbose: true });
  const u = h[h.length - 1];
  tabuleiro.marcar('ultimo', u ? [{ casa: u.from, forma: 'ultimo' }, { casa: u.to, forma: 'ultimo' }] : []);
  tabuleiro.marcar('xeque', jogo.isCheck() ? [{ casa: casaDoRei(jogo.turn()), forma: 'xeque' }] : []);
  tabuleiro.marcar('dica', dica ? [{ casa: dica.from, forma: 'dica' }, { casa: dica.to, forma: 'dica' }] : []);
}

// ---------- interface: estado e lista de lances ----------

const NOME = { w: 'brancas', b: 'pretas' };

function resultado() {
  if (jogo.isCheckmate()) {
    const v = jogo.turn() === 'w' ? 'b' : 'w';
    return { titulo: 'Xeque-mate!', texto: `Vitória das ${NOME[v]}.` };
  }
  if (jogo.isStalemate()) return { titulo: 'Empate', texto: 'Rei afogado: não há lances legais.' };
  if (jogo.isThreefoldRepetition()) return { titulo: 'Empate', texto: 'Tripla repetição de posição.' };
  if (jogo.isInsufficientMaterial()) return { titulo: 'Empate', texto: 'Material insuficiente para dar mate.' };
  if (jogo.isDraw()) return { titulo: 'Empate', texto: 'Regra dos 50 lances.' };
  return null;
}

function atualizarInterface() {
  const estado = $('#estado');
  const r = resultado();
  let texto;
  if (r) texto = `${r.titulo} ${r.texto}`;
  else if (pensando) texto = `Computador pensando (${cfg.elo})`;
  else texto = `Vez das ${NOME[jogo.turn()]}${jogo.isCheck() ? ' — xeque!' : ''}`;
  estado.textContent = texto;
  estado.classList.toggle('alerta', !r && jogo.isCheck());
  estado.classList.toggle('pensando', pensando && !r);

  const h = jogo.history();
  const lista = $('#lances');
  lista.innerHTML = '';
  for (let i = 0; i < h.length; i += 2) {
    const n = document.createElement('li');
    n.className = 'n';
    n.textContent = `${i / 2 + 1}.`;
    lista.append(n);
    for (const j of [i, i + 1]) {
      const li = document.createElement('li');
      li.textContent = h[j] ?? '';
      if (j === h.length - 1) li.className = 'atual';
      lista.append(li);
    }
  }
  lista.scrollTop = lista.scrollHeight;
  $('#desfazer').disabled = h.length === 0;
  $('#dica').disabled = !motor || !!r;
  $('#opcoes-ia').hidden = cfg.modo !== 'ia';
}

function mostrarFim() {
  const r = resultado();
  if (!r) return;
  $('#fim-titulo').textContent = r.titulo;
  $('#fim-texto').textContent = r.texto;
  $('#fim').hidden = false;
  som.tocar('fim');
}

// ---------- lances ----------

async function jogar(lance) {
  let l;
  try { l = jogo.move(lance); } catch { return; }
  ocupado = true;
  dica = null;
  limparSelecao();
  tabuleiro.marcar('dica', []);
  tabuleiro.marcar('xeque', []);
  await tabuleiro.animarLance(l, () => som.tocar(l.captured ? 'captura' : 'lance'));
  if (jogo.isCheck()) som.tocar('xeque');
  ocupado = false;
  atualizarMarcas();
  atualizarInterface();
  if (jogo.isGameOver()) return mostrarFim();
  if (cfg.modo === 'pvp' && cfg.virarAuto) palco.voarPara({ az: jogo.turn() === 'w' ? 0 : 180 });
  if (!vezHumana()) lanceDoComputador();
}

function lanceAleatorio() {
  const todos = jogo.moves({ verbose: true });
  const l = todos[Math.floor(Math.random() * todos.length)];
  return l.from + l.to + (l.promotion || '');
}

async function lanceDoComputador() {
  const minha = ++ficha;
  pensando = true;
  atualizarInterface();
  const inicio = performance.now();
  let uci;
  try {
    if (!motor || Math.random() < motor.chanceDeErro(cfg.elo)) uci = lanceAleatorio();
    else uci = await motor.melhorLance(jogo.fen(), { elo: cfg.elo, ms: 250 + (cfg.elo / ELO_MAX) * 1100 });
  } catch {
    uci = lanceAleatorio();
  }
  const falta = 650 - (performance.now() - inicio);
  if (falta > 0) await new Promise((ok) => setTimeout(ok, falta));
  if (minha !== ficha) return;
  pensando = false;
  atualizarInterface();
  await jogar({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
}

function cancelarMotor() {
  ficha++;
  if (pensando) motor?.parar();
  pensando = false;
}

function reposicionar() {
  dica = null;
  limparSelecao();
  tabuleiro.sincronizar(jogo);
  atualizarMarcas();
  atualizarInterface();
  if (!jogo.isGameOver() && !vezHumana()) lanceDoComputador();
}

function novoJogo() {
  if (ocupado) return;
  cancelarMotor();
  jogo.reset();
  $('#fim').hidden = true;
  reposicionar();
  palco.voarPara(cfg.modo === 'ia' && cfg.cor === 'b' ? VISTAS.pretas : VISTAS.brancas);
}

function desfazer() {
  if (ocupado || !jogo.history().length) return;
  cancelarMotor();
  jogo.undo();
  if (cfg.modo === 'ia' && !vezHumana() && jogo.history().length) jogo.undo();
  $('#fim').hidden = true;
  reposicionar();
}

async function pedirDica() {
  if (!motor || ocupado || pensando || !vezHumana() || jogo.isGameOver()) return;
  const minha = ++ficha;
  $('#dica').disabled = true;
  const uci = await motor.melhorLance(jogo.fen(), { elo: ELO_MAX, ms: 600 });
  $('#dica').disabled = false;
  if (minha !== ficha) return;
  dica = { from: uci.slice(0, 2), to: uci.slice(2, 4) };
  atualizarMarcas();
}

function escolherPromocao() {
  return new Promise((ok) => {
    const modal = $('#promocao');
    modal.hidden = false;
    modal.onclick = (e) => {
      const b = e.target.closest('[data-peca]');
      modal.hidden = true;
      ok(b ? b.dataset.peca : null);
    };
  });
}

async function cliqueNaCasa(casa) {
  if (ocupado || jogo.isGameOver() || !vezHumana()) return;
  if (!casa) return limparSelecao();
  const destino = lancesDaSelecao.filter((l) => l.to === casa);
  if (selecionada && destino.length) {
    let promotion;
    if (destino[0].promotion) {
      promotion = await escolherPromocao();
      if (!promotion) return;
    }
    return jogar({ from: selecionada, to: casa, promotion });
  }
  const peca = jogo.get(casa);
  if (peca && peca.color === jogo.turn() && casa !== selecionada) selecionar(casa);
  else limparSelecao();
}

// ---------- ponteiro: clique (sem arrastar) joga; arrastar gira a câmera ----------

const canvas = $('#cena');
let toque = null;
canvas.addEventListener('pointerdown', (e) => { toque = { x: e.clientX, y: e.clientY, botao: e.button }; });
canvas.addEventListener('pointerup', (e) => {
  if (!toque || toque.botao !== 0) return;
  const moveu = Math.hypot(e.clientX - toque.x, e.clientY - toque.y);
  toque = null;
  if (moveu < 6) cliqueNaCasa(tabuleiro.casaEm(e));
});
canvas.addEventListener('pointermove', (e) => {
  if (e.buttons) return;
  const casa = !ocupado && vezHumana() && !jogo.isGameOver() ? tabuleiro.casaEm(e) : null;
  const p = casa && jogo.get(casa);
  const jogavel = casa && ((p && p.color === jogo.turn()) || lancesDaSelecao.some((l) => l.to === casa));
  canvas.style.cursor = jogavel ? 'pointer' : 'grab';
});

// ---------- painel ----------

function aplicar(chave) {
  switch (chave) {
    case 'pecaMaterial': {
      const m = MATERIAIS_PECAS.find((x) => x.id === cfg.pecaMaterial);
      cfg.corBrancas = m.brancas;
      cfg.corPretas = m.pretas;
      refletir();
      refazerPecas();
      break;
    }
    case 'corBrancas': case 'corPretas': case 'polimento': refazerPecas(); break;
    case 'tamanho': tabuleiro.definirEscala(cfg.tamanho); break;
    case 'tema': {
      const t = TEMAS_TABULEIRO.find((x) => x.id === cfg.tema);
      Object.assign(cfg, { corClara: t.clara, corEscura: t.escura, corMoldura: t.moldura });
      refletir();
      refazerTema();
      break;
    }
    case 'corClara': case 'corEscura': case 'corMoldura': refazerTema(); break;
    case 'mesa': tabuleiro.definirMesa(MESAS.find((x) => x.id === cfg.mesa) || MESAS[0]); break;
    case 'ambiente': palco.definirAmbiente(cfg.ambiente); break;
    case 'coordenadas': tabuleiro.mostrarCoordenadas(cfg.coordenadas); break;
    case 'alvos': if (selecionada) selecionar(selecionada); break;
    case 'fov': palco.definirFov(cfg.fov); break;
    case 'autoGirar': palco.controls.autoRotate = cfg.autoGirar; palco.invalidar(); break;
    case 'som': som.ativo = cfg.som; break;
    case 'modo': case 'cor':
      if (ocupado) break;
      cancelarMotor();
      limparSelecao();
      atualizarInterface();
      if (cfg.modo === 'ia') palco.voarPara(cfg.cor === 'b' ? VISTAS.pretas : VISTAS.brancas);
      if (!jogo.isGameOver() && !vezHumana()) lanceDoComputador();
      break;
    case 'elo': break;
    default:
  }
  salvar();
}

const FORMATO = {
  polimento: (v) => `${Math.round(v * 100)}%`,
  tamanho: (v) => `${Math.round(v * 100)}%`,
  fov: (v) => `${v}°`,
};

/** Leva os valores de cfg para os controles. */
function refletir() {
  for (const el of $$('[data-chave]')) {
    const k = el.dataset.chave;
    if (el.classList.contains('chips')) {
      for (const b of el.children) b.classList.toggle('ativa', b.dataset.valor === String(cfg[k]));
    } else if (el.type === 'checkbox') el.checked = !!cfg[k];
    else el.value = cfg[k];
  }
  for (const el of $$('[data-mostra]')) el.textContent = FORMATO[el.dataset.mostra](cfg[el.dataset.mostra]);
  $('#elo').value = cfg.elo;
  $('#elo-valor').textContent = cfg.elo;
  $('#elo-nome').textContent = nomeDoElo(cfg.elo);
}

function montarPainel() {
  const chips = (sel, lista) => {
    $(sel).innerHTML = lista.map((x) => `<button data-valor="${x.id}">${x.nome}</button>`).join('');
  };
  chips('#chips-material', MATERIAIS_PECAS);
  chips('#chips-tema', TEMAS_TABULEIRO);
  chips('#chips-mesa', MESAS);
  chips('#chips-ambiente', AMBIENTES);

  for (const el of $$('[data-chave]')) {
    const k = el.dataset.chave;
    if (el.classList.contains('chips')) {
      el.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b || String(cfg[k]) === b.dataset.valor) return;
        cfg[k] = b.dataset.valor;
        refletir();
        aplicar(k);
      });
    } else {
      el.addEventListener('input', () => {
        cfg[k] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? Number(el.value) : el.value;
        refletir();
        aplicar(k);
      });
    }
  }

  $('#elo').addEventListener('input', (e) => {
    cfg.elo = Number(e.target.value);
    refletir();
    salvar();
  });

  for (const b of $$('.abas button')) {
    b.addEventListener('click', () => {
      for (const o of $$('.abas button')) o.classList.toggle('ativa', o === b);
      for (const s of $$('section[data-painel]')) s.classList.toggle('ativa', s.dataset.painel === b.dataset.aba);
    });
  }

  $('#novo').addEventListener('click', novoJogo);
  $('#fim-novo').addEventListener('click', novoJogo);
  $('#fim-fechar').addEventListener('click', () => { $('#fim').hidden = true; });
  $('#desfazer').addEventListener('click', desfazer);
  $('#dica').addEventListener('click', pedirDica);
  $('#copiar-pgn').addEventListener('click', async (e) => {
    try {
      await navigator.clipboard.writeText(jogo.pgn());
      e.target.textContent = 'Copiado!';
    } catch {
      e.target.textContent = 'Não foi possível copiar';
    }
    setTimeout(() => { e.target.textContent = 'Copiar PGN'; }, 1400);
  });

  // câmera
  $('#vistas').addEventListener('click', (e) => {
    const v = e.target.closest('[data-vista]');
    if (v) palco.voarPara(VISTAS[v.dataset.vista]);
  });
  const orbita = { az: $('#az'), el: $('#el'), dist: $('#dist') };
  const mostrarOrbita = () => {
    const o = palco.lerOrbita();
    for (const k of ['az', 'el', 'dist']) if (document.activeElement !== orbita[k]) orbita[k].value = o[k];
    $('#az-valor').textContent = `${Math.round(o.az)}°`;
    $('#el-valor').textContent = `${Math.round(o.el)}°`;
    $('#dist-valor').textContent = o.dist.toFixed(1);
  };
  for (const k of ['az', 'el', 'dist']) {
    orbita[k].addEventListener('input', () => {
      palco.porOrbita({ ...palco.lerOrbita(), [k]: Number(orbita[k].value) });
      mostrarOrbita();
    });
    orbita[k].addEventListener('change', () => orbita[k].blur());
  }
  palco.controls.addEventListener('change', mostrarOrbita);
  mostrarOrbita();

  // abrir/fechar painel: desloca o centro da cena para a área livre
  const painel = $('#painel');
  const ajustar = () => {
    const aberto = !painel.classList.contains('fechado');
    palco.definirDeslocamento(aberto && window.innerWidth > 760 ? painel.offsetWidth : 0);
  };
  $('#alternar-painel').addEventListener('click', () => { painel.classList.toggle('fechado'); ajustar(); });
  window.addEventListener('resize', ajustar);
  ajustar();
}

// ---------- início ----------

montarPainel();
refletir();
som.ativo = cfg.som;
palco.definirAmbiente(cfg.ambiente);
palco.definirFov(cfg.fov);
palco.controls.autoRotate = cfg.autoGirar;
tabuleiro.definirTema(temaAtual());
tabuleiro.definirMesa(MESAS.find((x) => x.id === cfg.mesa) || MESAS[0]);
tabuleiro.mostrarCoordenadas(cfg.coordenadas);
tabuleiro.definirMaterialDasPecas(cfg.pecaMaterial, cfg.corBrancas, cfg.corPretas, cfg.polimento);
tabuleiro.definirEscala(cfg.tamanho);
if (cfg.modo === 'ia' && cfg.cor === 'b') palco.porOrbita(VISTAS.pretas);
reposicionar();

// Para depuração no console.
window.xadrez = { jogo, palco, tabuleiro, cfg, jogar, reposicionar };
