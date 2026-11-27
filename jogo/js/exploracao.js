"use strict";
// ============================================================================================
//  EXPLORAÇÃO — o herói anda livremente; encostar num inimigo inicia a batalha por turnos
// ============================================================================================
const heroi = {
  spr: "assassino", nome: "Assassino Sombrio", x: CENTRO.x, y: CENTRO.y + 120, dir: "south",
  anim: "idle", t: 0, q: 0, fimAnim: false, flash: 0,
  vida: 220, vidaMax: 220, mp: 100, mpMax: 100, vel: 13, nivel: 1, xp: 0, xpProx: 100, ouro: 0,
  imune: 1.5,  // segundos sem encontros (logo após uma batalha)
};
const inimigosMapa = [];
const chefeMapa = { spr: "serafim", x: ALTAR.x, y: ALTAR.y, dir: "south", anim: "idle", t: 0, q: 0, vivo: true, renasce: 0, esc: 1.35 };

function posicaoLivre() {
  let p;
  do { p = tileParaMundo(rnd(3, N - 3), rnd(3, N - 3)); } while (dist(p, heroi) < 420 || dist(p, ALTAR) < 320);
  return p;
}
function novoOrganismoMapa() {
  const p = posicaoLivre();
  return { spr: "organismo", x: p.x, y: p.y, dir: "south", anim: "idle", t: 0, q: 0, fimAnim: false,
           vivo: true, renasce: 0, alvo: null, espera: rnd(0, 2), raio: 34 };
}
function iniciarExploracao() {
  for (let k = 0; k < 5; k++) inimigosMapa.push(novoOrganismoMapa());
  Object.assign(inimigosMapa[0], { x: heroi.x + 330, y: heroi.y - 60 });  // um por perto, para testar logo
}

function atualizarExploracao(dt) {
  const h = heroi;
  h.imune = Math.max(0, h.imune - dt);
  h.flash = Math.max(0, h.flash - dt * 6);
  // fora de batalha: regenera devagar
  h.vida = Math.min(h.vidaMax, h.vida + dt * 4);
  h.mp = Math.min(h.mpMax, h.mp + dt * 3);

  if (entrada.forca > 0.05) {
    const correndo = entrada.forca > 0.8, vel = correndo ? 300 : 165;
    h.dir = dirDeVetor(entrada.jx, entrada.jy);
    h.x += entrada.jx * vel * dt; h.y += entrada.jy * vel * 0.72 * dt;
    tocar(h, correndo ? "correr" : "andar");
    if (correndo && Math.random() < dt * 14) particulas.push({ x: h.x + rnd(-10, 10), y: h.y, vx: rnd(-30, 30), vy: rnd(-40, -10), t: 0, vida: 0.4, cor: "rgba(120,110,100,0.6)", tam: 4 });
  } else tocar(h, "idle");
  avancarAnim(h, dt);

  for (const e of inimigosMapa) {
    if (!e.vivo) {
      e.renasce -= dt;
      if (e.renasce <= 0) { Object.assign(e, novoOrganismoMapa()); efeito("halo", e.x, e.y - 40, { fps: 14, matiz: 220 }); }
      continue;
    }
    const d = dist(e, h);
    let mx = 0, my = 0;
    if (d < 380 && h.imune <= 0) { mx = (h.x - e.x) / d * 0.9; my = (h.y - e.y) / d * 0.9; }   // persegue
    else {
      e.espera -= dt;
      if (!e.alvo || e.espera <= 0) { e.alvo = tileParaMundo(rnd(2, N - 3), rnd(2, N - 3)); e.espera = rnd(2, 5); }
      const da = dist(e, e.alvo);
      if (da > 20) { mx = (e.alvo.x - e.x) / da * 0.5; my = (e.alvo.y - e.y) / da * 0.5; }
    }
    if (mx || my) { e.dir = dirDeVetor(mx, my); e.x += mx * 120 * dt; e.y += my * 120 * 0.72 * dt; tocar(e, "andar"); }
    else tocar(e, "idle");
    avancarAnim(e, dt);
    if (d < 85 && h.imune <= 0) { encontro(e); return; }
  }

  const c = chefeMapa;
  if (!c.vivo) { c.renasce -= dt; if (c.renasce <= 0) { c.vivo = true; efeito("sigilo", c.x, c.y + 10, { fps: 14, esc: 1.6, chao: true }); } }
  else {
    avancarAnim(c, dt);
    if (dist(c, h) < 230 && h.imune <= 0) { encontroChefe(); return; }
  }

  // colisão com adereços e entre inimigos
  const solidos = [h, ...inimigosMapa.filter((e) => e.vivo), ...ADERECOS];
  h.raio = 26;
  for (let a = 0; a < solidos.length; a++) for (let b = a + 1; b < solidos.length; b++) {
    const A = solidos[a], B = solidos[b];
    const dx = B.x - A.x, dy = (B.y - A.y) * 1.6, d = Math.hypot(dx, dy), min = A.raio + B.raio;
    if (d > 0 && d < min) {
      const p = (min - d) / d, wa = A.fixo ? 0 : B.fixo ? 1 : 0.5, wb = B.fixo ? 0 : A.fixo ? 1 : 0.5;
      A.x -= dx * p * wa; A.y -= dy / 1.6 * p * wa; B.x += dx * p * wb; B.y += dy / 1.6 * p * wb;
    }
  }
  prenderNoMapa(h);
  for (const e of inimigosMapa) prenderNoMapa(e);
}

