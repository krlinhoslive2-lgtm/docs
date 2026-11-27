"use strict";
// ============================================================================================
//  MAPA — chão isométrico gerado por código, adereços (pilares/pedras) e altar do chefe
//  (o cenário é provisório: num jogo final, trocar por um pack de tiles isométricos)
// ============================================================================================
const tileParaMundo = (i, j) => ({ x: (i - j) * TILE_W / 2, y: (i + j) * TILE_H / 2 });
const mundoParaTile = (x, y) => ({ i: (x / (TILE_W / 2) + y / (TILE_H / 2)) / 2, j: (y / (TILE_H / 2) - x / (TILE_W / 2)) / 2 });

function dentroDoMapa(x, y, margem = 0.6) {
  const t = mundoParaTile(x, y);
  return t.i > -0.5 + margem && t.j > -0.5 + margem && t.i < N - 0.5 - margem && t.j < N - 0.5 - margem;
}
function prenderNoMapa(e, margem = 0.6) {
  const t = mundoParaTile(e.x, e.y);
  const p = tileParaMundo(clamp(t.i, -0.5 + margem, N - 0.5 - margem), clamp(t.j, -0.5 + margem, N - 0.5 - margem));
  e.x = p.x; e.y = p.y;
}
const CENTRO = tileParaMundo((N - 1) / 2, (N - 1) / 2);
const ALTAR = tileParaMundo(4, 4);  // área do chefe, ao norte

let CHAO = null, CHAO_OX = 0, CHAO_OY = 0;

function gerarChao() {
  const larg = N * TILE_W, alt = N * TILE_H + 120;
  CHAO = document.createElement("canvas");
  CHAO.width = larg; CHAO.height = alt;
  const g = CHAO.getContext("2d");
  CHAO_OX = larg / 2; CHAO_OY = TILE_H / 2;
  let semente = 7;
  const r = () => ((semente = (semente * 16807) % 2147483647) / 2147483647);
  const tipo = (i, j) => {
    const p = tileParaMundo(i, j);
    if (Math.hypot(p.x - ALTAR.x, (p.y - ALTAR.y) * 2) < 300) return "pedra";
    if (Math.abs((i - j) + Math.sin(i * 0.5) * 1.3) < 1.1 && i > 5) return "terra";
    return "musgo";
  };
  const CORES = {
    musgo: ["#28331f", "#2d3a22", "#323f25", "#263020"],
    terra: ["#3f3326", "#45382a", "#3a2f23"],
    pedra: ["#3b3843", "#423e4b", "#37343e"],
  };
  const DET = { musgo: ["#3f5030", "#1d2617", "#4a5c35"], terra: ["#55463a", "#2f261d"], pedra: ["#514c5c", "#2c2a32"] };
  const losango = (cx, cy, w, h) => {
    g.beginPath(); g.moveTo(cx, cy - h / 2); g.lineTo(cx + w / 2, cy); g.lineTo(cx, cy + h / 2); g.lineTo(cx - w / 2, cy); g.closePath();
  };
  // faces laterais (penhasco) nas bordas sul: dá volume de "ilha flutuante"
  for (let k = 0; k < N; k++) {
    for (const [i, j] of [[N - 1, k], [k, N - 1]]) {
      const p = tileParaMundo(i, j), cx = p.x + CHAO_OX, cy = p.y + CHAO_OY, dir = i === N - 1;
      g.fillStyle = dir ? "#1c1820" : "#25202b";
      g.beginPath();
      const s = dir ? 1 : -1;
      g.moveTo(cx, cy + TILE_H / 2); g.lineTo(cx + s * TILE_W / 2, cy); g.lineTo(cx + s * TILE_W / 2, cy + 90); g.lineTo(cx, cy + TILE_H / 2 + 90);
      g.fill();
      for (let n = 0; n < 18; n++) {
        g.fillStyle = r() < 0.5 ? "#141117" : "#2e2833";
        const t = r(), yy = r() * 80 + 8;
        g.fillRect(Math.round((cx + s * t * TILE_W / 2) / 2) * 2, Math.round((cy + TILE_H / 2 - t * TILE_H / 2 + yy) / 2) * 2, 6, 2);
      }
    }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const p = tileParaMundo(i, j), cx = p.x + CHAO_OX, cy = p.y + CHAO_OY, t = tipo(i, j);
    g.fillStyle = CORES[t][Math.floor(r() * CORES[t].length)];
    losango(cx, cy, TILE_W + 1, TILE_H + 1); g.fill();
    g.save(); losango(cx, cy, TILE_W, TILE_H); g.clip();
    for (let n = 0; n < 70; n++) {  // textura em "pixels" 2x2
      g.fillStyle = DET[t][Math.floor(r() * DET[t].length)];
      g.fillRect(Math.round((cx - TILE_W / 2 + r() * TILE_W) / 2) * 2, Math.round((cy - TILE_H / 2 + r() * TILE_H) / 2) * 2, 2, 2);
    }
    if (t === "pedra") { g.strokeStyle = "rgba(20,18,24,0.7)"; g.lineWidth = 2; losango(cx, cy, TILE_W - 6, TILE_H - 3); g.stroke(); }
    if (t === "musgo" && r() < 0.35) {
      for (let n = 0; n < 3; n++) {
        const x = Math.round((cx + (r() - 0.5) * 70) / 2) * 2, y = Math.round((cy + (r() - 0.5) * 30) / 2) * 2;
        g.fillStyle = "#506a38"; g.fillRect(x, y - 4, 2, 4); g.fillRect(x + 2, y - 6, 2, 6); g.fillRect(x + 4, y - 3, 2, 3);
        g.fillStyle = "#1a2214"; g.fillRect(x, y, 6, 2);
      }
    }
    g.restore();
    g.strokeStyle = "rgba(0,0,0,0.18)"; g.lineWidth = 1; losango(cx, cy, TILE_W, TILE_H); g.stroke();
  }
}

