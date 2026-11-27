"use strict";
// ============================================================================================
//  BATALHA POR TURNOS
//  - a batalha acontece no próprio mapa, no ponto do encontro
//  - ordem dos turnos pela velocidade (com um pouco de sorte), rodada a rodada
//  - no turno do herói o jogador escolhe a ação e o alvo; inimigos agem sozinhos
// ============================================================================================
const HABILIDADES = {
  golpe:    { nome: "Golpe",    custo: 0,  alvo: "inimigo", desc: "Corre até o alvo e golpeia com a adaga" },
  kunai:    { nome: "Kunai",    custo: 0,  alvo: "inimigo", desc: "Arremessa uma kunai à distância" },
  sol:      { nome: "Sol",      custo: 35, alvo: "todos",   desc: "Sigilo solar: dano em todos os inimigos" },
  asas:     { nome: "Asas",     custo: 30, alvo: "proprio", desc: "Asas douradas: recupera vida" },
  defender: { nome: "Defender", custo: 0,  alvo: "proprio", desc: "Reduz o dano pela metade e recupera energia" },
};
const ORDEM_ACOES = ["golpe", "kunai", "sol", "asas", "defender"];

const MODELOS_INIMIGO = {
  organismo: { nome: "Organismo", vida: 70, vel: 9, dano: [10, 15], xp: 30, ouro: [4, 9], esc: 1, dir: "south-west", corBarra: "#b44cff" },
  serafim:   { nome: "Serafim Demoníaco", vida: 380, vel: 7, dano: [24, 34], xp: 160, ouro: [40, 60], esc: 1.35, dir: "south", corBarra: "#e0402a" },
};

let batalha = null;

function iniciarBatalha(lista) {
  modo = "batalha";
  // centro da arena: entre o herói e o inimigo, afastado da borda do mapa
  const ref = lista[0].ref || ALTAR;
  const centro = lista[0].tipo === "serafim"
    ? { x: ALTAR.x - 40, y: ALTAR.y + 150 }
    : { x: (heroi.x + ref.x) / 2, y: (heroi.y + ref.y) / 2 };
  prenderNoMapa(centro, 3.2);

  const casaHeroi = { x: centro.x - 190, y: centro.y + 100 };
  const vagas = [{ x: 150, y: -70 }, { x: 40, y: -150 }, { x: 270, y: 10 }];
  const vagasChefe = [{ x: 130, y: -110 }, { x: 310, y: -10 }, { x: 190, y: 75 }];

  const h = {
    lado: "heroi", spr: "assassino", nome: heroi.nome, x: heroi.x, y: heroi.y, casa: casaHeroi,
    dir: "north-east", anim: "correr", t: 0, q: 0, fimAnim: false, flash: 0, recuo: 0, esc: 1,
    vida: heroi.vida, vidaMax: heroi.vidaMax, mp: heroi.mp, mpMax: heroi.mpMax, vel: 12, defendendo: false, morto: false,
  };
  const inimigos = lista.map((item, i) => {
    const M = MODELOS_INIMIGO[item.tipo];
    const v = (lista[0].tipo === "serafim" ? vagasChefe : vagas)[i];
    const casa = { x: centro.x + v.x, y: centro.y + v.y };
    const de = item.ref || { x: casa.x + 60, y: casa.y - 40 };
    return {
      lado: "inimigo", tipo: item.tipo, ref: item.ref, spr: item.tipo, nome: M.nome, x: de.x, y: de.y, casa,
      dir: M.dir, anim: "idle", t: rnd(0, 1), q: 0, fimAnim: false, flash: 0, recuo: 0, esc: M.esc,
      vida: M.vida, vidaMax: M.vida, vel: M.vel, dano: M.dano, xp: M.xp, ouro: M.ouro, corBarra: M.corBarra, morto: false,
    };
  });
  batalha = {
    centro, heroi: h, inimigos, unidades: [h, ...inimigos], participantes: lista,
    fase: "intro", rodada: 1, atual: null, acaoPendente: null, alvoEscolhido: null,
    mensagem: "", banner: { texto: "Batalha!", sub: lista[0].tipo === "serafim" ? "O Serafim desperta" : "", t: 0 },
    projeteis: [], raios: [], resolverEscolha: null, terminou: false,
  };
  flashTela = 0.4; tremor = 0.2;
  cicloBatalha();
}