// Junta o inimigo tocado com os vizinhos próximos (até 3) e começa a batalha
function encontro(e) {
  const grupo = inimigosMapa.filter((o) => o.vivo && dist(o, e) < 380).sort((a, b) => dist(a, e) - dist(b, e)).slice(0, 3);
  const t = mundoParaTile((heroi.x + e.x) / 2, (heroi.y + e.y) / 2);
  iniciarBatalha(grupo.map((o) => ({ tipo: "organismo", ref: o })), t);
}
function encontroChefe() {
  const t = mundoParaTile(ALTAR.x, ALTAR.y);
  iniciarBatalha([{ tipo: "serafim", ref: chefeMapa }, { tipo: "organismo", ref: null }, { tipo: "organismo", ref: null }], { i: t.i + 2, j: t.j + 2 });
}
// chamado pela batalha ao terminar
function fimDeBatalha(vitoria, participantes) {
  if (vitoria) {
    for (const p of participantes) if (p.ref) { p.ref.vivo = false; p.ref.renasce = p.tipo === "serafim" ? 30 : 15; }
    heroi.imune = 2;
  } else {
    heroi.x = CENTRO.x; heroi.y = CENTRO.y + 120;
    heroi.vida = heroi.vidaMax; heroi.mp = heroi.mpMax; heroi.imune = 3;
    efeito("halo", heroi.x, heroi.y - 30, { fps: 14, esc: 1.3 });
  }
  tocar(heroi, "idle", true);
}

function desenharExploracao() {
  sombra(heroi.x, heroi.y, 92);
  for (const e of inimigosMapa) if (e.vivo) sombra(e.x, e.y, 110);
  if (chefeMapa.vivo) sombra(chefeMapa.x, chefeMapa.y, 170);
  for (const a of ADERECOS) desenharAderecoSombra(a);

  const lista = [
    { y: heroi.y, d: () => desenharSprite("assassino", heroi.anim, heroi.dir, heroi.q, heroi.x, heroi.y, 1, heroi.imune > 0 ? 0.65 + 0.35 * Math.sin(tempo * 20) : 1) },
    ...inimigosMapa.filter((e) => e.vivo).map((e) => ({ y: e.y, d: () => desenharSprite("organismo", e.anim, e.dir, e.q, e.x, e.y + Math.sin(tempo * 2.5 + e.x) * 5) })),
    ...(chefeMapa.vivo ? [{ y: chefeMapa.y, d: () => desenharSprite("serafim", chefeMapa.anim, "south", chefeMapa.q, chefeMapa.x, chefeMapa.y, chefeMapa.esc) }] : []),
    ...ADERECOS.map((a) => ({ y: a.y, d: () => desenharAdereco(a) })),
  ].sort((a, b) => a.y - b.y);
  for (const o of lista) o.d();
}
