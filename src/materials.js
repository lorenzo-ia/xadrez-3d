// Texturas procedurais (madeira, mármore, liso) e materiais PBR de peças, tabuleiro e mesa.
import * as THREE from 'three';

export const MATERIAIS_PECAS = [
  { id: 'madeira', nome: 'Madeira', brancas: '#e2bf8a', pretas: '#2c1b11' },
  { id: 'marmore', nome: 'Mármore', brancas: '#f1ede4', pretas: '#1e2024' },
  { id: 'metal', nome: 'Metal', brancas: '#e8b85a', pretas: '#c4c8cf' },
  { id: 'vidro', nome: 'Vidro', brancas: '#f4fbff', pretas: '#3a4a5c' },
  { id: 'resina', nome: 'Resina', brancas: '#efe6d2', pretas: '#242220' },
];

export const TEMAS_TABULEIRO = [
  { id: 'nogueira', nome: 'Nogueira e Bordo', tipo: 'madeira', clara: '#e6cb9c', escura: '#7b4a2b', moldura: '#3c2416' },
  { id: 'ebano', nome: 'Ébano e Marfim', tipo: 'madeira', clara: '#efe2c6', escura: '#2b1e18', moldura: '#17110e' },
  { id: 'cerejeira', nome: 'Cerejeira', tipo: 'madeira', clara: '#f0d2a8', escura: '#9c4a2f', moldura: '#5a2416' },
  { id: 'marmore', nome: 'Mármore', tipo: 'marmore', clara: '#ece8df', escura: '#35463f', moldura: '#1b1c1e' },
  { id: 'torneio', nome: 'Torneio', tipo: 'liso', clara: '#eeeed2', escura: '#769656', moldura: '#2c3a28' },
  { id: 'gelo', nome: 'Azul Gelo', tipo: 'marmore', clara: '#e4edf5', escura: '#587aa0', moldura: '#1f2c3b' },
];

export const MESAS = [
  { id: 'madeira', nome: 'Madeira escura', tipo: 'madeira', cor: '#3a2417' },
  { id: 'feltro', nome: 'Feltro verde', tipo: 'feltro', cor: '#1d5a3a' },
  { id: 'marmore', nome: 'Mármore', tipo: 'marmore', cor: '#d9d5cc' },
  { id: 'preto', nome: 'Preto fosco', tipo: 'liso', cor: '#141416' },
];

