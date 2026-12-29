// Palco: renderizador, câmera orbital, luzes, ambiente e laço de animação.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const AMBIENTES = [
  { id: 'estudio', nome: 'Estúdio', sol: '#fff4e6', forca: 3.4, env: 0.34, fundo: 0.22, ceu: '#ffffff', exposicao: 0.92 },
  { id: 'quente', nome: 'Luz quente', sol: '#ffc98f', forca: 3.2, env: 0.24, fundo: 0.12, ceu: '#ffd9b0', exposicao: 0.92 },
  { id: 'noite', nome: 'Noite', sol: '#9fbcff', forca: 1.7, env: 0.1, fundo: 0.04, ceu: '#8fa8ff', exposicao: 1.05 },
  { id: 'dia', nome: 'Dia claro', sol: '#ffffff', forca: 4.0, env: 0.5, fundo: 0.75, ceu: '#ffffff', exposicao: 0.92 },
];

export const VISTAS = {
  brancas: { az: 0, el: 46, dist: 15.2 },
  pretas: { az: 180, el: 46, dist: 15.2 },
  topo: { el: 89, dist: 17 },
  lateral: { az: 90, el: 36, dist: 14.5 },
  cinema: { az: 32, el: 20, dist: 11.5 },
};

const GRAUS = Math.PI / 180;
const suave = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function criarPalco(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.background = scene.environment;
  scene.backgroundBlurriness = 0.55;

  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 3.5;
  controls.maxDistance = 30;
  controls.minPolarAngle = 0.01;
  controls.maxPolarAngle = Math.PI / 2 - 3 * GRAUS;
  controls.autoRotateSpeed = 0.8;

  const sol = new THREE.DirectionalLight('#ffffff', 2.6);
  sol.position.set(-5.5, 11, 3.5);
  sol.castShadow = true;
  sol.shadow.mapSize.set(4096, 4096);
  Object.assign(sol.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30 });
  sol.shadow.camera.updateProjectionMatrix();
  sol.shadow.bias = -0.0002;
  sol.shadow.normalBias = 0.015;
  sol.shadow.radius = 5;
  scene.add(sol);

  const ceu = new THREE.HemisphereLight('#ffffff', '#20140c', 0.15);
  scene.add(ceu);
  const contra = new THREE.DirectionalLight('#cfe0ff', 0.5);
  contra.position.set(6, 5, -7);
  scene.add(contra);

  // ----- laço: só redesenha quando algo mudou -----
  let sujo = true;
  const invalidar = () => { sujo = true; };
  const animacoes = new Set();
  controls.addEventListener('change', invalidar);

  /** Anima de 0 a 1 em `ms`; devolve uma Promise resolvida no fim. */
  function animar(ms, passo, curva = suave) {
    return new Promise((fim) => {
      const a = { t0: null, ms, passo, curva, fim };
      animacoes.add(a);
      invalidar();
    });
  }

  let deslocamento = 0;
  function redimensionar() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    if (deslocamento) camera.setViewOffset(w, h, deslocamento / 2, 0, w, h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    invalidar();
  }
  window.addEventListener('resize', redimensionar);

  function quadro(agora) {
    for (const a of animacoes) {
      a.t0 ??= agora;
      const t = Math.min(1, (agora - a.t0) / a.ms);
      a.passo(a.curva(t), t);
      if (t >= 1) {
        animacoes.delete(a);
        a.fim();
      }
      sujo = true;
    }
    controls.update();
    if (sujo) {
      sujo = false;
      renderer.render(scene, camera);
    }
  }
  renderer.setAnimationLoop(quadro);

  // ----- câmera em coordenadas esféricas (graus) -----
  function lerOrbita() {
    const d = camera.position.clone().sub(controls.target);
    const dist = d.length();
    return {
      az: Math.atan2(d.x, d.z) / GRAUS,
      el: Math.asin(THREE.MathUtils.clamp(d.y / dist, -1, 1)) / GRAUS,
      dist,
    };
  }

  function porOrbita({ az, el, dist }) {
    const e = THREE.MathUtils.clamp(el, 3, 89.4) * GRAUS;
    const a = az * GRAUS;
    camera.position.set(
      controls.target.x + dist * Math.sin(a) * Math.cos(e),
      controls.target.y + dist * Math.sin(e),
      controls.target.z + dist * Math.cos(a) * Math.cos(e),
    );
    camera.lookAt(controls.target);
    invalidar();
  }

  let voo = 0;
  function voarPara(destino, ms = 900) {
    const de = lerOrbita();
    const para = { ...de, ...destino };
    const giro = ((((para.az - de.az) % 360) + 540) % 360) - 180;
    const alvo0 = controls.target.clone();
    const meu = ++voo;
    return animar(ms, (k) => {
      if (meu !== voo) return;
      controls.target.lerpVectors(alvo0, new THREE.Vector3(0, 0, 0), k);
      porOrbita({
        az: de.az + giro * k,
        el: de.el + (para.el - de.el) * k,
        dist: de.dist + (para.dist - de.dist) * k,
      });
    });
  }
  controls.addEventListener('start', () => { voo++; });

  function definirAmbiente(id) {
    const a = AMBIENTES.find((x) => x.id === id) || AMBIENTES[0];
    sol.color.set(a.sol);
    sol.intensity = a.forca;
    ceu.color.set(a.ceu);
    scene.environmentIntensity = a.env;
    scene.backgroundIntensity = a.fundo;
    renderer.toneMappingExposure = a.exposicao;
    invalidar();
  }

  porOrbita(VISTAS.brancas);
  redimensionar();

  return {
    scene, camera, renderer, controls, invalidar, animar, lerOrbita, porOrbita, voarPara, definirAmbiente,
    redimensionar, quadro,
    definirFov(fov) { camera.fov = fov; camera.updateProjectionMatrix(); invalidar(); },
    definirDeslocamento(px) { deslocamento = px; redimensionar(); },
  };
}
