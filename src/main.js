// Passeio em primeira pessoa pelo Gaussian Splatting do apartamento.
//
// O splat foi treinado no sistema de coordenadas do Bevy (metros, Y para cima,
// alinhado no COLMAP), que coincide com o do three.js: não precisa de rotação nem
// escala. A planta navegável usa o mesmo sistema.

import * as THREE from "three";
import { SparkRenderer, SplatMesh } from "@sparkjsdev/spark";
import { Planta } from "./planta.js";
import { Controles } from "./controles.js";

const parametros = new URLSearchParams(location.search);
const URL_SPLAT = parametros.get("splat") ?? "./apartamento.sog";
const URL_PLANTA = "./planta.json";

// Altura dos olhos acima do piso (m) e velocidades (m/s).
const ALTURA_OLHOS = 1.55;
const VEL_ANDAR = 1.4;
const VEL_CORRER = 2.8;
const FOV = 70;
// Partida: entrada da sala, olhando para a cozinha e a sala de jantar (o mesmo
// início do jogo no Bevy).
const INICIO = { x: 9.2, z: -0.75, olharX: -1.0, olharZ: -0.6 };

const tela = document.getElementById("tela");
const painelCarregando = document.getElementById("carregando");
const painelInicio = document.getElementById("inicio");
const barra = document.getElementById("barra-progresso");
const textoProgresso = document.getElementById("texto-progresso");
const painelErro = document.getElementById("erro");

function mostrarErro(msg) {
  console.error(msg);
  painelErro.textContent = `Erro: ${msg}`;
  painelErro.classList.remove("oculto");
  painelCarregando.classList.add("oculto");
}

const renderer = new THREE.WebGLRenderer({ canvas: tela, antialias: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);

const cena = new THREE.Scene();
cena.background = new THREE.Color(0x14110f);
const camera = new THREE.PerspectiveCamera(FOV, innerWidth / innerHeight, 0.05, 100);
camera.rotation.order = "YXZ";

const spark = new SparkRenderer({ renderer });
cena.add(spark);

addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

const controles = new Controles(tela, {
  aoEntrar: () => painelInicio.classList.add("oculto"),
  aoSair: () => painelInicio.classList.remove("oculto"),
});
document.getElementById("botao-entrar").addEventListener("click", () => controles.entrar());
painelInicio.addEventListener("click", (e) => {
  if (e.target === painelInicio) controles.entrar();
});

function progresso(carregado, total) {
  const mb = (n) => (n / 1e6).toFixed(1);
  if (total > 0) {
    const p = Math.min(100, (100 * carregado) / total);
    barra.style.width = `${p}%`;
    textoProgresso.textContent = `${p.toFixed(0)}% — ${mb(carregado)} de ${mb(total)} MB`;
  } else {
    textoProgresso.textContent = `${mb(carregado)} MB`;
  }
}

async function iniciar() {
  const planta = await Planta.carregar(URL_PLANTA);
  const pos = planta.maisProximo(INICIO.x, INICIO.z);
  controles.yaw = Math.atan2(-INICIO.olharX, -INICIO.olharZ);
  const olhosY = planta.pisoY + ALTURA_OLHOS;

  const splat = new SplatMesh({
    url: URL_SPLAT,
    onProgress: (e) => progresso(e.loaded, e.lengthComputable ? e.total : 0),
  });
  cena.add(splat);
  await splat.initialized;
  textoProgresso.textContent = "Pronto";
  painelCarregando.classList.add("oculto");
  painelInicio.classList.remove("oculto");
  // Para depuração e testes automáticos.
  window.passeio = { camera, controles, planta, pos, splat };

  const relogio = new THREE.Timer();
  relogio.connect(document);
  renderer.setAnimationLoop(() => {
    relogio.update();
    const dt = Math.min(relogio.getDelta(), 0.1);
    if (controles.ativo) {
      const { frente, lado, correndo } = controles.desejo();
      const v = (correndo ? VEL_CORRER : VEL_ANDAR) * dt;
      const s = Math.sin(controles.yaw);
      const c = Math.cos(controles.yaw);
      // Frente = −Z girado por yaw; direita = +X girado por yaw.
      const dx = (-s * frente + c * lado) * v;
      const dz = (-c * frente - s * lado) * v;
      planta.mover(pos, dx, dz);
    }
    camera.position.set(pos.x, olhosY, pos.z);
    camera.rotation.set(controles.pitch, controles.yaw, 0);
    renderer.render(cena, camera);
  });
}

iniciar().catch((e) => mostrarErro(e.message ?? String(e)));