function aleatorio(semente) {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function tela(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

const rgba = (cor, a) => `rgba(${(cor.r * 255) | 0},${(cor.g * 255) | 0},${(cor.b * 255) | 0},${a})`;

// As cores são tratadas como sRGB "de tela" para desenhar no canvas.
function tons(hex) {
  const base = new THREE.Color();
  base.setStyle(hex, THREE.LinearSRGBColorSpace);
  return base;
}

function desenharMadeira(ctx, w, h, hex, rng) {
  const base = tons(hex);
  const escuro = base.clone().multiplyScalar(0.5);
  const claro = base.clone().lerp(new THREE.Color(1, 1, 1), 0.3);
  const k = w / 512;
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 16; i++) {
    const x = rng() * w;
    const l = (20 + rng() * 110) * k;
    ctx.fillStyle = rgba(rng() < 0.7 ? escuro : claro, 0.03 + rng() * 0.08);
    for (const dx of [-w, 0, w]) ctx.fillRect(x + dx, 0, l, h);
  }
  for (let i = 0; i < 300; i++) {
    const x0 = rng() * w;
    const amp = rng() * 7 * k;
    const f = ((1 + Math.floor(rng() * 3)) * Math.PI * 2) / h;
    const fase = rng() * 6.28;
    ctx.lineWidth = (0.4 + rng() * 1.5) * k;
    ctx.strokeStyle = rgba(rng() < 0.78 ? escuro : claro, 0.05 + rng() * 0.17);
    for (const dx of [-w, 0, w]) {
      ctx.beginPath();
      for (let y = 0; y <= h; y += 8) {
        const x = x0 + dx + Math.sin(y * f + fase) * amp;
        if (y === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
}

function desenharMarmore(ctx, w, h, hex, rng) {
  const base = tons(hex);
  const hsl = base.getHSL({});
  const veio = hsl.l > 0.5
    ? base.clone().multiplyScalar(0.42)
    : base.clone().lerp(new THREE.Color(1, 1, 1), 0.72);
  const k = w / 512;
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 46; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const r = (30 + rng() * 120) * k;
    const cor = rng() < 0.5 ? veio : new THREE.Color(1, 1, 1);
    for (const dx of [-w, 0, w]) {
      const g = ctx.createRadialGradient(x + dx, y, 0, x + dx, y, r);
      g.addColorStop(0, rgba(cor, 0.07));
      g.addColorStop(1, rgba(cor, 0));
      ctx.fillStyle = g;
      ctx.fillRect(x + dx - r, y - r, r * 2, r * 2);
    }
  }
  // Cada veio é traçado duas vezes: um halo largo e fraco e um fio fino por cima.
  ctx.lineJoin = ctx.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    let x = rng() * w;
    let y = rng() * h;
    let ang = rng() * 6.28;
    const pts = [[x, y]];
    const n = 20 + Math.floor(rng() * 50);
    for (let j = 0; j < n; j++) {
      ang += (rng() - 0.5) * 0.9;
      x += Math.cos(ang) * 11 * k;
      y += Math.sin(ang) * 11 * k;
      pts.push([x, y]);
    }
    const largura = (0.5 + rng() * 2.2) * k;
    const forca = 0.12 + rng() * 0.4;
    for (const [mult, alfa] of [[5, 0.16], [2.4, 0.3], [1, 1]]) {
      ctx.lineWidth = largura * mult;
      ctx.strokeStyle = rgba(veio, forca * alfa);
      for (const dx of [-w, 0, w]) {
        ctx.beginPath();
        pts.forEach(([px, py], j) => (j ? ctx.lineTo(px + dx, py) : ctx.moveTo(px + dx, py)));
        ctx.stroke();
      }
    }
  }
}

function desenharLiso(ctx, w, h, hex, rng, forca = 0.05) {
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < (w * h) / 120; i++) {
    ctx.fillStyle = rng() < 0.5 ? `rgba(0,0,0,${rng() * forca})` : `rgba(255,255,255,${rng() * forca})`;
    ctx.fillRect(rng() * w, rng() * h, 1 + rng() * 2, 1 + rng() * 2);
  }
}

const DESENHO = { madeira: desenharMadeira, marmore: desenharMarmore, liso: desenharLiso, feltro: (c, w, h, hex, r) => desenharLiso(c, w, h, hex, r, 0.16) };

function textura(canvas, repetir = true) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repetir) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function texturaDe(tipo, hex, tamanho = 512, semente = 7) {
  const [c, ctx] = tela(tamanho);
  DESENHO[tipo](ctx, tamanho, tamanho, hex, aleatorio(semente));
  return textura(c);
}

// ---------- Peças ----------

/** polimento: 0 (fosco) a 1 (espelhado). */
export function materialDaPeca(id, hex, polimento = 0.6) {
  const aspereza = (base) => THREE.MathUtils.clamp(base * (1.9 - 1.5 * polimento), 0.02, 1);
  const semente = parseInt(hex.slice(1), 16) || 1;
  switch (id) {
    case 'madeira':
      return new THREE.MeshPhysicalMaterial({
        map: texturaDe('madeira', hex, 512, semente),
        roughness: aspereza(0.42), clearcoat: 0.25 + polimento * 0.6, clearcoatRoughness: 0.25,
      });
    case 'marmore':
      return new THREE.MeshPhysicalMaterial({
        map: texturaDe('marmore', hex, 512, semente),
        roughness: aspereza(0.2), clearcoat: 1, clearcoatRoughness: aspereza(0.08),
      });
    case 'metal':
      return new THREE.MeshPhysicalMaterial({ color: hex, metalness: 1, roughness: aspereza(0.24) });
    case 'vidro':
      return new THREE.MeshPhysicalMaterial({
        color: '#ffffff', metalness: 0, roughness: aspereza(0.06), transmission: 1, ior: 1.5,
        thickness: 0.45, attenuationColor: hex, attenuationDistance: 0.6, specularIntensity: 1,
      });
    default:
      return new THREE.MeshPhysicalMaterial({
        color: hex, roughness: aspereza(0.34), clearcoat: 0.4, clearcoatRoughness: 0.3,
      });
  }
}

// ---------- Tabuleiro ----------

export function texturaDasCasas(tema) {
  const S = 2048;
  const c = S / 8;
  const [cv, ctx] = tela(S);
  const rng = aleatorio(99);
  const ladrilho = (hex, semente) => {
    const [t, tc] = tela(1024);
    DESENHO[tema.tipo](tc, 1024, 1024, hex, aleatorio(semente));
    return t;
  };
  const clara = ladrilho(tema.clara, 11);
  const escura = ladrilho(tema.escura, 23);
  for (let lin = 0; lin < 8; lin++) {
    for (let col = 0; col < 8; col++) {
      const ehEscura = (col + (7 - lin)) % 2 === 0;
      const sx = rng() * (1024 - c);
      const sy = rng() * (1024 - c);
      ctx.drawImage(ehEscura ? escura : clara, sx, sy, c, c, col * c, lin * c, c, c);
    }
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 8; i++) {
    ctx.beginPath();
    ctx.moveTo(i * c, 0);
    ctx.lineTo(i * c, S);
    ctx.moveTo(0, i * c);
    ctx.lineTo(S, i * c);
    ctx.stroke();
  }
  return textura(cv, false);
}

export function materialDasCasas(tema) {
  const p = { madeira: [0.34, 0.7, 0.18], marmore: [0.1, 1, 0.04], liso: [0.6, 0.1, 0.5] }[tema.tipo];
  return new THREE.MeshPhysicalMaterial({
    map: texturaDasCasas(tema), roughness: p[0], clearcoat: p[1], clearcoatRoughness: p[2],
  });
}

export function materialDaMoldura(tema) {
  const tipo = tema.tipo === 'liso' ? 'madeira' : tema.tipo;
  const map = texturaDe(tipo, tema.moldura, 1024, 5);
  map.repeat.set(0.22, 0.22);
  return new THREE.MeshPhysicalMaterial({
    map, roughness: tipo === 'marmore' ? 0.12 : 0.4, clearcoat: tipo === 'marmore' ? 1 : 0.6, clearcoatRoughness: 0.2,
  });
}

/** Letras e números na moldura + filete em volta das casas. meia = metade do lado total. */
export function texturaDasCoordenadas(meia, cor = '#d9b46a') {
  const S = 2048;
  const [cv, ctx] = tela(S);
  const px = S / (meia * 2);
  const centro = S / 2;
  ctx.strokeStyle = cor;
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = px * 0.035;
  const borda = 4 * px + px * 0.07;
  ctx.strokeRect(centro - borda, centro - borda, borda * 2, borda * 2);
  ctx.fillStyle = cor;
  ctx.font = `600 ${px * 0.24}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const margem = (4 + (meia - 4) * 0.52) * px;
  const escrever = (texto, x, y, girar) => {
    ctx.save();
    ctx.translate(x, y);
    if (girar) ctx.rotate(Math.PI);
    ctx.fillText(texto, 0, 0);
    ctx.restore();
  };
  for (let i = 0; i < 8; i++) {
    const d = (i - 3.5) * px;
    const letra = 'abcdefgh'[i];
    const numero = String(8 - i);
    escrever(letra, centro + d, centro + margem, false);
    escrever(letra, centro + d, centro - margem, true);
    escrever(numero, centro - margem, centro + d, false);
    escrever(numero, centro + margem, centro + d, true);
  }
  return textura(cv, false);
}

// ---------- Mesa ----------

export function materialDaMesa(mesa) {
  const map = texturaDe(mesa.tipo, mesa.cor, 1024, 3);
  map.repeat.set(mesa.tipo === 'feltro' ? 10 : 3, mesa.tipo === 'feltro' ? 10 : 3);
  const extra = {
    madeira: { roughness: 0.45, clearcoat: 0.35, clearcoatRoughness: 0.35 },
    feltro: { roughness: 1, sheen: 1, sheenRoughness: 0.6, sheenColor: new THREE.Color(mesa.cor).multiplyScalar(1.6) },
    marmore: { roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.06 },
    liso: { roughness: 0.75 },
  }[mesa.tipo];
  return new THREE.MeshPhysicalMaterial({ map, ...extra });
}

export function texturaDeSombra() {
  const [cv, ctx] = tela(128);
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,0.5)');
  g.addColorStop(0.5, 'rgba(0,0,0,0.22)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(cv);
}
