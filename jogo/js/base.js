"use strict";
// ============================================================================================
//  BRASÕES DA ARENA
//  BASE — constantes, carregamento do atlas, utilidades e desenho de sprites
//  Arte: elie automata (crédito obrigatório pela licença dos packs)
// ============================================================================================
const NOME_JOGO = "Brasões da Arena";
const DIRS = ["east", "south-east", "south", "south-west", "west", "north-west", "north", "north-east"];
const TILE_W = 128, TILE_H = 64, N = 20;   // mapa isométrico N x N
const tela = document.getElementById("tela");
const ctx = tela.getContext("2d");
let W = 0, H = 0, DPR = 1, U = 1;           // U = 1% do menor lado da tela (px)
let tempo = 0;

// ------------------------------------------------------------------ carregamento
// Versão normal: lê atlas/*.js (metadados) e atlas/*.webp.
// Versão em arquivo único: window.ATLAS_EMBUTIDO traz tudo em base64.
const SPR = {};
const IMG = {};
const PERSONAGENS_ATLAS = ["assassino", "organismo", "serafim", "vfx"];

function carregarImg(nome) {
  return new Promise((ok, erro) => {
    const im = new Image();
    im.onload = () => ok(im);
    im.onerror = () => erro(new Error("não achei atlas/" + nome));
    const emb = window.ATLAS_EMBUTIDO;
    im.src = emb ? emb.arquivos[nome] : "atlas/" + nome;
  });
}
async function carregarTudo() {
  const metas = window.ATLAS_EMBUTIDO ? window.ATLAS_EMBUTIDO.meta : window.ATLAS_META;
  if (!metas) throw new Error("atlas não encontrado. Rode: python ferramentas/montar_atlas.py");
  for (const nome of PERSONAGENS_ATLAS) {
    const meta = metas[nome];
    if (!meta) throw new Error("falta o atlas de " + nome + ". Rode: python ferramentas/montar_atlas.py");
    SPR[nome] = { meta, paginas: await Promise.all(meta.paginas.map(carregarImg)) };
  }
  for (const n of ["sombra", "kunai"]) IMG[n] = await carregarImg(n + ".png");
  for (const n of ["retrato", "retrato_ferido"]) IMG[n] = await carregarImg(n + ".webp");
}

// ------------------------------------------------------------------ utilidades
const rnd = (a, b) => a + Math.random() * (b - a);
const rndInt = (a, b) => Math.floor(rnd(a, b + 1));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const lerp = (a, b, u) => a + (b - a) * u;

function dirDeVetor(dx, dy) {
  const a = Math.atan2(dy, dx);
  return DIRS[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8];
}
function vetorDeDir(d) {
  const a = DIRS.indexOf(d) * Math.PI / 4;
  return { x: Math.cos(a), y: Math.sin(a) };
}
function listaQuadros(spr, anim, dir) {
  const A = SPR[spr].meta.anims[anim];
  return A[dir] || A.south || Object.values(A)[0];
}
const nQuadros = (spr, anim, dir) => listaQuadros(spr, anim, dir).length;

// Desenha um quadro com a âncora (os pés) em (x, y) do mundo.
function desenharSprite(spr, anim, dir, i, x, y, esc = 1, opc = 1, brilho = 0) {
  const S = SPR[spr], lista = listaQuadros(spr, anim, dir);
  const f = lista[clamp(i, 0, lista.length - 1)];
  if (!f || !f[3]) return;
  const [p, sx, sy, w, h, ox, oy] = f, [ax, ay] = S.meta.ancora;
  const dx = x + (ox - ax) * esc, dy = y + (oy - ay) * esc;
  ctx.save();
  ctx.globalAlpha = opc;
  ctx.drawImage(S.paginas[p], sx, sy, w, h, dx, dy, w * esc, h * esc);
  if (brilho > 0) {  // flash de dano: soma a própria cor por cima
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = brilho;
    ctx.drawImage(S.paginas[p], sx, sy, w, h, dx, dy, w * esc, h * esc);
    ctx.drawImage(S.paginas[p], sx, sy, w, h, dx, dy, w * esc, h * esc);
  }
  ctx.restore();
}

// ------------------------------------------------------------------ animação de entidades
// Toda entidade com sprite tem: spr, anim, dir, t (s), q (quadro), fimAnim (bool)
const FPS = {
  assassino: { idle: 8, andar: 10, correr: 14, golpe: 16, arremesso: 15 },
  organismo: { idle: 10, andar: 12, raio: 13, morte: 10 },
  serafim: { idle: 10, empalar: 12, consagracao: 11 },
};
const LOOP = new Set(["idle", "andar", "correr"]);

function tocar(e, anim, forcar = false) {
  if (e.anim !== anim || forcar) { e.anim = anim; e.t = 0; e.q = 0; e.fimAnim = false; }
}
function avancarAnim(e, dt) {
  e.t += dt;
  const n = nQuadros(e.spr, e.anim, e.dir);
  const q = Math.floor(e.t * FPS[e.spr][e.anim]);
  if (LOOP.has(e.anim)) e.q = q % n;
  else { e.q = Math.min(q, n - 1); e.fimAnim = q >= n; }
}

// ------------------------------------------------------------------ partículas, números, efeitos
const particulas = [], numeros = [], efeitos = [];
let tremor = 0, flashTela = 0;

