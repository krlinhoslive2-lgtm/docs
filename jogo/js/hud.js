"use strict";
// ============================================================================================
//  HUD — interface desenhada no canvas (espaço da tela, em px reais)
// ============================================================================================
let botoesBatalha = [];   // [{id, x, y, r}] recalculados a cada quadro, usados pelo toque

function fonte(peso, tam) { return `${peso} ${tam}px system-ui, -apple-system, "Segoe UI", sans-serif`; }

function hud() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  const vin = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
  vin.addColorStop(0, "rgba(0,0,0,0)");
  vin.addColorStop(1, `rgba(${flashTela > 0 ? 130 : 0},0,0,${0.5 + flashTela * 0.45})`);
  ctx.fillStyle = vin; ctx.fillRect(0, 0, W, H);

  painelHeroi();
  if (modo === "batalha" && batalha) hudBatalha();
  else hudExploracao();

  ctx.font = fonte(600, 2 * U); ctx.fillStyle = "rgba(239,230,210,0.5)";
  if (modo === "batalha") { ctx.textAlign = "right"; ctx.textBaseline = "top"; ctx.fillText(`${NOME_JOGO} · Arte: elie automata`, W - 2 * U, 1.5 * U); }
  else { ctx.textAlign = "left"; ctx.textBaseline = "bottom"; ctx.fillText(`${NOME_JOGO} · Arte: elie automata`, 2.5 * U, H - 1.5 * U); }

  if (batalha && batalha.desvanecer) { ctx.fillStyle = `rgba(0,0,0,${clamp(batalha.desvanecer, 0, 1)})`; ctx.fillRect(0, 0, W, H); }
}

function painelHeroi() {
  const emBatalha = modo === "batalha" && batalha;
  const fonteDados = emBatalha ? batalha.heroi : heroi;
  const { vida, vidaMax, mp, mpMax } = fonteDados;
  const rs = 15 * U, rx = 2.5 * U, ry = 2.5 * U;
  ctx.save();
  ctx.fillStyle = "rgba(10,8,14,0.85)"; ctx.strokeStyle = "#b08a4a"; ctx.lineWidth = Math.max(2, 0.45 * U);
  ctx.beginPath(); ctx.roundRect(rx, ry, rs, rs, 1.5 * U); ctx.fill(); ctx.stroke();
  ctx.save(); ctx.beginPath(); ctx.roundRect(rx, ry, rs, rs, 1.5 * U); ctx.clip();
  const ret = vida / vidaMax < 0.35 ? IMG.retrato_ferido : IMG.retrato;
  ctx.drawImage(ret, rx - rs * 0.1, ry, rs * 1.2, rs * 1.2 * ret.height / ret.width);
  ctx.restore();
  ctx.fillStyle = "#b08a4a"; ctx.beginPath(); ctx.arc(rx + rs, ry + rs, 3 * U, 0, Math.PI * 2); ctx.fill();
  ctx.font = fonte(800, 2.6 * U); ctx.fillStyle = "#1a1014"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(heroi.nivel, rx + rs, ry + rs + 0.1 * U);

  const bx = rx + rs + 2.5 * U, bw = Math.min(42 * U, W * 0.4), bh = 3 * U;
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
  ctx.fillText(`Vel ${heroi.vel}  ·  XP ${heroi.xp}/${heroi.xpProx}  ·  Ouro ${heroi.ouro}`, bx, ry + 11.8 * U);
  ctx.restore();
}

function hudExploracao() {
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
  ctx.fillStyle = "rgba(10,8,14,0.78)";
  ctx.beginPath(); ctx.roundRect(x - w / 2 - 1.6 * U, y - tam * 0.85, w + 3.2 * U, tam * 1.7, 1 * U); ctx.fill();
  ctx.fillStyle = cor; ctx.fillText(txt, x, y);
}

// miniatura (rosto) de uma unidade dentro de um círculo
function miniatura(u, x, y, r) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r * 0.93, 0, Math.PI * 2); ctx.clip();
  const esc = (r * 2.6) / (u.tipo === "serafim" ? 190 : 170);
  ctx.translate(x, y); ctx.scale(esc, esc); ctx.imageSmoothingEnabled = false;
  desenharSprite(u.spr, "idle", "south", 0, 0, u.tipo === "serafim" ? 120 : u.tipo === "organismo" ? 80 : 115, 1);
  ctx.restore();
}

