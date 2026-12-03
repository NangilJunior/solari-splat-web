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
const URL_PLANTA = "./planta.json";

// Altura dos olhos acima do piso (m) e velocidades (m/s).
const ALTURA_OLHOS = 1.55;
const VEL_ANDAR = 1.4;
const VEL_CORRER = 2.8;
const FOV = 70;
// Partida: entrada da sala, olhando para a cozinha e a sala de jantar (o mesmo
// início do jogo no Bevy).
const INICIO = { x: 9.2, z: -0.75, olharX: -1.0, olharZ: -0.6 };

// Níveis de detalhe: o mesmo treino de 30k passos, decimado com
// `splat-transform --decimate-adaptive` (ver README).
const DETALHES = {
  alto: "./apartamento.sog", // 2 milhões de splats
  medio: "./apartamento_medio.sog", // 1 milhão
  leve: "./apartamento_leve.sog", // 500 mil
};
// Fração da resolução nativa da tela (já limitada a 2x em telas de alta densidade).
const RESOLUCOES = ["1", "0.75", "0.5"];

// Escolha inicial: ?detalhe=&resolucao= na URL, depois a última escolha salva,
// depois o padrão (celular começa no médio).
const escolha = {
  detalhe: matchMedia("(pointer: coarse)").matches ? "medio" : "alto",
  resolucao: "1",
};
try {
  Object.assign(escolha, JSON.parse(localStorage.getItem("qualidade") ?? "{}"));
} catch {}
if (parametros.has("detalhe")) escolha.detalhe = parametros.get("detalhe");
if (parametros.has("resolucao")) escolha.resolucao = parametros.get("resolucao");
if (!(escolha.detalhe in DETALHES)) escolha.detalhe = "alto";
if (!RESOLUCOES.includes(escolha.resolucao)) escolha.resolucao = "1";

function salvarEscolha() {
  try {
    localStorage.setItem("qualidade", JSON.stringify(escolha));
  } catch {}
}

const tela = document.getElementById("tela");
const painelInicio = document.getElementById("inicio");
const barra = document.getElementById("barra-progresso");
const textoProgresso = document.getElementById("texto-progresso");
const painelErro = document.getElementById("erro");
const botaoEntrar = document.getElementById("botao-entrar");

function mostrarErro(msg) {
  console.error(msg);
  painelErro.textContent = `Erro: ${msg}`;
  painelErro.classList.remove("oculto");
  painelInicio.classList.add("oculto");
}

const renderer = new THREE.WebGLRenderer({ canvas: tela, antialias: false });
function aplicarResolucao() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * Number(escolha.resolucao));
  renderer.setSize(innerWidth, innerHeight);
}
aplicarResolucao();

const cena = new THREE.Scene();
cena.background = new THREE.Color(0x14110f);
const camera = new THREE.PerspectiveCamera(FOV, innerWidth / innerHeight, 0.05, 100);
camera.rotation.order = "YXZ";

const spark = new SparkRenderer({ renderer });
cena.add(spark);

addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  aplicarResolucao();
});

const controles = new Controles(tela, {
  aoEntrar: () => painelInicio.classList.add("oculto"),
  aoSair: () => painelInicio.classList.remove("oculto"),
});
botaoEntrar.addEventListener("click", () => controles.entrar());
painelInicio.addEventListener("click", (e) => {
  if (e.target === painelInicio && !botaoEntrar.disabled) controles.entrar();
});

// Botões de escolha (Detalhe e Resolução).
function ligarSegmentos(id, chave, aoMudar) {
  const botoes = [...document.getElementById(id).querySelectorAll("button")];
  const marcar = () =>
    botoes.forEach((b) => b.setAttribute("aria-checked", String(b.dataset.valor === escolha[chave])));
  marcar();
  for (const b of botoes) {
    b.addEventListener("click", () => {
      if (escolha[chave] === b.dataset.valor) return;
      escolha[chave] = b.dataset.valor;
      marcar();
      salvarEscolha();
      aoMudar();
    });
  }
}
ligarSegmentos("escolha-resolucao", "resolucao", aplicarResolucao);
ligarSegmentos("escolha-detalhe", "detalhe", () => carregarSplat().catch((e) => mostrarErro(e.message ?? String(e))));

// Troca de splat: o atual continua na tela até o novo terminar de carregar. Se o
// usuário trocar de novo no meio, a carga antiga é descartada.
let splat = null;
let cargaAtual = 0;
async function carregarSplat() {
  const minha = ++cargaAtual;
  botaoEntrar.disabled = true;
  barra.style.width = "0";
  textoProgresso.textContent = "Carregando…";
  const novo = new SplatMesh({
    url: parametros.get("splat") ?? DETALHES[escolha.detalhe],
    onProgress: (e) => {
      if (minha === cargaAtual) progresso(e.loaded, e.lengthComputable ? e.total : 0);
    },
  });
  await novo.initialized;
  if (minha !== cargaAtual) {
    novo.dispose();
    return;
  }
  if (splat) {
    cena.remove(splat);
    splat.dispose();
  }
  splat = novo;
  cena.add(splat);
  barra.style.width = "100%";
  textoProgresso.textContent = "Pronto";
  botaoEntrar.disabled = false;
}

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

  await carregarSplat();
  // Para depuração e testes automáticos.
  window.passeio = {
    camera,
    controles,
    planta,
    pos,
    escolha,
    get splat() {
      return splat;
    },
  };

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
