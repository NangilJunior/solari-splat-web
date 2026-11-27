# Solari Splat Web

Passeio em primeira pessoa por um apartamento em **Gaussian Splatting**, no navegador (desktop e celular).

**Abrir:** https://nangiljunior.github.io/solari-splat-web/

A cena foi renderizada com o path tracer do [Bevy](https://bevyengine.org/) + Solari (733 quadros, 800 amostras por
pixel + denoise OIDN), registrada no COLMAP com as poses conhecidas e treinada com o
[Brush](https://github.com/ArthurBrussee/brush) (30 mil passos, 2 milhões de splats, PSNR de 31 dB). Ela é exibida com
three.js + [Spark](https://sparkjs.dev/) a partir de um arquivo `.sog` de 28,5 MB.

## Controles

- **Desktop:** clique em *Entrar*. WASD ou setas para andar, Shift para correr, mouse para olhar e Esc para sair.
- **Celular:** arraste na metade esquerda da tela para andar e na metade direita para olhar.

## Rodar localmente

```sh
npm install
npm run dev     # http://localhost:5173
npm run build   # → dist/
```

## Limitações

- A iluminação está congelada no momento da captura.
- Vidros não aparecem: as janelas ficam como vãos abertos. Espelhos viram uma "sala virtual" atrás da parede.
- Ficam borradas as áreas pouco vistas na captura: muito perto das paredes, atrás de móveis e do lado de fora das janelas.
- A colisão é aproximada, feita por uma planta baixa em grade de 5 cm.
