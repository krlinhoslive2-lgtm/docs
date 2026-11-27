"use strict";
// ============================================================================================
//  PRINCIPAL — laço do jogo, câmera e entrada (toque, mouse e teclado)
// ============================================================================================
let modo = "exploracao";   // "exploracao" | "batalha"
const cam = { x: heroi.x, y: heroi.y - 60, z: 1 };
const entrada = { jx: 0, jy: 0, forca: 0, alvoClique: null };
const toques = new Map();  // pointerId -> {tipo, x0, y0, x, y}
const teclas = new Set();

function layout() {
  DPR = Math.min(window.devicePixelRatio || 1, 2.5);
  W = Math.round(tela.clientWidth * DPR); H = Math.round(tela.clientHeight * DPR);
  tela.width = W; tela.height = H;
  U = Math.min(W, H) / 100;
}
const telaParaMundo = (sx, sy) => ({ x: (sx - W / 2) / cam.z + cam.x, y: (sy - H / 2) / cam.z + cam.y });

// ------------------------------------------------------------------ toque / mouse
tela.addEventListener("pointerdown", (ev) => {
  const x = ev.clientX * DPR, y = ev.clientY * DPR;
  tela.setPointerCapture(ev.pointerId);
  if (modo === "batalha" && batalha) {
    if (botaoCancelar && Math.hypot(x - botaoCancelar.x, y - botaoCancelar.y) < botaoCancelar.r * 1.2) return cancelarAlvo();
    for (const b of botoesBatalha) if (Math.hypot(x - b.x, y - b.y) < b.r * 1.15) return escolherAcao(b.id);
    if (batalha.fase === "alvo") escolherAlvo(inimigoNoPonto(telaParaMundo(x, y)));
    return;
  }
  if (ev.pointerType === "mouse") { entrada.alvoClique = telaParaMundo(x, y); return; }
  toques.set(ev.pointerId, { tipo: "joy", x0: x, y0: y, x, y });
});
tela.addEventListener("pointermove", (ev) => {
  const t = toques.get(ev.pointerId); if (!t) return;
  t.x = ev.clientX * DPR; t.y = ev.clientY * DPR;
});
const soltar = (ev) => toques.delete(ev.pointerId);
tela.addEventListener("pointerup", soltar);
tela.addEventListener("pointercancel", soltar);

// ------------------------------------------------------------------ teclado
addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  teclas.add(k);
  if (modo === "batalha" && batalha) {
    const idx = "12345".indexOf(k);
    if (idx >= 0) escolherAcao(ORDEM_ACOES[idx]);
    if (k === "escape") cancelarAlvo();
    if (batalha.fase === "alvo" && (k === "tab" || k === "arrowright" || k === "arrowleft")) {
      e.preventDefault();
      const vivos = inimigosVivos();
      batalha.alvoTeclado = ((batalha.alvoTeclado || 0) + (k === "arrowleft" ? -1 : 1) + vivos.length) % vivos.length;
    }
    if (batalha.fase === "alvo" && k === "enter") escolherAlvo(inimigosVivos()[batalha.alvoTeclado || 0]);
  }
});
addEventListener("keyup", (e) => teclas.delete(e.key.toLowerCase()));

function lerEntrada() {
  let x = 0, y = 0, forca = 0;
  for (const t of toques.values()) if (t.tipo === "joy") {
    const dx = t.x - t.x0, dy = t.y - t.y0, d = Math.hypot(dx, dy);
    if (d > 1.5 * U) { x = dx / d; y = dy / d; forca = Math.min(1, d / (12 * U)); }
  }
  const k = (a, b) => (teclas.has(a) || teclas.has(b) ? 1 : 0);
  const kx = k("d", "arrowright") - k("a", "arrowleft"), ky = k("s", "arrowdown") - k("w", "arrowup");
  if (kx || ky) { const d = Math.hypot(kx, ky); x = kx / d; y = ky / d; forca = teclas.has("shift") ? 1 : 0.6; entrada.alvoClique = null; }
  if (!forca && entrada.alvoClique) {
    const dx = entrada.alvoClique.x - heroi.x, dy = entrada.alvoClique.y - heroi.y, d = Math.hypot(dx, dy);
    if (d < 12) entrada.alvoClique = null; else { x = dx / d; y = dy / d; forca = d > 260 ? 1 : 0.6; }
  }
  if (window.__entrada) ({ x, y, forca } = window.__entrada);  // usado pelos testes automáticos
  entrada.jx = x; entrada.jy = y; entrada.forca = forca;
}