// ------------------------------------------------------------------ fluxo principal
async function cicloBatalha() {
  const b = batalha, h = b.heroi;
  // todos vão para as suas posições
  await Promise.all(b.unidades.map((u) => moverAte(u, u.casa.x, u.casa.y, u.lado === "heroi" ? 520 : 260, u.lado === "heroi" ? "correr" : (u.spr === "organismo" ? "andar" : "idle"))));
  for (const u of b.unidades) { u.dir = u.lado === "heroi" ? "north-east" : MODELOS_INIMIGO[u.tipo].dir; tocar(u, "idle"); }
  await esperar(0.6);
  b.banner = null;

  while (!acabou()) {
    const fila = b.unidades.filter((u) => !u.morto).map((u) => ({ u, ini: u.vel + rnd(0, 4) })).sort((a, z) => z.ini - a.ini).map((o) => o.u);
    b.fila = fila;
    for (const u of fila) {
      if (u.morto || acabou()) continue;
      b.atual = u;
      if (u.lado === "heroi") {
        u.defendendo = false;
        u.mp = Math.min(u.mpMax, u.mp + 8);
        const { acao, alvo } = await escolhaDoJogador();
        b.fase = "executando";
        await executarAcaoHeroi(acao, alvo);
      } else {
        b.fase = "inimigo";
        await turnoInimigo(u);
      }
      b.fila = b.fila.filter((x) => x !== u);
      await esperar(0.3);
    }
    b.rodada++;
  }
  b.atual = null;
  await finalizarBatalha(!h.morto);
}
function acabou() { const b = batalha; return b.heroi.morto || b.inimigos.every((e) => e.morto); }
const inimigosVivos = () => batalha.inimigos.filter((e) => !e.morto);

function escolhaDoJogador() {
  const b = batalha;
  b.fase = "escolher"; b.acaoPendente = null;
  b.mensagem = `Rodada ${b.rodada} · Sua vez: escolha uma ação`;
  return new Promise((ok) => (b.resolverEscolha = ok));
}
// chamado pela interface (botões / toque no inimigo)
function escolherAcao(acao) {
  const b = batalha; if (!b || (b.fase !== "escolher" && b.fase !== "alvo")) return;
  const H = HABILIDADES[acao];
  if (b.heroi.mp < H.custo) { b.mensagem = `Energia insuficiente para ${H.nome}`; return; }
  if (H.alvo === "inimigo") {
    const vivos = inimigosVivos();
    if (vivos.length === 1) return confirmar(acao, vivos[0]);
    b.fase = "alvo"; b.acaoPendente = acao; b.mensagem = `${H.nome}: toque no inimigo alvo`;
    return;
  }
  confirmar(acao, null);
}
function escolherAlvo(e) {
  const b = batalha; if (!b || b.fase !== "alvo" || !e || e.morto) return;
  confirmar(b.acaoPendente, e);
}
function cancelarAlvo() { const b = batalha; if (b && b.fase === "alvo") { b.fase = "escolher"; b.acaoPendente = null; b.mensagem = "Escolha uma ação"; } }
function confirmar(acao, alvo) {
  const b = batalha, ok = b.resolverEscolha;
  b.resolverEscolha = null; b.fase = "executando"; b.acaoPendente = null;
  b.heroi.mp -= HABILIDADES[acao].custo;
  ok({ acao, alvo });
}

