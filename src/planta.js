// Planta baixa navegável (gerada por 01_captura/tools/exportar_planta.py).
// Grade em XZ no mundo do Bevy (= mundo do splat): 1 = dá para ficar ali.

export class Planta {
  constructor(dados) {
    this.origemX = dados.origem[0];
    this.origemZ = dados.origem[1];
    this.celula = dados.celula;
    this.nx = dados.nx;
    this.nz = dados.nz;
    this.pisoY = dados.piso_y;
    const bin = atob(dados.livre);
    this.livre = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) this.livre[i] = bin.charCodeAt(i);
  }

  static async carregar(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`não consegui carregar ${url} (${r.status})`);
    return new Planta(await r.json());
  }

  ehLivre(x, z) {
    const i = Math.floor((x - this.origemX) / this.celula);
    const j = Math.floor((z - this.origemZ) / this.celula);
    if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) return false;
    return this.livre[i * this.nz + j] === 1;
  }

  /** Move (x, z) por (dx, dz) sem entrar em células ocupadas, deslizando nas paredes. */
  mover(pos, dx, dz) {
    const dist = Math.hypot(dx, dz);
    const passos = Math.max(1, Math.ceil(dist / (this.celula * 0.5)));
    const sx = dx / passos;
    const sz = dz / passos;
    for (let k = 0; k < passos; k++) {
      if (this.ehLivre(pos.x + sx, pos.z + sz)) {
        pos.x += sx;
        pos.z += sz;
      } else if (this.ehLivre(pos.x + sx, pos.z)) {
        pos.x += sx;
      } else if (this.ehLivre(pos.x, pos.z + sz)) {
        pos.z += sz;
      } else {
        break;
      }
    }
  }

  /** Célula livre mais próxima de (x, z) (para o ponto de partida). */
  maisProximo(x, z) {
    if (this.ehLivre(x, z)) return { x, z };
    let melhor = null;
    let melhorD = Infinity;
    for (let i = 0; i < this.nx; i++) {
      for (let j = 0; j < this.nz; j++) {
        if (!this.livre[i * this.nz + j]) continue;
        const cx = this.origemX + (i + 0.5) * this.celula;
        const cz = this.origemZ + (j + 0.5) * this.celula;
        const d = (cx - x) ** 2 + (cz - z) ** 2;
        if (d < melhorD) {
          melhorD = d;
          melhor = { x: cx, z: cz };
        }
      }
    }
    return melhor ?? { x, z };
  }
}