// ------------------------------------------------------------------ laço
function atualizar(dt) {
  tempo += dt;
  lerEntrada();
  atualizarTarefas(dt);
  if (modo === "batalha" && batalha) atualizarBatalha(dt);
  else atualizarExploracao(dt);
  atualizarComuns(dt);
  // brasas no ar
  if (Math.random() < dt * 9) {
    const p = telaParaMundo(rnd(0, W), H + 10);
    particulas.push({ x: p.x, y: p.y, vx: rnd(-15, 15), vy: rnd(-90, -50), t: 0, vida: rnd(3, 6), cor: Math.random() < 0.5 ? "#c25bff" : "#ff8a3d", tam: 3, g: 0 });
  }
  // câmera
  const base = Math.max(1, Math.round(Math.min(W, H) / 560 * 4) / 4);
  let alvo = { x: heroi.x, y: heroi.y - 70 }, z = base;
  if (modo === "batalha" && batalha) {
    alvo = { x: batalha.centro.x + 45, y: batalha.centro.y - (W > H ? 55 : 40) };
    z = W > H ? base * 0.86 : base * 0.78;
  }
  cam.z += (z - cam.z) * Math.min(1, dt * 4);
  cam.x += (alvo.x - cam.x) * Math.min(1, dt * 5);
  cam.y += (alvo.y - cam.y) * Math.min(1, dt * 5);
}

function desenhar() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  const fundo = ctx.createRadialGradient(W / 2, H * 0.4, 0, W / 2, H * 0.4, Math.max(W, H) * 0.8);
  fundo.addColorStop(0, "#2a1d35"); fundo.addColorStop(1, "#08060c");
  ctx.fillStyle = fundo; ctx.fillRect(0, 0, W, H);

  const tx = tremor > 0 ? rnd(-1, 1) * tremor * 22 : 0, ty = tremor > 0 ? rnd(-1, 1) * tremor * 14 : 0;
  ctx.setTransform(cam.z, 0, 0, cam.z, W / 2 - cam.x * cam.z + tx, H / 2 - cam.y * cam.z + ty);
  ctx.imageSmoothingEnabled = false;

  ctx.drawImage(CHAO, -CHAO_OX, -CHAO_OY);
  desenharAltar();
  for (const f of efeitos) if (f.chao) desenharEfeito(f);
  if (modo === "batalha" && batalha) desenharBatalha();
  else desenharExploracao();
  for (const f of efeitos) if (!f.chao) desenharEfeito(f);
  desenharParticulas();
  desenharNumeros();
  hud();
}

let ultimo = 0, pausado = false;
function laco(agora) {
  const dt = Math.min(0.05, (agora - ultimo) / 1000 || 0); ultimo = agora;
  if (!pausado) atualizar(dt);
  desenhar();
  requestAnimationFrame(laco);
}

addEventListener("resize", layout);
carregarTudo().then(() => {
  document.getElementById("carregando").remove();
  layout(); gerarChao(); gerarAderecos(); iniciarExploracao();
  requestAnimationFrame(laco);
  // ganchos para testes automáticos
  window.jogo = { heroi, inimigosMapa, chefeMapa, cam, get batalha() { return batalha; }, escolherAcao, escolherAlvo, encontroChefe, pausar: (v) => (pausado = v) };
  window.pronto = true;
}).catch((e) => {
  document.getElementById("carregando").innerHTML =
    `<div style="max-width:560px;padding:20px;line-height:1.5">Não consegui carregar a arte do jogo.<br><small>${e.message}</small>` +
    `<br><br>Veja o README.md: coloque os packs da elie automata em <b>jogo/packs</b> e rode <code>python ferramentas/montar_atlas.py</code>.</div>`;
});