// ------------------------------------------------------------------ ações do herói
async function executarAcaoHeroi(acao, alvo) {
  const b = batalha, h = b.heroi;
  b.mensagem = HABILIDADES[acao].nome;
  if (acao === "golpe") {
    const frente = { x: alvo.x - 92, y: alvo.y + 46 };
    await moverAte(h, frente.x, frente.y, 620, "correr");
    h.dir = dirDeVetor(alvo.x - h.x, (alvo.y - h.y) * 1.4);
    tocar(h, "golpe", true);
    await esperarQuadro(h, 3);
    causarDano(alvo, rndInt(20, 28), h);
    await esperarFimAnim(h);
    await moverAte(h, h.casa.x, h.casa.y, 620, "correr");
  } else if (acao === "kunai") {
    h.dir = dirDeVetor(alvo.x - h.x, (alvo.y - h.y) * 1.4);
    tocar(h, "arremesso", true);
    await esperarQuadro(h, 4);
    await lancarKunai(h, alvo);
    causarDano(alvo, rndInt(13, 18), h, "#d8f2ff");
    await esperarFimAnim(h);
  } else if (acao === "sol") {
    const vivos = inimigosVivos();
    const cx = vivos.reduce((s, e) => s + e.x, 0) / vivos.length, cy = vivos.reduce((s, e) => s + e.y, 0) / vivos.length;
    h.dir = dirDeVetor(cx - h.x, (cy - h.y) * 1.4);
    tocar(h, "arremesso", true);
    await esperarQuadro(h, 4);
    const raioArea = Math.max(220, ...vivos.map((e) => dist(e, { x: cx, y: cy }) + 60));
    efeito("sigilo", cx, cy + 10, { fps: 16, esc: raioArea / 160, chao: true });
    await esperar(5 / 16);
    tremor = 0.3;
    for (const e of vivos) causarDano(e, rndInt(28, 38), { x: cx, y: cy }, "#ffd76a");
    await esperarFimAnim(h);
    await esperar(0.35);
  } else if (acao === "asas") {
    efeito("asas", h.x, h.y - 60, { fps: 16, esc: 1.2, opc: 0.8, segue: h, dy: -60 });
    await esperar(4 / 16);
    const cura = Math.min(h.vidaMax - h.vida, rndInt(50, 62));
    h.vida += cura;
    numero(h.x, h.y - 180, "+" + cura, "#7dff8a");
    faiscas(h.x, h.y - 80, "#ffe07a", 14);
    await esperar(0.6);
  } else if (acao === "defender") {
    h.defendendo = true;
    h.mp = Math.min(h.mpMax, h.mp + 15);
    efeito("halo", h.x, h.y - 40, { fps: 16, esc: 0.9, segue: h, dy: -40 });
    numero(h.x, h.y - 170, "Defesa", "#9fd4ff");
    await esperar(0.7);
  }
  h.dir = "north-east"; tocar(h, "idle");
}

function lancarKunai(de, alvo) {
  const p = { x: de.x + 20, y: de.y - 70, alvo, vel: 900 };
  batalha.projeteis.push(p);
  return tarefa((dt) => {
    const tx = alvo.x, ty = alvo.y - 80, dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
    p.ang = Math.atan2(dy, dx);
    if (d < p.vel * dt) { p.fim = true; remover(batalha.projeteis); return true; }
    p.x += dx / d * p.vel * dt; p.y += dy / d * p.vel * dt;
    return false;
  });
}

// ------------------------------------------------------------------ turno dos inimigos
async function turnoInimigo(u) {
  const b = batalha, h = b.heroi;
  if (u.tipo === "organismo") {
    b.mensagem = `${u.nome} usa Raio do Vazio`;
    u.dir = dirDeVetor(h.x - u.x, (h.y - u.y) * 1.4);
    tocar(u, "raio", true);
    await esperarQuadro(u, 10);
    b.raios.push({ x1: u.x, y1: u.y - 75, x2: h.x, y2: h.y - 80, t: 0, dur: 0.35 });
    causarDano(h, rndInt(...u.dano), u, "#ff5a5a");
    await esperarFimAnim(u);
    u.dir = MODELOS_INIMIGO.organismo.dir;
  } else {
    const empalar = Math.random() < 0.55;
    b.mensagem = `${u.nome} usa ${empalar ? "Empalar Carmesim" : "Consagração Infernal"}`;
    tocar(u, empalar ? "empalar" : "consagracao", true);
    await esperarQuadro(u, empalar ? 8 : 9);
    tremor = 0.4; flashTela = Math.max(flashTela, 0.25);
    for (let k = 0; k < 30; k++) particulas.push({ x: h.x + rnd(-90, 90), y: h.y + rnd(-20, 20), vx: rnd(-40, 40), vy: rnd(-300, -100), t: 0, vida: 0.7, cor: k % 2 ? "#ff3d1f" : "#ffb03a", tam: 6, g: 520 });
    causarDano(h, rndInt(...u.dano) + (empalar ? 6 : 0), u, "#ff5a5a");
    await esperarFimAnim(u);
  }
  tocar(u, "idle");
}

