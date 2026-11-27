"use strict";
// ============================================================================================
//  HUD — interface desenhada no canvas (espaço da tela, em px reais)
// ============================================================================================
let botoesBatalha = [];   // [{id, x, y, r}] calculados a cada quadro, usados pelo toque
let botaoCancelar = null;

function fonte(peso, tam) { return `${peso} ${tam}px system-ui, -apple-system, "Segoe UI", sans-serif`; }

function hud() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  // vinheta + flash vermelho ao levar dano
  const vin = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
  vin.addColorStop(0, "rgba(0,0,0,0)");
  vin.addColorStop(1, `rgba(${flashTela > 0 ? 130 : 0},0,0,${0.55 + flashTela * 0.45})`);
  ctx.fillStyle = vin; ctx.fillRect(0, 0, W, H);

  painelHeroi();
  if (modo === "batalha" && batalha) hudBatalha();
  else hudExploracao();

  ctx.font = fonte(600, 2 * U); ctx.fillStyle = "rgba(239,230,210,0.5)"; ctx.textAlign = "left"; ctx.textBaseline = "bottom";
  ctx.fillText("Arte: elie automata", 2.5 * U, H - 1.5 * U);

  if (batalha && batalha.desvanecer) { ctx.fillStyle = `rgba(0,0,0,${clamp(batalha.desvanecer, 0, 1)})`; ctx.fillRect(0, 0, W, H); }
}

function painelHeroi() {
  const emBatalha = modo === "batalha" && batalha;
  const vida = emBatalha ? batalha.heroi.vida : heroi.vida, vidaMax = emBatalha ? batalha.heroi.vidaMax : heroi.vidaMax;
  const mp = emBatalha ? batalha.heroi.mp : heroi.mp, mpMax = emBatalha ? batalha.heroi.mpMax : heroi.mpMax;
  const rs = 15 * U, rx = 2.5 * U, ry = 2.5 * U;
  ctx.save();
  ctx.fillStyle = "rgba(10,8,14,0.85)"; ctx.strokeStyle = "#b08a4a"; ctx.lineWidth = Math.max(2, 0.45 * U);
  ctx.beginPath(); ctx.roundRect(rx, ry, rs, rs, 1.5 * U); ctx.fill(); ctx.stroke();
  ctx.save(); ctx.beginPath(); ctx.roundRect(rx, ry, rs, rs, 1.5 * U); ctx.clip();
  const ret = vida / vidaMax < 0.35 ? IMG.retrato_ferido : IMG.retrato;
  ctx.drawImage(ret, rx - rs * 0.1, ry, rs * 1.2, rs * 1.2 * ret.height / ret.width);
  ctx.restore();
  // nível
  ctx.fillStyle = "#b08a4a"; ctx.beginPath(); ctx.arc(rx + rs, ry + rs, 3 * U, 0, Math.PI * 2); ctx.fill();
  ctx.font = fonte(800, 2.6 * U); ctx.fillStyle = "#1a1014"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(heroi.nivel, rx + rs, ry + rs + 0.1 * U);

  const bx = rx + rs + 2.5 * U, bw = Math.min(42 * U, W * 0.42), bh = 3 * U;
  ctx.textAlign = "left"; ctx.textBaseline = "top";
  ctx.font = fonte(700, 3 * U); ctx.fillStyle = "#efe6d2"; ctx.fillText(heroi.nome, bx, ry - 0.3 * U);
  const barra = (y, frac, c1, c2, txt) => {
    ctx.fillStyle = "#1a1014"; ctx.fillRect(bx, y, bw, bh);
    const g = ctx.createLinearGradient(bx, 0, bx + bw, 0); g.addColorStop(0, c1); g.addColorStop(1, c2);
    ctx.fillStyle = g; ctx.fillRect(bx, y, bw * clamp(frac, 0, 1), bh);
    ctx.strokeStyle = "#7a6036"; ctx.lineWidth = Math.max(1, 0.25 * U); ctx.strokeRect(bx, y, bw, bh);
    ctx.font = fonte(700, 2.2 * U); ctx.fillStyle = "#fff"; ctx.fillText(txt, bx + 1 * U, y + 0.35 * U);
  };
  barra(ry + 4.3 * U, vida / vidaMax, "#c2263a", "#ff6a5a", `${Math.ceil(vida)} / ${vidaMax}`);
  barra(ry + 8 * U, mp / mpMax, "#2353c2", "#5ab0ff", `Energia ${Math.floor(mp)} / ${mpMax}`);
  ctx.font = fonte(600, 2.1 * U); ctx.fillStyle = "#d9c9a0";
  ctx.fillText(`XP ${heroi.xp}/${heroi.xpProx}   ·   Ouro ${heroi.ouro}`, bx, ry + 11.8 * U);
  ctx.restore();
}

