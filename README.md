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

## Qualidade

Na tela de entrada (e de novo ao apertar Esc) dá para escolher:

- **Detalhe:** Alto (2 milhões de splats, 30 MB), Médio (1 milhão, 17 MB) ou Leve (500 mil, 10 MB).
- **Resolução:** 100%, 75% ou 50% da resolução da tela.

Em computadores mais simples, comece baixando a resolução; se ainda ficar lento, reduza o detalhe. A escolha fica
salva no navegador. Também dá para forçar pela URL: `?detalhe=leve&resolucao=0.5`.

Os níveis Médio e Leve vêm do mesmo treino, decimados com `npm run comprimir-leves`.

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