// Adereços ocupam uma casa inteira do grid: na batalha viram obstáculos
// (bloqueiam passagem e linha de visão).
const ADERECOS = [];
const TILES_BLOQUEADOS = new Set();
const chaveTile = (i, j) => i + "," + j;
function gerarAderecos() {
  const pos = [
    // altar do chefe
    [2, 6, "pilar"], [6, 2, "pilar"], [2, 2, "pilar"], [7, 6, "pilar_q"], [6, 7, "pedra_p"],
    // ruínas espalhadas (dão cobertura nas arenas)
    [13, 4, "pedra"], [4, 13, "pedra"], [15, 15, "pilar_q"], [10, 17, "pedra"], [17, 9, "pedra"], [12, 12, "pedra_p"],
    [16, 3, "pilar"], [3, 16, "pilar"], [9, 6, "pilar_q"], [6, 10, "pedra"], [11, 8, "pedra_p"], [8, 13, "pilar_q"],
    [14, 10, "pilar"], [13, 14, "pedra"], [17, 13, "pedra_p"], [10, 3, "pedra_p"], [3, 10, "pilar_q"], [15, 6, "pedra_p"],
  ];
  for (const [i, j, t] of pos) {
    const p = tileParaMundo(i, j);
    ADERECOS.push({ x: p.x, y: p.y, i, j, t, raio: t.startsWith("pilar") ? 30 : 22, fixo: true });
    TILES_BLOQUEADOS.add(chaveTile(i, j));
  }
}
function desenharAderecoSombra(a) {
  ctx.save(); ctx.globalAlpha = 0.45;
  const w = a.t.startsWith("pilar") ? 80 : 60;
  ctx.drawImage(IMG.sombra, a.x - w / 2, a.y - 12, w, 24);
  ctx.restore();
}
function desenharAdereco(a, opc = 1) {
  ctx.save(); ctx.globalAlpha = opc;
  const px = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(a.x + x), Math.round(a.y + y), w, h); };
  if (a.t.startsWith("pilar")) {
    const alt = a.t === "pilar" ? 170 : 90;
    px(-26, -alt, 26, alt, "#4d4857"); px(0, -alt, 26, alt, "#37333f");
    for (let k = 20; k < alt; k += 28) px(-26, -k, 52, 3, "#2a2730");
    px(-30, -alt - 10, 60, 12, "#5a5565"); px(-30, -alt + 2, 60, 3, "#2a2730");
    px(-22, -alt + 30, 4, 30, "#5e5869");
    if (a.t === "pilar_q") { px(-30, -alt - 10, 22, 8, "#0d0b12"); px(10, -alt - 4, 14, 6, "#0d0b12"); }
    const pulso = 0.5 + 0.5 * Math.sin(tempo * 1.7 + a.x);
    ctx.fillStyle = `rgba(190,70,255,${0.35 + 0.5 * pulso})`;
    ctx.fillRect(Math.round(a.x - 14), Math.round(a.y - alt * 0.55), 4, 10);
    ctx.fillRect(Math.round(a.x - 8), Math.round(a.y - alt * 0.55 + 4), 4, 4);
  } else {
    const s = a.t === "pedra_p" ? 0.6 : 1;
    px(-30 * s, -26 * s, 60 * s, 26 * s, "#4a4552"); px(-22 * s, -38 * s, 40 * s, 14 * s, "#5a5565");
    px(4 * s, -26 * s, 26 * s, 26 * s, "#36323d"); px(-30 * s, -4 * s, 60 * s, 4 * s, "#27242c");
    px(-14 * s, -36 * s, 10 * s, 4 * s, "#6c6678");
  }
  ctx.restore();
}
function desenharAltar() {
  const pulso = 0.5 + 0.5 * Math.sin(tempo * 2.2);
  ctx.save();
  ctx.strokeStyle = `rgba(255,60,40,${0.25 + 0.35 * pulso})`; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(ALTAR.x, ALTAR.y, 200, 100, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(ALTAR.x, ALTAR.y, 160, 80, 0, 0, Math.PI * 2); ctx.stroke();
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4 + tempo * 0.3;
    ctx.fillStyle = `rgba(255,90,50,${0.4 + 0.4 * pulso})`;
    ctx.fillRect(Math.round(ALTAR.x + Math.cos(a) * 180) - 4, Math.round(ALTAR.y + Math.sin(a) * 90) - 4, 8, 8);
  }
  ctx.restore();
}