function hudExploracao() {
  // joystick
  for (const t of toques.values()) if (t.tipo === "joy") {
    const R = 12 * U, dx = t.x - t.x0, dy = t.y - t.y0, d = Math.hypot(dx, dy), k = d > R ? R / d : 1;
    ctx.fillStyle = "rgba(255,255,255,0.08)"; ctx.strokeStyle = "rgba(255,255,255,0.25)"; ctx.lineWidth = 0.5 * U;
    ctx.beginPath(); ctx.arc(t.x0, t.y0, R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.beginPath(); ctx.arc(t.x0 + dx * k, t.y0 + dy * k, 5 * U, 0, Math.PI * 2); ctx.fill();
  }
  if (tempo < 8) {
    ctx.save(); ctx.globalAlpha = clamp(8 - tempo, 0, 1);
    const dica = matchMedia("(pointer: coarse)").matches
      ? "Arraste na tela para andar · encoste num inimigo para batalhar"
      : "WASD/setas ou clique para andar · encoste num inimigo para batalhar";
    caixaTexto(dica, W / 2, H - 9 * U, 2.8 * U);
    ctx.restore();
  }
}

function caixaTexto(txt, x, y, tam, cor = "#efe6d2") {
  ctx.font = fonte(700, tam); ctx.textAlign = "center"; ctx.textBaseline = "middle";
  const w = ctx.measureText(txt).width;
  ctx.fillStyle = "rgba(10,8,14,0.75)";
  ctx.beginPath(); ctx.roundRect(x - w / 2 - 1.6 * U, y - tam * 0.85, w + 3.2 * U, tam * 1.7, 1 * U); ctx.fill();
  ctx.fillStyle = cor; ctx.fillText(txt, x, y);
}

function hudBatalha() {
  const b = batalha, paisagem = W > H;
  // ordem dos turnos
  const fila = (b.fila || []).filter((u) => !u.morto);
  if (fila.length && b.fase !== "fim") {
    const r = 3.6 * U, passo = r * 2.5, yy = paisagem ? 5 * U : 21 * U;
    const larg = (fila.length - 1) * passo, x0 = paisagem ? W / 2 - larg / 2 + 6 * U : W / 2 - larg / 2;
    ctx.font = fonte(700, 1.9 * U); ctx.textAlign = "center"; ctx.textBaseline = "bottom"; ctx.fillStyle = "#d9c9a0";
    ctx.fillText("Ordem", x0 - passo * 0.9, yy + 0.8 * U);
    fila.forEach((u, i) => {
      const x = x0 + i * passo, atual = u === b.atual;
      ctx.save();
      ctx.fillStyle = u.lado === "heroi" ? "rgba(30,40,70,0.9)" : "rgba(60,20,30,0.9)";
      ctx.strokeStyle = atual ? "#ffd76a" : "#6a5a3a"; ctx.lineWidth = atual ? 0.6 * U : 0.3 * U;
      ctx.beginPath(); ctx.arc(x, yy, atual ? r * 1.15 : r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, yy, r * 0.95, 0, Math.PI * 2); ctx.clip();
      const esc = (r * 2.6) / (u.tipo === "serafim" ? 190 : 170);
      ctx.translate(x, yy); ctx.scale(esc, esc);
      ctx.imageSmoothingEnabled = false;
      desenharSprite(u.spr, "idle", "south", 0, 0, u.tipo === "serafim" ? 120 : u.tipo === "organismo" ? 80 : 115, 1);
      ctx.restore();
    });
  }
  // mensagem
  if (b.mensagem && b.fase !== "fim" && !b.banner) caixaTexto(b.mensagem, W / 2, paisagem ? 12 * U : 29 * U, 2.8 * U, b.fase === "alvo" ? "#ffb0a0" : "#efe6d2");

  // barra de ações
  botoesBatalha = []; botaoCancelar = null;
  const minhaVez = b.fase === "escolher" || b.fase === "alvo";
  const n = ORDEM_ACOES.length, r = paisagem ? 6.2 * U : 7.6 * U, passo = r * 2.45;
  const x0 = paisagem ? W - (n - 1) * passo - r - 3 * U : W / 2 - (n - 1) * passo / 2, y = H - r - 6 * U;
  ORDEM_ACOES.forEach((id, i) => {
    const H_ = HABILIDADES[id], x = x0 + i * passo;
    const semMp = b.heroi.mp < H_.custo, ativo = minhaVez && !semMp, sel = b.acaoPendente === id;
    botoesBatalha.push({ id, x, y, r });
    ctx.save();
    ctx.globalAlpha = minhaVez ? 1 : 0.45;
    ctx.fillStyle = sel ? "rgba(90,60,20,0.95)" : "rgba(14,10,18,0.85)";
    ctx.strokeStyle = sel ? "#ffd76a" : ativo ? "#c9a15a" : "#4a3f30"; ctx.lineWidth = 0.55 * U;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.globalAlpha *= semMp ? 0.4 : 1;
    iconeAcao(id, x, y, r);
    ctx.globalAlpha = minhaVez ? 1 : 0.45;
    ctx.font = fonte(800, 2.2 * U); ctx.fillStyle = "#efe6d2"; ctx.textAlign = "center"; ctx.textBaseline = "top";
    ctx.fillText(H_.nome, x, y + r + 0.5 * U);
    if (H_.custo) { ctx.font = fonte(700, 1.8 * U); ctx.fillStyle = semMp ? "#ff7a6a" : "#7ab8ff"; ctx.fillText(`${H_.custo} EN`, x, y + r + 3 * U); }
    ctx.restore();
  });
  if (b.fase === "alvo") {
    const bx = paisagem ? x0 - passo : W / 2, by = paisagem ? y : y - r * 2.6;
    botaoCancelar = { x: bx, y: by, r: r * 0.75 };
    ctx.fillStyle = "rgba(60,20,20,0.9)"; ctx.strokeStyle = "#ff7a6a"; ctx.lineWidth = 0.45 * U;
    ctx.beginPath(); ctx.arc(bx, by, r * 0.75, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "#ffd0c8"; ctx.lineWidth = 0.7 * U; const k = r * 0.28;
    ctx.beginPath(); ctx.moveTo(bx - k, by - k); ctx.lineTo(bx + k, by + k); ctx.moveTo(bx + k, by - k); ctx.lineTo(bx - k, by + k); ctx.stroke();
  }

  // faixa central (início, vitória, derrota)
  if (b.banner) {
    const t = b.banner.t, a = clamp(t * 4, 0, 1), esc = 1 + Math.max(0, 0.25 - t) * 1.5;
    ctx.save(); ctx.globalAlpha = a;
    const fy = H * 0.42, fh = 16 * U;
    const g = ctx.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, "rgba(10,6,14,0)"); g.addColorStop(0.2, "rgba(10,6,14,0.85)"); g.addColorStop(0.8, "rgba(10,6,14,0.85)"); g.addColorStop(1, "rgba(10,6,14,0)");
    ctx.fillStyle = g; ctx.fillRect(0, fy - fh / 2, W, fh);
    ctx.translate(W / 2, fy - 1.5 * U); ctx.scale(esc, esc);
    ctx.font = fonte(900, 8 * U); ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.lineWidth = 1.2 * U; ctx.strokeStyle = "#140c18"; ctx.strokeText(b.banner.texto, 0, 0);
    ctx.fillStyle = b.banner.cor || "#efe6d2"; ctx.fillText(b.banner.texto, 0, 0);
    if (b.banner.sub) { ctx.font = fonte(700, 2.8 * U); ctx.fillStyle = "#efe6d2"; ctx.fillText(b.banner.sub, 0, 6 * U); }
    ctx.restore();
  }
}

function iconeAcao(id, x, y, r) {
  ctx.save(); ctx.translate(x, y);
  if (id === "golpe") {
    ctx.rotate(-Math.PI / 4); ctx.fillStyle = "#cfe8ff";
    ctx.beginPath(); ctx.moveTo(0, -r * 0.62); ctx.lineTo(r * 0.12, r * 0.15); ctx.lineTo(-r * 0.12, r * 0.15); ctx.fill();
    ctx.fillStyle = "#c9a15a"; ctx.fillRect(-r * 0.3, r * 0.15, r * 0.6, r * 0.1);
    ctx.fillStyle = "#5a3a22"; ctx.fillRect(-r * 0.07, r * 0.25, r * 0.14, r * 0.32);
  } else if (id === "kunai") {
    ctx.rotate(-Math.PI / 4); ctx.imageSmoothingEnabled = false;
    ctx.drawImage(IMG.kunai, -r * 0.8, -r * 0.34, r * 1.6, r * 0.67);
  } else if (id === "sol") {
    ctx.fillStyle = "#ffc64a";
    for (let k = 0; k < 8; k++) { ctx.rotate(Math.PI / 4); ctx.beginPath(); ctx.moveTo(0, -r * 0.7); ctx.lineTo(r * 0.12, -r * 0.3); ctx.lineTo(-r * 0.12, -r * 0.3); ctx.fill(); }
    ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2); ctx.fillStyle = "#fff4c8"; ctx.fill();
  } else if (id === "asas") {
    ctx.fillStyle = "#ffd76a";
    for (const s of [-1, 1]) {
      ctx.save(); ctx.scale(s, 1); ctx.beginPath(); ctx.moveTo(r * 0.08, r * 0.1);
      ctx.quadraticCurveTo(r * 0.7, -r * 0.7, r * 0.7, -r * 0.1); ctx.quadraticCurveTo(r * 0.5, r * 0.1, r * 0.08, r * 0.3); ctx.fill(); ctx.restore();
    }
    ctx.fillStyle = "#7dff8a"; ctx.fillRect(-r * 0.06, -r * 0.2, r * 0.12, r * 0.4); ctx.fillRect(-r * 0.2, -r * 0.06, r * 0.4, r * 0.12);
  } else if (id === "defender") {
    ctx.fillStyle = "#9fb8d8"; ctx.strokeStyle = "#3a4a66"; ctx.lineWidth = r * 0.08;
    ctx.beginPath(); ctx.moveTo(0, -r * 0.6); ctx.lineTo(r * 0.5, -r * 0.4); ctx.lineTo(r * 0.42, r * 0.2);
    ctx.quadraticCurveTo(r * 0.25, r * 0.5, 0, r * 0.65); ctx.quadraticCurveTo(-r * 0.25, r * 0.5, -r * 0.42, r * 0.2); ctx.lineTo(-r * 0.5, -r * 0.4); ctx.closePath();
    ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}
