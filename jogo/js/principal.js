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
    for (const b of botoesBatalha) if (Math.hypot(x - b.x, y - b.y) < b.r * 1.15) return selecionarAcao(b.id);
    const casa = casaNoPonto(telaParaMundo(x, y));
    if (casa) { batalha.hover = casa; tocarCasa(casa.i, casa.j); }
    return;
  }
  if (ev.pointerType === "mouse") { entrada.alvoClique = telaParaMundo(x, y); return; }
  toques.set(ev.pointerId, { tipo: "joy", x0: x, y0: y, x, y });
});
tela.addEventListener("pointermove", (ev) => {
  if (ev.pointerType === "mouse" && modo === "batalha" && batalha) batalha.hover = casaNoPonto(telaParaMundo(ev.clientX * DPR, ev.clientY * DPR));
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
    const idx = "1234567".indexOf(k);
    if (idx >= 0) selecionarAcao(MENU[idx]);
    if (k === "escape") cancelar();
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
    const A = batalha.arena, c = tileParaMundo((A.i0 + A.i1) / 2, (A.j0 + A.j1) / 2);
    const largArena = (A.i1 - A.i0 + 1) * TILE_W, altArena = (A.j1 - A.j0 + 1) * TILE_H + 170;
    // a arena inteira cabe entre o HUD de cima e os botões de baixo
    z = Math.min(W * 0.98 / largArena, H * (W > H ? 0.82 : 0.5) / altArena);
    alvo = { x: c.x + (W > H ? 40 / z : 0), y: c.y - 45 - (W > H ? 0 : H * 0.07 / z) };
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
  window.jogo = { heroi, inimigosMapa, chefeMapa, cam, get batalha() { return batalha; }, selecionarAcao, tocarCasa, encontroChefe, pausar: (v) => (pausado = v) };
  window.pronto = true;
}).catch((e) => {
  document.getElementById("carregando").innerHTML =
    `<div style="max-width:560px;padding:20px;line-height:1.5">Não consegui carregar a arte do jogo.<br><small>${e.message}</small>` +
    `<br><br>Veja o README.md: coloque os packs da elie automata em <b>jogo/packs</b> e rode <code>python ferramentas/montar_atlas.py</code>.</div>`;
});