function remover(lista) { for (let i = lista.length - 1; i >= 0; i--) if (lista[i].fim) lista.splice(i, 1); }

function faiscas(x, y, cor, n = 8, forca = 1) {
  for (let k = 0; k < n; k++) particulas.push({ x, y, vx: rnd(-160, 160) * forca, vy: rnd(-240, -40) * forca, t: 0, vida: 0.5, cor, tam: 4, g: 520 });
}
function numero(x, y, v, cor = "#fff", critico = false) {
  numeros.push({ x: x + rnd(-10, 10), y, v, t: 0, cor, critico });
}
// efeito do pack VFX (south). chao: achatado no plano do chão. segue: acompanha uma entidade
function efeito(spr, x, y, opcoes = {}) {
  const f = Object.assign({ spr, x, y, t: 0, fps: 16, esc: 1, opc: 1 }, opcoes);
  efeitos.push(f);
  return f;
}
function atualizarComuns(dt) {
  for (const f of efeitos) {
    f.t += dt;
    if (f.segue) { f.x = f.segue.x + (f.dx || 0); f.y = f.segue.y + (f.dy || 0); }
    if (Math.floor(f.t * f.fps) >= nQuadros("vfx", f.spr, "south")) f.fim = true;
  }
  remover(efeitos);
  for (const n of numeros) { n.t += dt; n.y -= dt * 70; if (n.t > 1) n.fim = true; }
  remover(numeros);
  for (const p of particulas) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g || 0) * dt; if (p.t > p.vida) p.fim = true; }
  remover(particulas);
  tremor = Math.max(0, tremor - dt);
  flashTela = Math.max(0, flashTela - dt * 2);
}
function desenharEfeito(f) {
  const q = Math.min(Math.floor(f.t * f.fps), nQuadros("vfx", f.spr, "south") - 1);
  ctx.save();
  if (f.chao) { ctx.translate(f.x, f.y); ctx.scale(1, 0.6); ctx.translate(-f.x, -f.y); }
  if (f.matiz) ctx.filter = `hue-rotate(${f.matiz}deg)`;
  desenharSprite("vfx", f.spr, "south", q, f.x, f.y, f.esc, f.opc);
  ctx.restore();
}
function desenharParticulas() {
  for (const p of particulas) {
    ctx.globalAlpha = clamp(1 - p.t / p.vida, 0, 1);
    ctx.fillStyle = p.cor;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), p.tam, p.tam);
  }
  ctx.globalAlpha = 1;
}
function desenharNumeros() {
  for (const n of numeros) {
    const s = n.critico ? 36 : 26, a = clamp(1.8 - n.t * 1.8, 0, 1), pop = n.t < 0.1 ? 1 + (0.1 - n.t) * 5 : 1;
    ctx.save(); ctx.globalAlpha = a; ctx.translate(n.x, n.y); ctx.scale(pop, pop);
    ctx.font = `900 ${s}px system-ui, sans-serif`; ctx.textAlign = "center";
    ctx.lineWidth = 6; ctx.strokeStyle = "#140c18";
    const txt = String(n.v) + (n.critico ? "!" : "");
    ctx.strokeText(txt, 0, 0);
    ctx.fillStyle = n.critico ? "#ffd23a" : n.cor;
    ctx.fillText(txt, 0, 0);
    ctx.restore();
  }
}
function sombra(x, y, w) {
  ctx.save(); ctx.globalAlpha = 0.55;
  ctx.drawImage(IMG.sombra, Math.round(x - w / 2), Math.round(y - w * 0.19), w, w * 0.375);
  ctx.restore();
}
function barraVida(x, y, w, frac, cor) {
  ctx.fillStyle = "#120c16"; ctx.fillRect(Math.round(x - w / 2 - 2), Math.round(y - 2), w + 4, 10);
  ctx.fillStyle = "#3a2430"; ctx.fillRect(Math.round(x - w / 2), Math.round(y), w, 6);
  ctx.fillStyle = cor; ctx.fillRect(Math.round(x - w / 2), Math.round(y), Math.round(w * clamp(frac, 0, 1)), 6);
}

// ------------------------------------------------------------------ tarefas assíncronas
// Permite escrever sequências (corre até o alvo, ataca, volta) com async/await,
// avançando junto com o laço do jogo.
const tarefas = [];
function tarefa(passo) { return new Promise((ok) => tarefas.push({ passo, ok })); }
function atualizarTarefas(dt) {
  for (let i = tarefas.length - 1; i >= 0; i--) if (tarefas[i].passo(dt)) { const t = tarefas.splice(i, 1)[0]; t.ok(); }
}
const esperar = (seg) => tarefa((dt) => (seg -= dt) <= 0);
const esperarQuadro = (e, q) => tarefa(() => e.q >= q || e.fimAnim);
const esperarFimAnim = (e) => tarefa(() => e.fimAnim);
function moverAte(e, x, y, vel, anim = "correr") {
  tocar(e, anim);
  return tarefa((dt) => {
    const dx = x - e.x, dy = y - e.y, d = Math.hypot(dx, dy);
    if (d < vel * dt || d < 2) { e.x = x; e.y = y; return true; }
    e.dir = dirDeVetor(dx, dy * 1.4);
    e.x += dx / d * vel * dt; e.y += dy / d * vel * dt;
    return false;
  });
}
