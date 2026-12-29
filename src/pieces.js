// Geometria procedural das peças no estilo Staunton.
// Unidade: 1 = lado de uma casa do tabuleiro. Todas as peças nascem com a base em y = 0.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { Evaluator, Brush, SUBTRACTION } from 'three-bvh-csg';

const SEGMENTOS = 72;
const VINCO = Math.PI / 5;

function torno(path) {
  const geo = new THREE.LatheGeometry(path.getPoints(14), SEGMENTOS);
  return geo;
}

function acabar(...geos) {
  const partes = geos.map((g) => {
    const limpa = new THREE.BufferGeometry();
    const fonte = g.index ? g.toNonIndexed() : g;
    limpa.setAttribute('position', fonte.getAttribute('position'));
    limpa.setAttribute('uv', fonte.getAttribute('uv'));
    limpa.setAttribute('normal', fonte.getAttribute('normal'));
    return toCreasedNormals(limpa, VINCO);
  });
  const geo = partes.length > 1 ? mergeGeometries(partes) : partes[0];
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

// Pé + anel abaulado + haste côncava, comum a quase todas as peças.
function corpo(R, yPescoco, rPescoco) {
  const p = new THREE.Path();
  p.moveTo(0, 0);
  p.lineTo(R * 0.95, 0);
  p.quadraticCurveTo(R, 0, R, R * 0.06);
  p.lineTo(R, R * 0.2);
  p.quadraticCurveTo(R, R * 0.28, R * 0.92, R * 0.3);
  p.lineTo(R * 0.84, R * 0.32);
  p.quadraticCurveTo(R * 0.92, R * 0.5, R * 0.74, R * 0.6);
  p.bezierCurveTo(R * 0.5, R * 0.78, rPescoco, yPescoco * 0.55, rPescoco, yPescoco);
  return p;
}

function colar(p, y, r, t, rDentro) {
  p.lineTo(r * 0.92, y);
  p.quadraticCurveTo(r, y, r, y + t * 0.5);
  p.quadraticCurveTo(r, y + t, r * 0.92, y + t);
  p.lineTo(rDentro, y + t);
}

// Esfera que nasce em y0 e fecha no eixo.
function bola(p, y0, cy, r) {
  const a0 = Math.asin(Math.max(-1, (y0 - cy) / r));
  p.lineTo(r * Math.cos(a0), y0);
  p.absarc(0, cy, r, a0, Math.PI / 2, false);
}

function peao() {
  const p = corpo(0.28, 0.5, 0.085);
  colar(p, 0.5, 0.175, 0.045, 0.08);
  bola(p, 0.545, 0.68, 0.155);
  return acabar(torno(p));
}

function torre() {
  const p = corpo(0.33, 0.6, 0.19);
  colar(p, 0.6, 0.265, 0.05, 0.2);
  p.lineTo(0.2, 0.68);
  p.quadraticCurveTo(0.2, 0.77, 0.275, 0.8);
  p.lineTo(0.275, 0.9);
  p.lineTo(0.19, 0.9);
  p.lineTo(0.19, 0.855);
  p.lineTo(0, 0.855);

  const ameias = [];
  const n = 6;
  const passo = (Math.PI * 2) / n;
  for (let i = 0; i < n; i++) {
    const a0 = i * passo + passo * 0.16;
    const a1 = (i + 1) * passo - passo * 0.16;
    const s = new THREE.Shape();
    s.absarc(0, 0, 0.275, a0, a1, false);
    s.absarc(0, 0, 0.19, a1, a0, true);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.085, bevelEnabled: false, curveSegments: 10 });
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0.9, 0);
    ameias.push(g);
  }
  return acabar(torno(p), ...ameias);
}

function bispo() {
  const p = corpo(0.33, 0.72, 0.085);
  colar(p, 0.72, 0.205, 0.05, 0.1);
  p.lineTo(0.1, 0.8);
  colar(p, 0.8, 0.155, 0.035, 0.09);
  p.bezierCurveTo(0.21, 0.87, 0.2, 1.02, 0.045, 1.185);
  bola(p, 1.185, 1.222, 0.047);
  let geo = torno(p);

  // Fenda diagonal da mitra (subtração booleana); sem ela o bispo continua válido.
  try {
    const a = new Brush(geo);
    a.updateMatrixWorld();
    const b = new Brush(new THREE.BoxGeometry(0.4, 0.034, 0.5));
    b.position.set(0.17, 1.05, 0);
    b.rotation.z = THREE.MathUtils.degToRad(52);
    b.updateMatrixWorld();
    const ev = new Evaluator();
    ev.attributes = ['position', 'normal', 'uv'];
    ev.useGroups = false;
    const r = ev.evaluate(a, b, SUBTRACTION);
    if (r.geometry.getAttribute('position').count > 0) geo = r.geometry;
  } catch (e) {
    console.warn('Bispo sem fenda:', e);
  }
  geo.rotateY(Math.PI / 2); // fenda voltada para a frente
  return acabar(geo);
}

function dama() {
  const p = corpo(0.36, 0.95, 0.09);
  colar(p, 0.95, 0.225, 0.05, 0.11);
  p.lineTo(0.11, 1.03);
  colar(p, 1.03, 0.168, 0.035, 0.1);
  p.bezierCurveTo(0.1, 1.16, 0.13, 1.26, 0.22, 1.335);
  p.lineTo(0.22, 1.352);
  p.lineTo(0.165, 1.352);
  p.quadraticCurveTo(0.14, 1.43, 0.04, 1.445);
  bola(p, 1.445, 1.483, 0.048);

  const perolas = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const g = new THREE.SphereGeometry(0.033, 18, 12);
    g.translate(Math.cos(a) * 0.196, 1.362, Math.sin(a) * 0.196);
    perolas.push(g);
  }
  return acabar(torno(p), ...perolas);
}

