// Controles em primeira pessoa: teclado + mouse (pointer lock) no desktop, joystick
// virtual (metade esquerda) + arrasto para olhar (metade direita) no celular.

const SENSIBILIDADE_MOUSE = 0.0022;
const SENSIBILIDADE_TOQUE = 0.005;
const RAIO_JOYSTICK = 50;
const LIMITE_PITCH = (85 * Math.PI) / 180;

export class Controles {
  constructor(elemento, { aoEntrar, aoSair } = {}) {
    this.elemento = elemento;
    this.yaw = 0;
    this.pitch = 0;
    this.teclas = new Set();
    this.ativo = false;
    // Joystick: vetor (-1..1) em tela; y positivo = para trás.
    this.joy = { x: 0, y: 0 };
    this.toqueJoy = null;
    this.toqueOlhar = null;
    this.aoEntrar = aoEntrar;
    this.aoSair = aoSair;
    this.joystick = document.getElementById("joystick");
    this.pino = document.getElementById("joystick-pino");

    addEventListener("keydown", (e) => this.teclas.add(e.code));
    addEventListener("keyup", (e) => this.teclas.delete(e.code));
    addEventListener("blur", () => this.teclas.clear());
    document.addEventListener("pointerlockchange", () => {
      const travado = document.pointerLockElement === this.elemento;
      if (!travado && this.ativo && !this.modoToque) this.sair();
    });
    document.addEventListener("mousemove", (e) => {
      if (document.pointerLockElement !== this.elemento) return;
      this.girar(e.movementX * SENSIBILIDADE_MOUSE, e.movementY * SENSIBILIDADE_MOUSE);
    });
    elemento.addEventListener("touchstart", (e) => this.toqueInicio(e), { passive: false });
    elemento.addEventListener("touchmove", (e) => this.toqueMove(e), { passive: false });
    elemento.addEventListener("touchend", (e) => this.toqueFim(e));
    elemento.addEventListener("touchcancel", (e) => this.toqueFim(e));
  }

  get modoToque() {
    return matchMedia("(pointer: coarse)").matches;
  }

  entrar() {
    this.ativo = true;
    if (!this.modoToque) {
      // Pode falhar (aba sem foco, iframe, headless): o passeio segue sem a trava.
      Promise.resolve(this.elemento.requestPointerLock?.()).catch(() => {});
    }
    this.aoEntrar?.();
  }

  sair() {
    this.ativo = false;
    this.teclas.clear();
    this.aoSair?.();
  }

  girar(dx, dy) {
    this.yaw -= dx;
    this.pitch = Math.max(-LIMITE_PITCH, Math.min(LIMITE_PITCH, this.pitch - dy));
  }

  /** Direção desejada no plano: {frente, lado} em -1..1, e se está correndo. */
  desejo() {
    let frente = 0;
    let lado = 0;
    const t = this.teclas;
    if (t.has("KeyW") || t.has("ArrowUp")) frente += 1;
    if (t.has("KeyS") || t.has("ArrowDown")) frente -= 1;
    if (t.has("KeyD") || t.has("ArrowRight")) lado += 1;
    if (t.has("KeyA") || t.has("ArrowLeft")) lado -= 1;
    frente -= this.joy.y;
    lado += this.joy.x;
    const n = Math.hypot(frente, lado);
    if (n > 1) {
      frente /= n;
      lado /= n;
    }
    return { frente, lado, correndo: t.has("ShiftLeft") || t.has("ShiftRight") };
  }

  toqueInicio(e) {
    if (!this.ativo) return;
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.clientX < innerWidth / 2 && this.toqueJoy === null) {
        this.toqueJoy = { id: t.identifier, x0: t.clientX, y0: t.clientY };
        this.joystick.style.left = `${t.clientX}px`;
        this.joystick.style.top = `${t.clientY}px`;
        this.joystick.classList.remove("oculto");
        this.pino.style.transform = "translate(0px, 0px)";
      } else if (this.toqueOlhar === null) {
        this.toqueOlhar = { id: t.identifier, x: t.clientX, y: t.clientY };
      }
    }
  }

  toqueMove(e) {
    if (!this.ativo) return;
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (this.toqueJoy && t.identifier === this.toqueJoy.id) {
        let dx = t.clientX - this.toqueJoy.x0;
        let dy = t.clientY - this.toqueJoy.y0;
        const d = Math.hypot(dx, dy);
        if (d > RAIO_JOYSTICK) {
          dx *= RAIO_JOYSTICK / d;
          dy *= RAIO_JOYSTICK / d;
        }
        this.joy.x = dx / RAIO_JOYSTICK;
        this.joy.y = dy / RAIO_JOYSTICK;
        this.pino.style.transform = `translate(${dx}px, ${dy}px)`;
      } else if (this.toqueOlhar && t.identifier === this.toqueOlhar.id) {
        this.girar((t.clientX - this.toqueOlhar.x) * SENSIBILIDADE_TOQUE, (t.clientY - this.toqueOlhar.y) * SENSIBILIDADE_TOQUE);
        this.toqueOlhar.x = t.clientX;
        this.toqueOlhar.y = t.clientY;
      }
    }
  }

  toqueFim(e) {
    for (const t of e.changedTouches) {
      if (this.toqueJoy && t.identifier === this.toqueJoy.id) {
        this.toqueJoy = null;
        this.joy.x = 0;
        this.joy.y = 0;
        this.joystick.classList.add("oculto");
      } else if (this.toqueOlhar && t.identifier === this.toqueOlhar.id) {
        this.toqueOlhar = null;
      }
    }
  }
}