function hudBatalha() {
  const b = batalha, paisagem = W > H;

  // ---- linha do tempo: próximos 8 turnos (quem tem mais velocidade aparece mais vezes)
  if (b.fase !== "fim" && b.fase !== "intro") {
    const fila = previsaoTurnos(8);
    const r = 3.3 * U, passo = r * 2.35;
    const larg = (fila.length - 1) * passo;
    const x0 = paisagem ? Math.max(W / 2 - larg / 2, 64 * U) : W / 2 - larg / 2, y0 = paisagem ? 5 * U : 24 * U;
    ctx.save();
    ctx.fillStyle = "rgba(10,8,14,0.7)";
    ctx.beginPath(); ctx.roundRect(x0 - r * 1.6, y0 - r * 1.5, larg + r * 3.2, r * 3.6, r); ctx.fill();
    ctx.font = fonte(700, 1.7 * U); ctx.fillStyle = "#d9c9a0"; ctx.textAlign = "left"; ctx.textBaseline = "top";
    ctx.fillText("PRÓXIMOS TURNOS →", x0 - r * 1.2, y0 + r * 1.25);
    fila.forEach((u, n) => {
      const x = x0 + n * passo, atual = n === 0, rr = atual ? r * 1.18 : r * 0.92;
      ctx.fillStyle = u.lado === "heroi" ? "rgba(30,45,80,0.95)" : "rgba(70,20,30,0.95)";
      ctx.strokeStyle = atual ? "#ffd76a" : u.lado === "heroi" ? "#5a8ad0" : "#a04a4a"; ctx.lineWidth = atual ? 0.6 * U : 0.3 * U;
      ctx.beginPath(); ctx.arc(x, y0, rr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      miniatura(u, x, y0, rr);
      if (n > 0 && fila[n - 1] === u) {  // turno seguido da mesma unidade
        ctx.font = fonte(900, 1.8 * U); ctx.fillStyle = "#ffd76a"; ctx.textAlign = "center"; ctx.textBaseline = "bottom";
        ctx.fillText("+1", x, y0 - rr - 0.2 * U);
      }
    });
    ctx.restore();
  }

  // ---- mensagem e aviso
  if (b.mensagem && b.fase !== "fim" && !b.banner) caixaTexto(b.mensagem, W / 2, paisagem ? 12.5 * U : 32 * U, 2.6 * U, b.fase === "alvo" ? "#ffb0a0" : "#efe6d2");
  if (b.aviso) {
    ctx.save(); ctx.globalAlpha = clamp(1.6 - b.aviso.t, 0, 1);
    caixaTexto(b.aviso.texto, W / 2, paisagem ? 18 * U : 38 * U, 3.4 * U, "#ffd76a");
    ctx.restore();
  }

  // ---- informações da unidade sob o mouse/toque
  if (b.hover && naArena(b.hover.i, b.hover.j)) {
    const u = unidadeEm(b.hover.i, b.hover.j);
    if (u) {
      const txt = `${u.nome} · Vida ${Math.ceil(u.vida)}/${u.vidaMax} · Vel ${u.vel} · Mov ${u.mov}`;
      ctx.save(); caixaTexto(txt, W / 2, paisagem ? H - 20 * U : H - 27 * U, 2.3 * U, u.lado === "heroi" ? "#a8cfff" : "#ffb8a8"); ctx.restore();
    }
  }

  // ---- menu de ações
  botoesBatalha = [];
  const vez = b.atual === b.heroi && (b.fase === "menu" || b.fase === "alvo");
  const n = MENU.length, r = paisagem ? 5.6 * U : 5.8 * U, passo = r * 2.38;
  const x0 = paisagem ? W - (n - 1) * passo - r - 3 * U : W / 2 - (n - 1) * passo / 2, y = H - r - 6.5 * U;
  MENU.forEach((id, k) => {
    const H_ = HABILIDADES[id], x = x0 + k * passo;
    let ativo = vez;
    if (id === "mover") ativo = vez && !b.turno.moveu;
    else if (id !== "esperar") ativo = vez && !b.turno.agiu && b.heroi.mp >= (H_.custo || 0);
    const sel = (id === "mover" && b.fase === "menu" && vez && !b.turno.moveu) || b.acaoSel === id;
    botoesBatalha.push({ id, x, y, r });
    ctx.save();
    ctx.globalAlpha = ativo ? 1 : 0.38;
    ctx.fillStyle = sel ? "rgba(90,60,20,0.95)" : "rgba(14,10,18,0.88)";
    ctx.strokeStyle = sel ? "#ffd76a" : ativo ? "#c9a15a" : "#4a3f30"; ctx.lineWidth = 0.5 * U;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    iconeAcao(id, x, y, r);
    ctx.font = fonte(800, 2 * U); ctx.fillStyle = "#efe6d2"; ctx.textAlign = "center"; ctx.textBaseline = "top";
    ctx.fillText(H_.nome, x, y + r + 0.5 * U);
    if (H_.custo) { ctx.font = fonte(700, 1.7 * U); ctx.fillStyle = b.heroi.mp < H_.custo ? "#ff7a6a" : "#7ab8ff"; ctx.fillText(`${H_.custo} EN`, x, y + r + 2.8 * U); }
    ctx.restore();
  });
  // descrição da ação selecionada
  if (b.fase === "alvo" && b.acaoSel) caixaTexto(HABILIDADES[b.acaoSel].desc, paisagem ? x0 + (n - 1) * passo / 2 : W / 2, y - r - 3.5 * U, 2.1 * U, "#d9c9a0");

  // ---- faixa central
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
  if (id === "mover") {  // pegadas
    ctx.fillStyle = "#9fc8ff";
    for (const [px, py, s] of [[-0.22, 0.2, 1], [0.18, -0.2, 1]]) {
      ctx.beginPath(); ctx.ellipse(px * r, py * r, r * 0.13, r * 0.22, -0.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(px * r + r * 0.02, py * r - r * 0.32, r * 0.08 * s, 0, Math.PI * 2); ctx.fill();
    }
  } else if (id === "golpe") {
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
  } else if (id === "esperar") {  // ampulheta
    ctx.fillStyle = "#e8d6a8";
    ctx.beginPath(); ctx.moveTo(-r * 0.35, -r * 0.5); ctx.lineTo(r * 0.35, -r * 0.5); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-r * 0.35, r * 0.5); ctx.lineTo(r * 0.35, r * 0.5); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#8a6a3a"; ctx.fillRect(-r * 0.42, -r * 0.6, r * 0.84, r * 0.1); ctx.fillRect(-r * 0.42, r * 0.5, r * 0.84, r * 0.1);
  }
  ctx.restore();
}