// ------------------------------------------------------------------ dano
function causarDano(u, valor, origem, cor = "#ffffff") {
  if (u.morto) return;
  const critico = Math.random() < 0.15;
  if (critico) valor = Math.round(valor * 1.7);
  if (u.defendendo) valor = Math.round(valor * 0.5);
  u.vida = Math.max(0, u.vida - valor);
  u.flash = 1; u.recuo = 1;
  u.recuoDe = origem ? { x: origem.x, y: origem.y } : null;
  numero(u.x, u.y - (u.tipo === "serafim" ? 240 : 160), valor, u.lado === "heroi" ? "#ff5a5a" : cor, critico);
  faiscas(u.x, u.y - 80, u.tipo === "organismo" ? "#b44cff" : u.lado === "heroi" ? "#ff6a5a" : "#ff6a3a", 10);
  tremor = Math.max(tremor, critico ? 0.25 : 0.14);
  if (u.lado === "heroi") flashTela = Math.max(flashTela, 0.45);
  if (u.vida <= 0) {
    u.morto = true;
    if (u.tipo === "organismo") tocar(u, "morte", true);
    if (u.tipo === "serafim") { u.sumindo = 1; efeito("halo", u.x, u.y - 60, { fps: 14, esc: 1.8 }); }
    if (u.lado === "heroi") u.sumindo = 1;
  }
}

// ------------------------------------------------------------------ fim
async function finalizarBatalha(vitoria) {
  const b = batalha;
  b.fase = "fim";
  await esperar(0.8);
  if (vitoria) {
    const xp = b.inimigos.reduce((s, e) => s + e.xp, 0), ouro = b.inimigos.reduce((s, e) => s + rndInt(...e.ouro), 0);
    heroi.xp += xp; heroi.ouro += ouro;
    let sub = `+${xp} XP   +${ouro} ouro`;
    while (heroi.xp >= heroi.xpProx) {
      heroi.xp -= heroi.xpProx; heroi.nivel++; heroi.xpProx = Math.round(heroi.xpProx * 1.4);
      heroi.vidaMax += 25; heroi.mpMax += 10; b.heroi.vida = heroi.vidaMax; b.heroi.mp = heroi.mpMax;
      sub += `   ·   Nível ${heroi.nivel}!`;
      efeito("asas", b.heroi.x, b.heroi.y - 60, { fps: 14, esc: 1.2, opc: 0.8 });
    }
    b.banner = { texto: "Vitória!", sub, t: 0, cor: "#ffd76a" };
    efeito("halo", b.heroi.x, b.heroi.y - 30, { fps: 14, esc: 0.75, opc: 0.55 });
  } else {
    b.banner = { texto: "Derrota", sub: "Você desperta no centro da ilha", t: 0, cor: "#ff6a5a" };
  }
  await esperar(2.2);
  b.desvanecer = 0;
  await tarefa((dt) => (b.desvanecer += dt * 2.5) >= 1);
  heroi.vida = Math.max(1, b.heroi.vida); heroi.mp = b.heroi.mp;
  heroi.x = b.heroi.x; heroi.y = b.heroi.y;
  batalha = null;
  modo = "exploracao";
  fimDeBatalha(vitoria, b.participantes);
  flashTela = 0;
}

// ------------------------------------------------------------------ atualização e desenho
function atualizarBatalha(dt) {
  const b = batalha;
  if (b.banner) b.banner.t += dt;
  for (const u of b.unidades) {
    avancarAnim(u, dt);
    u.flash = Math.max(0, u.flash - dt * 5);
    u.recuo = Math.max(0, u.recuo - dt * 4);
    if (u.sumindo !== undefined && u.tipo !== "organismo") u.sumindo = Math.max(0, u.sumindo - dt * 1.2);
  }
  for (const r of b.raios) { r.t += dt; if (r.t > r.dur) r.fim = true; }
  remover(b.raios);
}

