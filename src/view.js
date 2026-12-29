// Tabuleiro 3D: mesa, moldura, casas, peças, destaques, animações de lance e seleção por clique.
import * as THREE from 'three';
import { geometriasDasPecas } from './pieces.js';
import {
  materialDaPeca, materialDasCasas, materialDaMoldura, materialDaMesa,
  texturaDasCoordenadas, texturaDeSombra,
} from './materials.js';

const MEIA = 4.6; // metade do lado do tabuleiro com moldura
const ESPESSURA = 0.34;
const Y_MESA = -(ESPESSURA + 0.08);
const CIMA = new THREE.Vector3(0, 1, 0);
const suave = (t) => t * t * (3 - 2 * t);

export const posDaCasa = (casa) => new THREE.Vector3(casa.charCodeAt(0) - 97 - 3.5, 0, 3.5 - (Number(casa[1]) - 1));

function vagaDeCapturada(cor, i) {
  // Peças pretas capturadas ficam à direita das brancas; brancas capturadas, à esquerda.
  const lado = cor === 'b' ? 1 : -1;
  const col = Math.floor(i / 8);
  const lin = i % 8;
  return new THREE.Vector3(lado * (MEIA + 0.75 + col * 0.74), Y_MESA, lado * (3.4 - lin * 0.72));
}

export class Tabuleiro {
  constructor(palco) {
    this.palco = palco;
    this.grupo = new THREE.Group();
    palco.scene.add(this.grupo);
    this.geos = geometriasDasPecas();
    this.materiais = { w: null, b: null };
    this.escala = 1;
    this.porCasa = new Map();
    this.capturadas = { w: [], b: [] };
    this.pecas = new THREE.Group();
    this.grupo.add(this.pecas);
    this.raio = new THREE.Raycaster();
    this.plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.texSombra = texturaDeSombra();
    this.matSombra = new THREE.MeshBasicMaterial({
      map: this.texSombra, transparent: true, depthWrite: false, opacity: 0.75, toneMapped: false,
    });
    this.geoSombra = new THREE.PlaneGeometry(1.05, 1.05).rotateX(-Math.PI / 2);
    this.#montarBase();
    this.#montarDestaques();
  }

  // ---------- construção ----------