function rei() {
  const p = corpo(0.37, 1.0, 0.095);
  colar(p, 1.0, 0.238, 0.055, 0.12);
  p.lineTo(0.12, 1.085);
  colar(p, 1.085, 0.178, 0.04, 0.105);
  p.bezierCurveTo(0.105, 1.22, 0.14, 1.31, 0.225, 1.385);
  p.quadraticCurveTo(0.24, 1.405, 0.215, 1.42);
  p.bezierCurveTo(0.15, 1.475, 0.07, 1.475, 0.05, 1.485);
  p.lineTo(0.05, 1.505);
  p.lineTo(0, 1.505);

  const [y0, y1, y2, y3] = [1.495, 1.59, 1.645, 1.71];
  const a = 0.028;
  const b = 0.085;
  const s = new THREE.Shape([
    [-a, y0], [a, y0], [a, y1], [b, y1], [b, y2], [a, y2],
    [a, y3], [-a, y3], [-a, y2], [-b, y2], [-b, y1], [-a, y1],
  ].map(([x, y]) => new THREE.Vector2(x, y)));
  const cruz = new THREE.ExtrudeGeometry(s, {
    depth: 0.034, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2,
  });
  cruz.translate(0, 0, -0.017);
  return acabar(torno(p), cruz);
}

// Corpo orgânico: anéis elípticos ao longo de uma espinha no plano xy.
// estacoes: [x, y, meiaLarguraNoPlano, meiaLarguraLateral]
function modelar(estacoes, { fechaInicio = true, fechaFim = true, n = 30, seg = 36 } = {}) {
  const centro = new THREE.CatmullRomCurve3(estacoes.map((e) => new THREE.Vector3(e[0], e[1], 0)));
  const raios = new THREE.CatmullRomCurve3(estacoes.map((e) => new THREE.Vector3(e[2], e[3], 0)));
  const arred = (d) => (d >= 1 ? 1 : Math.sqrt(1 - (1 - d) ** 2));
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const c = centro.getPoint(t);
    const T = centro.getTangent(t);
    const r = raios.getPoint(t);
    let k = 1;
    if (fechaInicio) k *= arred(t / 0.18);
    if (fechaFim) k *= arred((1 - t) / 0.18);
    k = Math.max(k, 0.001);
    for (let j = 0; j <= seg; j++) {
      const th = (j / seg) * Math.PI * 2;
      const ca = Math.cos(th);
      const na = r.x * k * ca;
      const nb = r.y * k * Math.sin(th) * (0.78 + 0.22 * ca);
      pos.push(c.x + T.y * na, c.y - T.x * na, nb);
      uv.push(j / seg, t * 2);
    }
  }
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < seg; j++) {
      const a = i * (seg + 1) + j;
      const b = a + seg + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function cavalo() {
  const R = 0.34;
  const p = corpo(R, 0.33, 0.235);
  colar(p, 0.33, 0.268, 0.045, 0);

  // Tudo em unidades de R, olhando para +x.
  const pescoco = modelar([
    [0.02, -0.08, 0.74, 0.66],
    [0.0, 0.45, 0.66, 0.58],
    [-0.1, 0.95, 0.52, 0.47],
    [-0.1, 1.4, 0.44, 0.4],
    [0.02, 1.78, 0.4, 0.35],
    [0.2, 2.02, 0.3, 0.26],
  ], { fechaInicio: false });
  const cabeca = modelar([
    [-0.08, 1.92, 0.3, 0.27],
    [0.25, 1.72, 0.37, 0.3],
    [0.6, 1.44, 0.3, 0.24],
    [0.9, 1.18, 0.22, 0.19],
    [1.1, 1.0, 0.17, 0.16],
  ]);
  const crina = modelar([
    [-0.6, 0.25, 0.1, 0.1],
    [-0.66, 0.9, 0.13, 0.1],
    [-0.56, 1.5, 0.14, 0.1],
    [-0.3, 2.0, 0.14, 0.1],
    [0.02, 2.2, 0.1, 0.09],
  ], { n: 20, seg: 16 });
  const partes = [pescoco, cabeca, crina];
  for (const lado of [-1, 1]) {
    const orelha = new THREE.ConeGeometry(0.105, 0.42, 14);
    orelha.scale(1, 1, 0.6);
    orelha.rotateX(lado * 0.22);
    orelha.rotateZ(-0.3);
    orelha.translate(0.14, 2.2, lado * 0.15);
    const olho = new THREE.SphereGeometry(0.05, 14, 10);
    olho.translate(0.36, 1.78, lado * 0.235);
    const narina = new THREE.SphereGeometry(0.045, 12, 8);
    narina.translate(1.1, 1.08, lado * 0.1);
    partes.push(orelha, olho, narina);
  }
  const e = R * 0.94;
  for (const g of partes) {
    g.translate(-0.14, 0, 0);
    g.scale(e, e, e);
    g.translate(0, 0.37, 0);
    g.rotateY(Math.PI / 2); // frente = -z
  }
  return acabar(torno(p), ...partes);
}

let cache = null;

/** Geometrias indexadas pela letra do chess.js: p n b r q k. */
export function geometriasDasPecas() {
  if (!cache) {
    cache = { p: peao(), n: cavalo(), b: bispo(), r: torre(), q: dama(), k: rei() };
  }
  return cache;
}