function desenharBatalha() {
  const b = batalha;
  // foco na arena: escurece ao redor
  ctx.save();
  const g = ctx.createRadialGradient(b.centro.x, b.centro.y, 200, b.centro.x, b.centro.y, 900);
  g.addColorStop(0, "rgba(8,6,12,0)"); g.addColorStop(1, "rgba(8,6,12,0.75)");
  ctx.fillStyle = g; ctx.fillRect(b.centro.x - 2000, b.centro.y - 2000, 4000, 4000);
  ctx.restore();

  // marcadores no chão: quem está agindo e alvos possíveis
  const pulso = 0.5 + 0.5 * Math.sin(tempo * 6);
  const anel = (u, cor, a) => {
    ctx.save(); ctx.strokeStyle = cor; ctx.globalAlpha = a; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(u.x, u.y, 62 * u.esc, 26 * u.esc, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  };
  if (b.atual && !b.atual.morto) anel(b.atual, "#ffd76a", 0.8);
  if (b.fase === "alvo") for (const e of inimigosVivos()) anel(e, "#ff5a5a", 0.45 + 0.5 * pulso);

  for (const u of b.unidades) if (!u.morto || u.tipo === "organismo") sombra(u.x, u.y, (u.tipo === "serafim" ? 170 : u.lado === "heroi" ? 92 : 110));
  for (const a of ADERECOS) if (dist(a, b.centro) > 420) desenharAderecoSombra(a);

  const lista = [
    ...b.unidades.map((u) => ({ y: u.y, d: () => desenharUnidade(u) })),
    ...ADERECOS.map((a) => ({ y: a.y, d: () => desenharAdereco(a, dist(a, b.centro) > 420 ? 1 : 0.18) })),
  ].sort((a, z) => a.y - z.y);
  for (const o of lista) o.d();

  for (const p of b.projeteis) {
    ctx.save(); ctx.translate(Math.round(p.x), Math.round(p.y)); ctx.rotate(p.ang || 0);
    ctx.drawImage(IMG.kunai, -48, -20); ctx.restore();
  }
  for (const r of b.raios) {  // raio do vazio
    const a = 1 - r.t / r.dur;
    ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round";
    for (const [w, c] of [[26, `rgba(180,60,255,${0.35 * a})`], [12, `rgba(230,120,255,${0.8 * a})`], [4, `rgba(255,255,255,${a})`]]) {
      ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(r.x1, r.y1); ctx.lineTo(r.x2, r.y2); ctx.stroke();
    }
    ctx.restore();
  }
}
function desenharUnidade(u) {
  let ox = 0, oy = 0;
  if (u.recuo > 0 && u.recuoDe) {
    const d = Math.max(1, dist(u, u.recuoDe));
    ox = (u.x - u.recuoDe.x) / d * 18 * u.recuo; oy = (u.y - u.recuoDe.y) / d * 10 * u.recuo;
  }
  const opc = u.sumindo !== undefined && u.tipo !== "organismo" ? u.sumindo : 1;
  if (opc <= 0) return;
  const flutua = u.tipo === "organismo" && !u.morto ? Math.sin(tempo * 2.5 + u.casa.x) * 5 : 0;
  const dir = u.tipo === "serafim" ? "south" : u.dir;
  desenharSprite(u.spr, u.anim, dir, u.q, u.x + ox, u.y + oy + flutua, u.esc, opc * (u.morto && u.tipo === "organismo" && u.fimAnim ? 0.85 : 1), u.flash * 0.6);
  if (u.lado === "inimigo" && !u.morto) {
    const topo = u.tipo === "serafim" ? 255 : 150;
    barraVida(u.x, u.y - topo, u.tipo === "serafim" ? 120 : 76, u.vida / u.vidaMax, u.corBarra);
  }
  if (u.defendendo) {
    ctx.save(); ctx.globalAlpha = 0.35 + 0.2 * Math.sin(tempo * 5); ctx.strokeStyle = "#9fd4ff"; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(u.x, u.y - 75, 70, 95, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  }
}
// toque no mundo durante a escolha de alvo
function inimigoNoPonto(p) {
  if (!batalha) return null;
  let melhor = null, md = 1e9;
  for (const e of inimigosVivos()) {
    const topo = e.tipo === "serafim" ? 240 : 160;
    if (Math.abs(p.x - e.x) < 80 * e.esc && p.y < e.y + 30 && p.y > e.y - topo) {
      const d = Math.abs(p.x - e.x) + Math.abs(p.y - (e.y - topo / 2));
      if (d < md) { md = d; melhor = e; }
    }
  }
  return melhor;
}