  #montarBase() {
    const r = 0.18;
    const s = new THREE.Shape();
    const m = MEIA - 0.04;
    s.moveTo(-m + r, -m);
    s.lineTo(m - r, -m);
    s.quadraticCurveTo(m, -m, m, -m + r);
    s.lineTo(m, m - r);
    s.quadraticCurveTo(m, m, m - r, m);
    s.lineTo(-m + r, m);
    s.quadraticCurveTo(-m, m, -m, m - r);
    s.lineTo(-m, -m + r);
    s.quadraticCurveTo(-m, -m, -m + r, -m);
    const bisel = 0.04;
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: ESPESSURA - bisel * 2, bevelEnabled: true, bevelThickness: bisel, bevelSize: bisel, bevelSegments: 4,
      curveSegments: 12,
    });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, -ESPESSURA + bisel - 0.003, 0);
    this.moldura = new THREE.Mesh(geo);
    this.moldura.castShadow = this.moldura.receiveShadow = true;

    this.casas = new THREE.Mesh(new THREE.PlaneGeometry(8, 8).rotateX(-Math.PI / 2));
    this.casas.receiveShadow = true;

    this.coordenadas = new THREE.Mesh(
      new THREE.PlaneGeometry(MEIA * 2, MEIA * 2).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        map: texturaDasCoordenadas(MEIA), transparent: true, depthWrite: false, toneMapped: false, opacity: 0.9,
        polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
      }),
    );
    this.coordenadas.position.y = 0.0005;

    const pes = new THREE.Mesh(
      new THREE.BoxGeometry(MEIA * 2 - 1, 0.08, MEIA * 2 - 1),
      new THREE.MeshStandardMaterial({ color: '#0c0c0c', roughness: 0.9 }),
    );
    pes.position.y = -ESPESSURA - 0.04;

    this.mesa = new THREE.Mesh(new THREE.CylinderGeometry(10.5, 10.5, 0.5, 128));
    this.mesa.position.y = Y_MESA - 0.25;
    this.mesa.receiveShadow = true;

    this.grupo.add(this.mesa, pes, this.moldura, this.casas, this.coordenadas);
  }

  #montarDestaques() {
    this.destaques = new THREE.Group();
    this.destaques.position.y = 0.002;
    this.grupo.add(this.destaques);
    const mat = (cor, opacity) => new THREE.MeshBasicMaterial({
      color: cor, transparent: true, opacity, depthWrite: false, toneMapped: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    const quadrado = new THREE.PlaneGeometry(0.98, 0.98).rotateX(-Math.PI / 2);
    this.formas = {
      ultimo: { geo: quadrado, mat: mat('#f2d13c', 0.34) },
      selecao: { geo: quadrado, mat: mat('#ffe14d', 0.55) },
      dica: { geo: quadrado, mat: mat('#3aa0ff', 0.5) },
      xeque: { geo: new THREE.CircleGeometry(0.49, 40).rotateX(-Math.PI / 2), mat: mat('#ff2a2a', 0.6) },
      alvo: { geo: new THREE.CircleGeometry(0.155, 32).rotateX(-Math.PI / 2), mat: mat('#28d17c', 0.8) },
      captura: { geo: new THREE.RingGeometry(0.37, 0.47, 48).rotateX(-Math.PI / 2), mat: mat('#28d17c', 0.85) },
    };
    this.camadas = {};
    for (const nome of ['ultimo', 'xeque', 'dica', 'selecao', 'alvos']) {
      this.camadas[nome] = new THREE.Group();
      this.destaques.add(this.camadas[nome]);
    }
  }

  marcar(camada, itens) {
    const g = this.camadas[camada];
    g.clear();
    for (const { casa, forma } of itens) {
      const f = this.formas[forma];
      const m = new THREE.Mesh(f.geo, f.mat);
      m.position.copy(posDaCasa(casa));
      g.add(m);
    }
    this.palco.invalidar();
  }

  // ---------- aparência ----------

  definirTema(tema) {
    for (const m of [this.casas.material, this.moldura.material]) {
      if (m?.map) m.map.dispose();
      m?.dispose?.();
    }
    this.casas.material = materialDasCasas(tema);
    this.moldura.material = materialDaMoldura(tema);
    this.palco.invalidar();
  }

  definirMesa(mesa) {
    this.mesa.material?.map?.dispose();
    this.mesa.material?.dispose?.();
    this.mesa.material = materialDaMesa(mesa);
    this.palco.invalidar();
  }

  mostrarCoordenadas(sim) {
    this.coordenadas.visible = sim;
    this.palco.invalidar();
  }

  definirMaterialDasPecas(id, corBrancas, corPretas, polimento) {
    const novos = { w: materialDaPeca(id, corBrancas, polimento), b: materialDaPeca(id, corPretas, polimento) };
    for (const m of this.pecas.children) m.material = novos[m.userData.cor];
    for (const c of ['w', 'b']) {
      this.materiais[c]?.map?.dispose();
      this.materiais[c]?.dispose();
    }
    this.materiais = novos;
    this.palco.invalidar();
  }

  definirEscala(e) {
    this.escala = e;
    for (const m of this.pecas.children) m.scale.setScalar(e);
    this.palco.invalidar();
  }

  // ---------- peças ----------

  #criarPeca(tipo, cor) {
    const m = new THREE.Mesh(this.geos[tipo], this.materiais[cor]);
    m.castShadow = m.receiveShadow = true;
    m.rotation.y = cor === 'b' ? Math.PI : 0;
    m.scale.setScalar(this.escala);
    m.userData = { tipo, cor, casa: null };
    const sombra = new THREE.Mesh(this.geoSombra, this.matSombra);
    sombra.position.y = 0.004;
    sombra.renderOrder = 1;
    m.add(sombra);
    this.pecas.add(m);
    return m;
  }

  /** Reconstrói tudo a partir do estado do chess.js (sem animação). */
  sincronizar(jogo) {
    this.pecas.clear();
    this.porCasa.clear();
    this.capturadas = { w: [], b: [] };
    for (const linha of jogo.board()) {
      for (const c of linha) {
        if (!c) continue;
        const m = this.#criarPeca(c.type, c.color);
        m.position.copy(posDaCasa(c.square));
        m.userData.casa = c.square;
        this.porCasa.set(c.square, m);
      }
    }
    for (const l of jogo.history({ verbose: true })) {
      if (!l.captured) continue;
      const cor = l.color === 'w' ? 'b' : 'w';
      const m = this.#criarPeca(l.captured, cor);
      m.position.copy(vagaDeCapturada(cor, this.capturadas[cor].length));
      this.capturadas[cor].push(m);
    }
    this.palco.invalidar();
  }

  /**
   * Leva a peça como uma mão faria: ergue, carrega e pousa. Na primeira metade do trajeto a cabeça
   * vai à frente; na segunda, a base passa à frente para pousar.
   * `rasante`: distância final percorrida já encostada no tabuleiro (usada para empurrar na captura).
   * `aoAvancar(falta)`: chamado a cada quadro com a distância horizontal que falta.
   */
  #carregar(m, destino, { ms, altura, rasante = 0, aoAvancar }) {
    const origem = m.position.clone();
    const plano = new THREE.Vector3(destino.x - origem.x, 0, destino.z - origem.z);
    const dist = plano.length();
    const dir = dist > 1e-6 ? plano.clone().divideScalar(dist) : new THREE.Vector3(0, 0, -1);
    const eixo = new THREE.Vector3().crossVectors(CIMA, dir).normalize();
    const guinada = m.quaternion.clone();
    const pega = new THREE.Vector3(0, m.geometry.boundingBox.max.y * m.scale.y * 0.72, 0);
    const amplitude = 0.3 * Math.min(1, dist / 1.4);
    const sombra = m.children[0];
    const ss = THREE.MathUtils.smoothstep;
    const q = new THREE.Quaternion();
    const braco = new THREE.Vector3();

    return this.palco.animar(ms, (_, t) => {
      const u = suave(THREE.MathUtils.clamp((t - 0.1) / 0.78, 0, 1));
      const falta = dist * (1 - u);
      let y = altura * ss(t, 0, 0.3);
      y *= rasante ? ss(falta, rasante, Math.min(dist, rasante + 1.3)) : 1 - ss(t, 0.62, 1);
      const inclinacao = amplitude * Math.sin(Math.PI * 2 * u) * Math.min(1, y / 0.22);
      q.setFromAxisAngle(eixo, inclinacao);
      // Gira em torno do ponto onde os dedos seguram, não da base.
      braco.copy(pega).applyQuaternion(q);
      m.position.set(
        origem.x + plano.x * u + pega.x - braco.x,
        THREE.MathUtils.lerp(origem.y, destino.y, u) + y + pega.y - braco.y,
        origem.z + plano.z * u + pega.z - braco.z,
      );
      m.quaternion.copy(q).multiply(guinada);
      sombra.visible = y < 0.04;
      aoAvancar?.(falta);
    }, (t) => t).then(() => {
      m.position.copy(destino);
      m.quaternion.copy(guinada);
      sombra.visible = true;
    });
  }

  /** Para onde a peça capturada é empurrada: a casa vizinha livre mais alinhada com o ataque. */
  #direcaoDoEmpurrao(casa, dir) {
    const f = casa.charCodeAt(0) - 97;
    const l = Number(casa[1]) - 1;
    let melhor = null;
    for (let df = -1; df <= 1; df++) {
      for (let dl = -1; dl <= 1; dl++) {
        if (!df && !dl) continue;
        const [nf, nl] = [f + df, l + dl];
        const dentro = nf >= 0 && nf < 8 && nl >= 0 && nl < 8;
        if (dentro && this.porCasa.has('abcdefgh'[nf] + (nl + 1))) continue;
        const v = new THREE.Vector3(df, 0, -dl).normalize();
        const alinhamento = v.dot(dir);
        if (!melhor || alinhamento > melhor.alinhamento) melhor = { v, alinhamento };
      }
    }
    return melhor && melhor.alinhamento > 0.3 ? { v: melhor.v, alcance: 0.7 } : { v: dir.clone(), alcance: 0.45 };
  }

  /**
   * Anima um lance já aplicado no chess.js (objeto verbose).
   * `aoPousar` é chamado quando a peça que se move toca a casa de destino.
   */
  async animarLance(l, aoPousar) {
    const m = this.porCasa.get(l.from);
    if (!m) return;
    const destino = posDaCasa(l.to);
    const plano = new THREE.Vector3(destino.x - m.position.x, 0, destino.z - m.position.z);
    const dist = plano.length();
    const dir = plano.clone().normalize();
    const ms = 430 + Math.min(dist, 6) * 85;
    const e = this.escala;

    let cap = null;
    let empurrar = null;
    if (l.captured) {
      const casaCap = l.flags.includes('e') ? l.to[0] + l.from[1] : l.to;
      cap = this.porCasa.get(casaCap);
      this.porCasa.delete(casaCap);
      this.porCasa.delete(l.from);
      if (cap && casaCap === l.to) {
        // A atacante chega rente ao tabuleiro e desloca a capturada, que balança com o toque.
        const { v, alcance } = this.#direcaoDoEmpurrao(l.to, dir);
        const base = cap.position.clone();
        const guinada = cap.quaternion.clone();
        const eixo = new THREE.Vector3().crossVectors(CIMA, v).normalize();
        const q = new THREE.Quaternion();
        const contato = 0.78;
        empurrar = (falta) => {
          const k = THREE.MathUtils.clamp((contato - falta) / contato, 0, 1);
          cap.position.copy(base).addScaledVector(v, alcance * e * suave(k));
          cap.quaternion.copy(q.setFromAxisAngle(eixo, 0.17 * Math.sin(Math.PI * k))).multiply(guinada);
        };
      }
    }

    this.porCasa.delete(l.from);
    this.porCasa.set(l.to, m);
    m.userData.casa = l.to;
    const cavalo = l.piece === 'n';
    await this.#carregar(m, destino, {
      ms: (cavalo ? ms + 120 : ms) + (empurrar ? 140 : 0),
      altura: (cavalo ? 1.5 : 0.42) * e,
      rasante: empurrar ? (cavalo ? 0.4 : 0.7) : 0,
      aoAvancar: empurrar,
    });
    aoPousar?.();

    if (cap) {
      // Só depois de empurrada a peça é pega e levada para fora do tabuleiro.
      cap.userData.casa = null;
      const fila = this.capturadas[cap.userData.cor];
      const vaga = vagaDeCapturada(cap.userData.cor, fila.length);
      fila.push(cap);
      await this.palco.animar(110, () => {});
      await this.#carregar(cap, vaga, { ms: 780, altura: 1.9 * e });
    }

    if (l.flags.includes('k') || l.flags.includes('q')) {
      const fileira = l.from[1];
      const [de, para] = l.flags.includes('k') ? ['h', 'f'] : ['a', 'd'];
      const torre = this.porCasa.get(de + fileira);
      if (torre) {
        this.porCasa.delete(de + fileira);
        this.porCasa.set(para + fileira, torre);
        torre.userData.casa = para + fileira;
        // A torre passa por cima do rei.
        await this.#carregar(torre, posDaCasa(para + fileira), { ms: 620, altura: 1.95 * e });
        aoPousar?.();
      }
    }

    if (l.promotion) {
      m.geometry = this.geos[l.promotion];
      m.userData.tipo = l.promotion;
      await this.palco.animar(320, (k) => m.scale.setScalar(e * (1 + 0.35 * Math.sin(Math.PI * k))));
      m.scale.setScalar(e);
    }
  }

  // ---------- clique ----------

  /** Casa sob o ponteiro (ou null). */
  casaEm(evento) {
    const canvas = this.palco.renderer.domElement;
    const r = canvas.getBoundingClientRect();
    const p = new THREE.Vector2(((evento.clientX - r.left) / r.width) * 2 - 1, -((evento.clientY - r.top) / r.height) * 2 + 1);
    this.raio.setFromCamera(p, this.palco.camera);
    const naMesa = [...this.porCasa.values()];
    const hit = this.raio.intersectObjects(naMesa, false)[0];
    if (hit) return hit.object.userData.casa;
    const ponto = new THREE.Vector3();
    if (!this.raio.ray.intersectPlane(this.plano, ponto)) return null;
    const f = Math.floor(ponto.x + 4);
    const l = Math.floor(4 - ponto.z);
    if (f < 0 || f > 7 || l < 0 || l > 7) return null;
    return 'abcdefgh'[f] + (l + 1);
  }
}
