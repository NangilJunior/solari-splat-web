// Verificação headless do passeio web via Chrome DevTools Protocol.
// Uso: node verificar.mjs <url> <pasta_saida> <poses_bevy.json> [mobile]
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { join } from "node:path";

const [, , URL, SAIDA, POSES, MODO] = process.argv;
const mobile = MODO === "mobile";
const W = mobile ? 390 : 1600, H = mobile ? 844 : 900;
const perfil = mkdtempSync(join(SAIDA, "perfil-"));
const chrome = spawn("/usr/bin/google-chrome-stable", [
  "--headless=new", `--user-data-dir=${perfil}`, "--remote-debugging-port=9333",
  "--use-angle=vulkan", "--enable-features=Vulkan", "--ignore-gpu-blocklist", "--enable-gpu",
  `--window-size=${W},${H}`, "--no-first-run", "about:blank",
], { stdio: ["ignore", "ignore", "pipe"] });
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
for (let i = 0; i < 50; i++) {
  try {
    const alvos = await (await fetch("http://127.0.0.1:9333/json")).json();
    const pg = alvos.find((t) => t.type === "page");
    if (pg) { ws = new WebSocket(pg.webSocketDebuggerUrl); break; }
  } catch {}
  await espera(200);
}
await new Promise((r) => ws.addEventListener("open", r));
let id = 0; const pend = new Map(); const logs = [];
ws.addEventListener("message", (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
  if (m.method === "Runtime.consoleAPICalled") logs.push(`[${m.params.type}] ` + m.params.args.map((a) => a.value ?? a.description).join(" "));
  if (m.method === "Runtime.exceptionThrown") logs.push("[exception] " + (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text));
  if (m.method === "Log.entryAdded") logs.push(`[log:${m.params.entry.level}] ${m.params.entry.text}`);
});
const cmd = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const avaliar = async (expr) => (await cmd("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value;
const foto = async (nome) => {
  const r = await cmd("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(SAIDA, nome), Buffer.from(r.result.data, "base64"));
};
await cmd("Runtime.enable"); await cmd("Log.enable"); await cmd("Page.enable");
if (mobile) {
  await cmd("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 3, mobile: true });
  await cmd("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  await cmd("Emulation.setEmitTouchEventsForMouse", { enabled: true, configuration: "mobile" });
}
const t0 = Date.now();
await cmd("Page.navigate", { url: URL });
await espera(1500);
await foto(`${MODO ?? "desktop"}_0_carregando.png`);
for (let i = 0; i < 240 && !(await avaliar("!!window.passeio")); i++) await espera(250);
const tCarga = (Date.now() - t0) / 1000;
await espera(1000);
await foto(`${MODO ?? "desktop"}_1_inicio.png`);
const info = await avaliar(`({gpu: (()=>{const g=document.createElement('canvas').getContext('webgl2');const d=g.getExtension('WEBGL_debug_renderer_info');return d?g.getParameter(d.UNMASKED_RENDERER_WEBGL):'?'})(), splats: passeio.splat.packedSplats?.numSplats ?? passeio.splat.numSplats, pos: {...passeio.pos}})`);
const res = { tCarga, info };

// Entra e anda para a frente com W por 2 s (usa o mesmo caminho do teclado/toque).
await avaliar("document.getElementById('botao-entrar').click()");
await espera(300);
const antes = await avaliar("({...passeio.pos})");
if (mobile) {
  // Joystick: arrasta para cima na metade esquerda.
  await cmd("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 90, y: 700 }] });
  for (let k = 1; k <= 10; k++) { await cmd("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 90, y: 700 - 5 * k }] }); await espera(30); }
  await espera(1700);
  await foto(`mobile_2_joystick.png`);
  await cmd("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
} else {
  await cmd("Input.dispatchKeyEvent", { type: "keyDown", code: "KeyW", key: "w" });
  await espera(2000);
  await cmd("Input.dispatchKeyEvent", { type: "keyUp", code: "KeyW", key: "w" });
}
const depois = await avaliar("({...passeio.pos})");
res.andar = { antes, depois, dist: Math.hypot(depois.x - antes.x, depois.z - antes.z) };
await foto(`${MODO ?? "desktop"}_3_andou.png`);

// Colisão: anda 10 s na mesma direção; deve parar numa parede, dentro de célula livre.
await avaliar("passeio.controles.teclas.add('KeyW'); passeio.controles.teclas.add('ShiftLeft')");
await espera(6000);
await avaliar("passeio.controles.teclas.clear()");
res.colisao = await avaliar("({pos: {...passeio.pos}, livre: passeio.planta.ehLivre(passeio.pos.x, passeio.pos.z)})");

// Teletransporta para algumas poses da captura (mesma posição XZ e direção).
if (!mobile) {
  const quadros = JSON.parse(readFileSync(POSES)).quadros;
  res.salas = [];
  for (const k of [0, 150, 250, 350, 450, 560, 650]) {
    const q = quadros[k]; const [x, y, z, w] = q.rotacao_xyzw;
    // frente = q * (0,0,-1)
    const fx = -(2 * (x * z + w * y)), fy = -(2 * (y * z - w * x)), fz = -(1 - 2 * (x * x + y * y));
    const yaw = Math.atan2(-fx, -fz), pitch = Math.asin(Math.max(-1, Math.min(1, fy)));
    await avaliar(`passeio.pos.x=${q.posicao[0]}; passeio.pos.z=${q.posicao[2]}; passeio.controles.yaw=${yaw}; passeio.controles.pitch=${pitch}; passeio.camera.fov=60; passeio.camera.updateProjectionMatrix(); 1`);
    await espera(1200);
    await foto(`sala_${String(k).padStart(5, "0")}.png`);
    res.salas.push(k);
  }
}
res.logs = logs;
writeFileSync(join(SAIDA, `resultado_${MODO ?? "desktop"}.json`), JSON.stringify(res, null, 2));
console.log(JSON.stringify(res, null, 2));
ws.close(); chrome.kill(); await espera(500);
process.exit(0);
