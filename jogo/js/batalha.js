"use strict";
// ============================================================================================
//  BATALHA TÁTICA POR TURNOS (grade isométrica)
//  - o encontro transforma a área ao redor numa arena de 9x9 casas; pilares/pedras são obstáculos
//  - tempo de carga (CT): a cada "tique" todos somam a velocidade; quem chega a 100 age.
//    Unidades bem mais rápidas agem mais de uma vez antes das lentas (turno extra).
//  - no turno: mover E agir, em qualquer ordem. Custo: mover+agir 100, só um 80, nenhum 60
//  - direção importa: atacar pelas costas +50%, pelo flanco +25%
// ============================================================================================
const ARENA_TAM = 9;
const CT_MAX = 100;

const HABILIDADES = {
  mover:    { nome: "Mover",    tipo: "mover" },
  golpe:    { nome: "Golpe",    tipo: "unico", custo: 0,  alcance: [1, 1], metrica: "cheb", dano: [20, 28], desc: "Adaga: alcance 1 (inclui diagonais)" },
  kunai:    { nome: "Kunai",    tipo: "unico", custo: 0,  alcance: [2, 4], metrica: "manh", visao: true, dano: [13, 18], desc: "Arremesso: alcance 2–4, precisa de linha de visão" },
  sol:      { nome: "Sol",      tipo: "area",  custo: 35, alcance: [0, 4], metrica: "manh", area: 1, dano: [28, 38], desc: "Sigilo solar: área 3x3 a até 4 casas" },
  asas:     { nome: "Asas",     tipo: "proprio", custo: 30, desc: "Recupera vida" },
  defender: { nome: "Defender", tipo: "proprio", custo: 0, encerra: true, desc: "Metade do dano até o próximo turno; +15 energia" },
  esperar:  { nome: "Fim",      tipo: "fim", desc: "Encerra o turno (quem age menos, volta mais cedo)" },
};
const MENU = ["mover", "golpe", "kunai", "sol", "asas", "defender", "esperar"];

const MODELOS_INIMIGO = {
  organismo: { nome: "Organismo", vida: 70, vel: 8, mov: 3, dano: [10, 15], xp: 30, ouro: [4, 9], esc: 1, corBarra: "#b44cff",
               ataque: { nome: "Raio do Vazio", alcance: [1, 3], metrica: "manh", visao: true } },
  serafim:   { nome: "Serafim Demoníaco", vida: 380, vel: 6, mov: 1, dano: [24, 34], xp: 160, ouro: [40, 60], esc: 1.35, corBarra: "#e0402a",
               ataque: { nome: "Empalar Carmesim", alcance: [1, 3], metrica: "cheb", visao: true } },
};

let batalha = null;

// ------------------------------------------------------------------ grade
const manh = (a, b) => Math.abs(a.i - b.i) + Math.abs(a.j - b.j);
const cheb = (a, b) => Math.max(Math.abs(a.i - b.i), Math.abs(a.j - b.j));
const distTiles = (a, b, metrica) => (metrica === "cheb" ? cheb(a, b) : manh(a, b));
const VIZ4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function naArena(i, j) { const A = batalha.arena; return i >= A.i0 && i <= A.i1 && j >= A.j0 && j <= A.j1; }
function obstaculo(i, j) { return TILES_BLOQUEADOS.has(chaveTile(i, j)); }
function unidadeEm(i, j) { return batalha.unidades.find((u) => !u.morto && u.i === i && u.j === j) || null; }
function livre(i, j, ignorar = null) {
  if (!naArena(i, j) || obstaculo(i, j)) return false;
  const u = unidadeEm(i, j);
  return !u || u === ignorar;
}
// linha de visão: só pilares e pedras bloqueiam
function temVisao(a, b) {
  const n = Math.max(Math.abs(b.i - a.i), Math.abs(b.j - a.j)) * 3;
  for (let k = 1; k < n; k++) {
    const i = Math.round(lerp(a.i, b.i, k / n)), j = Math.round(lerp(a.j, b.j, k / n));
    if ((i !== a.i || j !== a.j) && (i !== b.i || j !== b.j) && obstaculo(i, j)) return false;
  }
  return true;
}
// casas alcançáveis andando (4 vizinhos, sem atravessar inimigos)
function casasAlcancaveis(u) {
  const res = new Map([[chaveTile(u.i, u.j), { i: u.i, j: u.j, passos: 0, ant: null }]]);
  const fila = [res.get(chaveTile(u.i, u.j))];
  while (fila.length) {
    const c = fila.shift();
    if (c.passos >= u.mov) continue;
    for (const [di, dj] of VIZ4) {
      const i = c.i + di, j = c.j + dj, k = chaveTile(i, j);
      if (res.has(k) || !naArena(i, j) || obstaculo(i, j)) continue;
      const o = unidadeEm(i, j);
      if (o && o.lado !== u.lado) continue;
      res.set(k, { i, j, passos: c.passos + 1, ant: c });
      fila.push(res.get(k));
    }
  }
  for (const [k, c] of res) if (unidadeEm(c.i, c.j) && !(c.i === u.i && c.j === u.j)) res.delete(k);  // não para em cima de aliado
  return res;
}
function caminhoAte(mapa, i, j) {
  const out = [];
  for (let c = mapa.get(chaveTile(i, j)); c && c.ant; c = c.ant) out.unshift(c);
  return out;
}
function casaLivreProxima(i, j) {
  const vistos = new Set(), fila = [{ i, j }];
  while (fila.length) {
    const c = fila.shift(), k = chaveTile(c.i, c.j);
    if (vistos.has(k)) continue; vistos.add(k);
    if (livre(c.i, c.j)) return c;
    for (const [di, dj] of [...VIZ4, [1, 1], [-1, -1], [1, -1], [-1, 1]]) if (naArena(c.i + di, c.j + dj)) fila.push({ i: c.i + di, j: c.j + dj });
  }
  return { i, j };
}
const posTile = (i, j) => tileParaMundo(i, j);
function encarar(u, alvo) { const p = posTile(alvo.i, alvo.j); u.dir = dirDeVetor(p.x - u.x, (p.y - u.y) * 1.4); }

// bônus de direção: compara para onde o alvo olha com o lado de onde vem o ataque
function bonusDirecao(atacante, alvo) {
  const p = posTile(atacante.i, atacante.j), q = posTile(alvo.i, alvo.j);
  const de = DIRS.indexOf(dirDeVetor(p.x - q.x, (p.y - q.y) * 1.4)), olha = DIRS.indexOf(alvo.dir);
  const dif = Math.min(Math.abs(de - olha), 8 - Math.abs(de - olha));
  if (dif >= 3) return { mult: 1.5, txt: "Costas!" };
  if (dif === 2) return { mult: 1.25, txt: "Flanco" };
  return { mult: 1, txt: "" };
}

// ------------------------------------------------------------------ início
function iniciarBatalha(lista, centroTile) {
  modo = "batalha";
  const m = Math.floor(ARENA_TAM / 2);
  const ci = clamp(Math.round(centroTile.i), m, N - 1 - m), cj = clamp(Math.round(centroTile.j), m, N - 1 - m);
  const arena = { i0: ci - m, i1: ci + m, j0: cj - m, j1: cj + m, ci, cj };
  batalha = {
    arena, unidades: [], participantes: lista, fase: "intro", atual: null, ultimo: null, turno: null,
    azul: null, vermelho: null, hover: null, acaoSel: null, mensagem: "", aviso: null,
    banner: { texto: "Batalha!", sub: lista[0].tipo === "serafim" ? "O Serafim desperta" : "Mova-se e ataque pelas costas!", t: 0 },
    projeteis: [], raios: [], resolver: null,
  };
  const b = batalha;
  const h = {
    lado: "heroi", spr: "assassino", nome: heroi.nome, x: heroi.x, y: heroi.y, i: 0, j: 0,
    dir: "north-east", anim: "correr", t: 0, q: 0, fimAnim: false, flash: 0, recuo: 0, esc: 1,
    vida: heroi.vida, vidaMax: heroi.vidaMax, mp: heroi.mp, mpMax: heroi.mpMax, vel: heroi.vel, mov: 4,
    ct: rnd(20, 50), defendendo: false, morto: false,
  };
  b.heroi = h;
  b.unidades.push(h);
  // herói ao sul da arena, inimigos ao norte
  const ph = casaLivreProxima(ci + 2, cj + 2); h.i = ph.i; h.j = ph.j;
  const vagas = lista[0].tipo === "serafim" ? [[-2, -2], [0, -3], [-3, 0]] : [[-2, -1], [-1, -3], [-3, -1]];
  lista.forEach((item, n) => {
    const M = MODELOS_INIMIGO[item.tipo];
    const p = casaLivreProxima(ci + vagas[n][0], cj + vagas[n][1]);
    const de = item.ref || { x: posTile(p.i, p.j).x + 60, y: posTile(p.i, p.j).y - 40 };
    const u = {
      lado: "inimigo", tipo: item.tipo, ref: item.ref, spr: item.tipo, nome: M.nome, x: de.x, y: de.y, i: p.i, j: p.j,
      dir: "south-west", anim: "idle", t: rnd(0, 1), q: 0, fimAnim: false, flash: 0, recuo: 0, esc: M.esc,
      vida: M.vida, vidaMax: M.vida, vel: M.vel, mov: M.mov, dano: M.dano, ataque: M.ataque, xp: M.xp, ouro: M.ouro,
      corBarra: M.corBarra, ct: rnd(0, 40), morto: false,
    };
    b.unidades.push(u);
  });
  flashTela = 0.4; tremor = 0.2;
  cicloBatalha();
}

// ------------------------------------------------------------------ tempo de carga (CT)
function proximoAtor(unidades) {
  const vivos = unidades.filter((u) => !u.morto);
  for (let seguranca = 0; seguranca < 1000; seguranca++) {
    const prontos = vivos.filter((u) => u.ct >= CT_MAX);
    if (prontos.length) return prontos.sort((a, z) => z.ct - a.ct || z.vel - a.vel)[0];
    for (const u of vivos) u.ct += u.vel;
  }
  return vivos[0];
}
// prevê a ordem dos próximos n turnos (supondo turnos completos)
function previsaoTurnos(n) {
  const b = batalha;
  const copia = b.unidades.filter((u) => !u.morto).map((u) => ({ ref: u, ct: u.ct, vel: u.vel, morto: false }));
  const atual = b.atual && copia.find((c) => c.ref === b.atual);
  const out = [];
  if (atual && b.fase !== "intro") { out.push(atual.ref); atual.ct -= CT_MAX; }
  while (out.length < n) { const c = proximoAtor(copia); out.push(c.ref); c.ct -= CT_MAX; }
  return out;
}

// ------------------------------------------------------------------ fluxo principal
async function cicloBatalha() {
  const b = batalha;
  await Promise.all(b.unidades.map((u) => {
    const p = posTile(u.i, u.j);
    return moverAte(u, p.x, p.y, u.lado === "heroi" ? 520 : 260, u.lado === "heroi" ? "correr" : u.tipo === "organismo" ? "andar" : "idle");
  }));
  for (const u of b.unidades) { encarar(u, u.lado === "heroi" ? b.unidades[1] : b.heroi); tocar(u, "idle"); }
  await esperar(0.9);
  b.banner = null;

  while (!acabou()) {
    const u = proximoAtor(b.unidades);
    const extra = b.ultimo === u;
    b.atual = u; b.ultimo = u;
    b.turno = { moveu: false, agiu: false };
    u.defendendo = false;
    if (extra) b.aviso = { texto: "Turno extra!", t: 0 };
    if (u.lado === "heroi") { u.mp = Math.min(u.mpMax, u.mp + 6); await turnoHeroi(u); }
    else await turnoInimigo(u);
    const { moveu, agiu } = b.turno;
    u.ct -= moveu && agiu ? 100 : moveu || agiu ? 80 : 60;
    if (!u.morto) tocar(u, "idle");
    b.fase = "espera"; b.azul = b.vermelho = null;
    await esperar(0.25);
  }
  b.atual = null;
  await finalizarBatalha(!b.heroi.morto);
}
function acabou() { const b = batalha; return b.heroi.morto || b.unidades.every((u) => u.lado === "heroi" || u.morto); }
const inimigosVivos = () => batalha.unidades.filter((u) => u.lado === "inimigo" && !u.morto);

// ------------------------------------------------------------------ turno do jogador
function atualizarDestaques() {
  const b = batalha, u = b.atual;
  b.azul = b.vermelho = null;
  if (b.fase === "menu" && !b.turno.moveu) b.azul = casasAlcancaveis(u);
  if (b.fase === "alvo") b.vermelho = alvosValidos(u, b.acaoSel);
}
function alvosValidos(u, id) {
  const H = HABILIDADES[id], res = new Map();
  if (H.tipo === "unico") {
    for (const e of inimigosVivos()) {
      const d = distTiles(u, e, H.metrica);
      if (d >= H.alcance[0] && d <= H.alcance[1] && (!H.visao || temVisao(u, e))) res.set(chaveTile(e.i, e.j), { i: e.i, j: e.j });
    }
  } else if (H.tipo === "area") {
    const A = batalha.arena;
    for (let i = A.i0; i <= A.i1; i++) for (let j = A.j0; j <= A.j1; j++) {
      const d = distTiles(u, { i, j }, H.metrica);
      if (d >= H.alcance[0] && d <= H.alcance[1] && !obstaculo(i, j)) res.set(chaveTile(i, j), { i, j });
    }
  }
  return res;
}
function casasDaArea(i, j, raio) {
  const out = [];
  for (let di = -raio; di <= raio; di++) for (let dj = -raio; dj <= raio; dj++) if (naArena(i + di, j + dj)) out.push({ i: i + di, j: j + dj });
  return out;
}

async function turnoHeroi(u) {
  const b = batalha;
  while (!acabou()) {
    if (b.turno.moveu && b.turno.agiu) break;
    b.fase = "menu"; b.acaoSel = null;
    b.mensagem = b.turno.moveu ? "Escolha uma ação ou toque em Fim"
      : b.turno.agiu ? "Mova-se (casas azuis) ou toque em Fim"
      : "Sua vez: toque numa casa azul para andar ou escolha uma ação";
    atualizarDestaques();
    const cmd = await new Promise((ok) => (b.resolver = ok));
    b.resolver = null; b.fase = "executando"; b.azul = b.vermelho = null; b.acaoSel = null;
    if (cmd.tipo === "fim") break;
    if (cmd.tipo === "mover") {
      await andarCaminho(u, caminhoAte(casasAlcancaveis(u), cmd.i, cmd.j));
      b.turno.moveu = true;
      continue;
    }
    const H = HABILIDADES[cmd.id];
    u.mp -= H.custo || 0;
    await executarAcaoHeroi(u, cmd.id, cmd.i, cmd.j);
    b.turno.agiu = true;
    if (H.encerra) break;
  }
}
// --- chamados pela interface
function selecionarAcao(id) {
  const b = batalha; if (!b || !(b.fase === "menu" || b.fase === "alvo") || b.atual !== b.heroi || !b.resolver) return;
  const H = HABILIDADES[id], u = b.heroi;
  if (id === "esperar") return b.resolver({ tipo: "fim" });
  if (id === "mover") { if (b.turno.moveu) return aviso("Você já andou neste turno"); b.fase = "menu"; b.acaoSel = null; atualizarDestaques(); return; }
  if (b.turno.agiu) return aviso("Você já agiu neste turno");
  if ((H.custo || 0) > u.mp) return aviso(`Energia insuficiente para ${H.nome}`);
  if (H.tipo === "proprio") return b.resolver({ tipo: "acao", id });
  b.fase = "alvo"; b.acaoSel = id;
  atualizarDestaques();
  b.mensagem = b.vermelho.size ? `${H.nome}: toque numa casa vermelha` : `${H.nome}: nenhum alvo ao alcance — ande primeiro`;
}
function tocarCasa(i, j) {
  const b = batalha; if (!b || b.atual !== b.heroi || !b.resolver) return;
  const k = chaveTile(i, j);
  if (b.fase === "menu" && b.azul && b.azul.has(k) && !(i === b.heroi.i && j === b.heroi.j)) return b.resolver({ tipo: "mover", i, j });
  if (b.fase === "alvo") {
    if (b.vermelho && b.vermelho.has(k)) return b.resolver({ tipo: "acao", id: b.acaoSel, i, j });
    cancelar();
  }
}
function cancelar() { const b = batalha; if (b && b.fase === "alvo") { b.fase = "menu"; b.acaoSel = null; atualizarDestaques(); b.mensagem = "Escolha uma ação"; } }
function aviso(txt) { batalha.aviso = { texto: txt, t: 0 }; }

async function andarCaminho(u, caminho) {
  const vel = u.lado === "heroi" ? 300 : u.tipo === "serafim" ? 140 : 200;
  const anim = u.lado === "heroi" ? "andar" : u.tipo === "organismo" ? "andar" : "idle";
  for (const c of caminho) {
    const p = posTile(c.i, c.j);
    await moverAte(u, p.x, p.y, vel, anim);
    u.i = c.i; u.j = c.j;
  }
  tocar(u, "idle");
}

async function executarAcaoHeroi(u, id, i, j) {
  const b = batalha, H = HABILIDADES[id];
  b.mensagem = H.nome;
  if (id === "golpe" || id === "kunai") {
    const alvo = unidadeEm(i, j);
    encarar(u, alvo);
    const bonus = bonusDirecao(u, alvo);
    if (id === "golpe") {
      tocar(u, "golpe", true);
      await esperarQuadro(u, 3);
    } else {
      tocar(u, "arremesso", true);
      await esperarQuadro(u, 4);
      await lancarKunai(u, alvo);
    }
    causarDano(alvo, Math.round(rndInt(...H.dano) * bonus.mult), u, id === "kunai" ? "#d8f2ff" : "#ffffff", bonus.txt);
    await esperarFimAnim(u);
  } else if (id === "sol") {
    encarar(u, { i, j });
    tocar(u, "arremesso", true);
    await esperarQuadro(u, 4);
    const p = posTile(i, j);
    efeito("sigilo", p.x, p.y + 6, { fps: 16, esc: 1.7, chao: true });
    await esperar(5 / 16);
    tremor = 0.3;
    for (const c of casasDaArea(i, j, H.area)) { const e = unidadeEm(c.i, c.j); if (e && e.lado === "inimigo") causarDano(e, rndInt(...H.dano), p, "#ffd76a"); }
    await esperarFimAnim(u);
    await esperar(0.3);
  } else if (id === "asas") {
    efeito("asas", u.x, u.y - 60, { fps: 16, esc: 1.2, opc: 0.8, segue: u, dy: -60 });
    await esperar(4 / 16);
    const cura = Math.min(u.vidaMax - u.vida, rndInt(50, 62));
    u.vida += cura;
    numero(u.x, u.y - 180, "+" + cura, "#7dff8a");
    faiscas(u.x, u.y - 80, "#ffe07a", 14);
    await esperar(0.6);
  } else if (id === "defender") {
    u.defendendo = true;
    u.mp = Math.min(u.mpMax, u.mp + 15);
    efeito("halo", u.x, u.y - 40, { fps: 16, esc: 0.9, segue: u, dy: -40 });
    numero(u.x, u.y - 170, "Defesa", "#9fd4ff");
    await esperar(0.6);
  }
  tocar(u, "idle");
}

function lancarKunai(de, alvo) {
  const p = { x: de.x + 10, y: de.y - 70, vel: 1000 };
  batalha.projeteis.push(p);
  return tarefa((dt) => {
    const tx = alvo.x, ty = alvo.y - 80, dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
    p.ang = Math.atan2(dy, dx);
    if (d < p.vel * dt) { p.fim = true; remover(batalha.projeteis); return true; }
    p.x += dx / d * p.vel * dt; p.y += dy / d * p.vel * dt;
    return false;
  });
}

// ------------------------------------------------------------------ turno dos inimigos (IA)
function podeAtacarDe(u, casa, alvo) {
  const A = u.ataque, d = distTiles(casa, alvo, A.metrica);
  return d >= A.alcance[0] && d <= A.alcance[1] && (!A.visao || temVisao(casa, alvo));
}
async function turnoInimigo(u) {
  const b = batalha, h = b.heroi;
  b.fase = "inimigo";
  b.mensagem = `Vez de ${u.nome}`;
  await esperar(0.35);
  if (!podeAtacarDe(u, u, h) && !(u.tipo === "serafim" && cheb(u, h) <= 2)) {
    // escolhe a melhor casa: de onde consegue atacar (de preferência pelas costas), senão a mais próxima
    let melhor = null, nota = -1e9;
    for (const c of casasAlcancaveis(u).values()) {
      let n = -manh(c, h) * 2 - c.passos * 0.3;
      if (podeAtacarDe(u, c, h)) n += 40 + bonusDirecao({ i: c.i, j: c.j }, h).mult * 10;
      if (n > nota) { nota = n; melhor = c; }
    }
    if (melhor && (melhor.i !== u.i || melhor.j !== u.j)) {
      b.mensagem = `${u.nome} se move`;
      await andarCaminho(u, caminhoAte(casasAlcancaveis(u), melhor.i, melhor.j));
      b.turno.moveu = true;
    }
  }
  if (u.tipo === "serafim" && cheb(u, h) <= 2 && Math.random() < 0.5) {
    await consagracao(u);
    b.turno.agiu = true;
  } else if (podeAtacarDe(u, u, h)) {
    if (u.tipo === "organismo") await raioDoVazio(u, h);
    else await empalar(u, h);
    b.turno.agiu = true;
  } else {
    encarar(u, h);
  }
}
async function raioDoVazio(u, h) {
  const b = batalha;
  b.mensagem = `${u.nome} usa Raio do Vazio`;
  encarar(u, h);
  const bonus = bonusDirecao(u, h);
  tocar(u, "raio", true);
  await esperarQuadro(u, 10);
  b.raios.push({ x1: u.x, y1: u.y - 75, x2: h.x, y2: h.y - 80, t: 0, dur: 0.35 });
  causarDano(h, Math.round(rndInt(...u.dano) * bonus.mult), u, "#ff5a5a", bonus.txt);
  await esperarFimAnim(u);
}
async function empalar(u, h) {
  const b = batalha;
  b.mensagem = `${u.nome} usa Empalar Carmesim`;
  tocar(u, "empalar", true);
  await esperarQuadro(u, 8);
  tremor = 0.4; flashTela = Math.max(flashTela, 0.25);
  for (let k = 0; k < 24; k++) particulas.push({ x: h.x + rnd(-40, 40), y: h.y + rnd(-10, 10), vx: rnd(-40, 40), vy: rnd(-320, -120), t: 0, vida: 0.7, cor: k % 2 ? "#ff3d1f" : "#ffb03a", tam: 6, g: 520 });
  causarDano(h, rndInt(...u.dano) + 6, u, "#ff5a5a");
  await esperarFimAnim(u);
}
async function consagracao(u) {
  const b = batalha;
  b.mensagem = `${u.nome} usa Consagração Infernal (área)`;
  b.areaInimiga = casasDaArea(u.i, u.j, 2);
  tocar(u, "consagracao", true);
  await esperarQuadro(u, 9);
  tremor = 0.45; flashTela = Math.max(flashTela, 0.3);
  for (const c of b.areaInimiga) {
    const p = posTile(c.i, c.j);
    for (let k = 0; k < 3; k++) particulas.push({ x: p.x + rnd(-40, 40), y: p.y + rnd(-15, 15), vx: rnd(-30, 30), vy: rnd(-260, -90), t: 0, vida: 0.7, cor: k % 2 ? "#ff3d1f" : "#ffb03a", tam: 6, g: 520 });
    const alvo = unidadeEm(c.i, c.j);
    if (alvo && alvo.lado === "heroi") causarDano(alvo, rndInt(...u.dano), u, "#ff5a5a");
  }
  await esperarFimAnim(u);
  b.areaInimiga = null;
}

// ------------------------------------------------------------------ dano
function causarDano(u, valor, origem, cor = "#ffffff", extra = "") {
  if (u.morto) return;
  const critico = Math.random() < 0.12;
  if (critico) valor = Math.round(valor * 1.7);
  if (u.defendendo) valor = Math.round(valor * 0.5);
  u.vida = Math.max(0, u.vida - valor);
  u.flash = 1; u.recuo = 1;
  u.recuoDe = origem ? { x: origem.x, y: origem.y } : null;
  const topo = u.tipo === "serafim" ? 250 : 165;
  numero(u.x, u.y - topo, valor, u.lado === "heroi" ? "#ff5a5a" : cor, critico);
  if (extra) numero(u.x, u.y - topo - 34, extra, "#ffcf6a");
  faiscas(u.x, u.y - 80, u.tipo === "organismo" ? "#b44cff" : u.lado === "heroi" ? "#ff6a5a" : "#ff6a3a", 10);
  tremor = Math.max(tremor, critico ? 0.25 : 0.14);
  if (u.lado === "heroi") flashTela = Math.max(flashTela, 0.45);
  if (u.vida <= 0) {
    u.morto = true;
    if (u.tipo === "organismo") tocar(u, "morte", true);
    else { u.sumindo = 1; if (u.tipo === "serafim") efeito("halo", u.x, u.y - 60, { fps: 14, esc: 1.8 }); }
  }
}

// ------------------------------------------------------------------ fim
async function finalizarBatalha(vitoria) {
  const b = batalha;
  b.fase = "fim";
  await esperar(0.8);
  if (vitoria) {
    const mortos = b.unidades.filter((u) => u.lado === "inimigo");
    const xp = mortos.reduce((s, e) => s + e.xp, 0), ouro = mortos.reduce((s, e) => s + rndInt(...e.ouro), 0);
    heroi.xp += xp; heroi.ouro += ouro;
    let sub = `+${xp} XP   +${ouro} ouro`;
    while (heroi.xp >= heroi.xpProx) {
      heroi.xp -= heroi.xpProx; heroi.nivel++; heroi.xpProx = Math.round(heroi.xpProx * 1.4);
      heroi.vidaMax += 25; heroi.mpMax += 10; heroi.vel += 1;
      b.heroi.vida = heroi.vidaMax; b.heroi.mp = heroi.mpMax;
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

// ------------------------------------------------------------------ atualização
function atualizarBatalha(dt) {
  const b = batalha;
  if (b.banner) b.banner.t += dt;
  if (b.aviso) { b.aviso.t += dt; if (b.aviso.t > 1.6) b.aviso = null; }
  for (const u of b.unidades) {
    avancarAnim(u, dt);
    u.flash = Math.max(0, u.flash - dt * 5);
    u.recuo = Math.max(0, u.recuo - dt * 4);
    if (u.sumindo !== undefined) u.sumindo = Math.max(0, u.sumindo - dt * 1.2);
  }
  for (const r of b.raios) { r.t += dt; if (r.t > r.dur) r.fim = true; }
  remover(b.raios);
}

// ------------------------------------------------------------------ desenho
function losangoTile(i, j, enc = 1) {
  const p = posTile(i, j), w = TILE_W / 2 * enc, h = TILE_H / 2 * enc;
  ctx.beginPath(); ctx.moveTo(p.x, p.y - h); ctx.lineTo(p.x + w, p.y); ctx.lineTo(p.x, p.y + h); ctx.lineTo(p.x - w, p.y); ctx.closePath();
}
function pintarCasas(casas, preench, borda) {
  ctx.save(); ctx.fillStyle = preench; ctx.strokeStyle = borda; ctx.lineWidth = 2;
  for (const c of casas) { losangoTile(c.i, c.j, 0.92); ctx.fill(); ctx.stroke(); }
  ctx.restore();
}
function desenharBatalha() {
  const b = batalha, A = b.arena;
  // escurece fora da arena
  const c1 = tileParaMundo(A.i0 - 0.5, A.j0 - 0.5), c2 = tileParaMundo(A.i1 + 0.5, A.j0 - 0.5),
        c3 = tileParaMundo(A.i1 + 0.5, A.j1 + 0.5), c4 = tileParaMundo(A.i0 - 0.5, A.j1 + 0.5);
  ctx.save();
  ctx.beginPath(); ctx.rect(c1.x - 4000, c1.y - 4000, 8000, 8000);
  ctx.moveTo(c1.x, c1.y); ctx.lineTo(c4.x, c4.y); ctx.lineTo(c3.x, c3.y); ctx.lineTo(c2.x, c2.y); ctx.closePath();
  ctx.fillStyle = "rgba(6,4,10,0.62)"; ctx.fill("evenodd");
  ctx.strokeStyle = "rgba(230,210,170,0.13)"; ctx.lineWidth = 2;
  for (let i = A.i0; i <= A.i1; i++) for (let j = A.j0; j <= A.j1; j++) { losangoTile(i, j); ctx.stroke(); }
  ctx.strokeStyle = "rgba(201,161,90,0.6)"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(c1.x, c1.y); ctx.lineTo(c2.x, c2.y); ctx.lineTo(c3.x, c3.y); ctx.lineTo(c4.x, c4.y); ctx.closePath(); ctx.stroke();
  ctx.restore();

  // destaques
  const pulso = 0.5 + 0.5 * Math.sin(tempo * 5);
  if (b.azul) pintarCasas([...b.azul.values()].filter((c) => c.passos > 0), `rgba(70,140,255,${0.2 + 0.08 * pulso})`, "rgba(120,180,255,0.55)");
  if (b.vermelho) pintarCasas([...b.vermelho.values()], `rgba(255,70,60,${0.2 + 0.1 * pulso})`, "rgba(255,120,100,0.6)");
  if (b.areaInimiga) pintarCasas(b.areaInimiga, `rgba(255,60,20,${0.25 + 0.15 * pulso})`, "rgba(255,140,60,0.7)");
  if (b.hover && naArena(b.hover.i, b.hover.j)) {
    const k = chaveTile(b.hover.i, b.hover.j);
    if (b.fase === "alvo" && b.acaoSel === "sol" && b.vermelho && b.vermelho.has(k)) pintarCasas(casasDaArea(b.hover.i, b.hover.j, 1), "rgba(255,210,80,0.35)", "rgba(255,230,140,0.9)");
    if (b.fase === "menu" && b.azul && b.azul.has(k)) {  // prévia do caminho
      ctx.save(); ctx.fillStyle = "rgba(200,225,255,0.9)";
      for (const c of caminhoAte(b.azul, b.hover.i, b.hover.j)) { const p = posTile(c.i, c.j); ctx.fillRect(p.x - 5, p.y - 3, 10, 6); }
      ctx.restore();
    }
    ctx.save(); ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 3; losangoTile(b.hover.i, b.hover.j, 0.96); ctx.stroke(); ctx.restore();
  }
  if (b.atual && !b.atual.morto) {
    ctx.save(); ctx.strokeStyle = "#ffd76a"; ctx.globalAlpha = 0.6 + 0.4 * pulso; ctx.lineWidth = 4;
    losangoTile(b.atual.i, b.atual.j, 0.8); ctx.stroke(); ctx.restore();
  }

  for (const u of b.unidades) if (!u.morto || u.tipo === "organismo") sombra(u.x, u.y, u.tipo === "serafim" ? 170 : u.lado === "heroi" ? 92 : 110);
  for (const a of ADERECOS) desenharAderecoSombra(a);
  for (const u of b.unidades) if (!u.morto && b.fase !== "fim") setaDirecao(u);

  const lista = [
    ...b.unidades.map((u) => ({ y: u.y, d: () => desenharUnidade(u) })),
    ...ADERECOS.map((a) => ({ y: a.y, d: () => {
      // pilar fica transparente se esconder alguém atrás dele
      const esconde = b.unidades.some((u) => !u.morto && u.y < a.y && a.y - u.y < 190 && Math.abs(u.x - a.x) < 70);
      desenharAdereco(a, esconde ? 0.4 : 1);
    } })),
  ].sort((a, z) => a.y - z.y);
  for (const o of lista) o.d();

  for (const p of b.projeteis) {
    ctx.save(); ctx.translate(Math.round(p.x), Math.round(p.y)); ctx.rotate(p.ang || 0);
    ctx.drawImage(IMG.kunai, -48, -20); ctx.restore();
  }
  for (const r of b.raios) {
    const a = 1 - r.t / r.dur;
    ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round";
    for (const [w, c] of [[26, `rgba(180,60,255,${0.35 * a})`], [12, `rgba(230,120,255,${0.8 * a})`], [4, `rgba(255,255,255,${a})`]]) {
      ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(r.x1, r.y1); ctx.lineTo(r.x2, r.y2); ctx.stroke();
    }
    ctx.restore();
  }
}
// setinha no chão mostrando para onde a unidade olha (importa para ataques pelas costas)
function setaDirecao(u) {
  const v = vetorDeDir(u.dir), d = 44 * u.esc;
  const x = u.x + v.x * d, y = u.y + v.y * d * 0.5, ang = Math.atan2(v.y * 0.5, v.x);
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.fillStyle = u.lado === "heroi" ? "rgba(140,200,255,0.75)" : "rgba(255,120,100,0.75)";
  ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-6, -7); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function desenharUnidade(u) {
  let ox = 0, oy = 0;
  if (u.recuo > 0 && u.recuoDe) {
    const d = Math.max(1, dist(u, u.recuoDe));
    ox = (u.x - u.recuoDe.x) / d * 18 * u.recuo; oy = (u.y - u.recuoDe.y) / d * 10 * u.recuo;
  }
  const opc = u.sumindo !== undefined ? u.sumindo : 1;
  if (opc <= 0) return;
  const flutua = u.tipo === "organismo" && !u.morto ? Math.sin(tempo * 2.5 + u.i * 3 + u.j) * 5 : 0;
  desenharSprite(u.spr, u.anim, u.tipo === "serafim" ? "south" : u.dir, u.q, u.x + ox, u.y + oy + flutua, u.esc, opc, u.flash * 0.6);
  if (!u.morto) {
    const topo = u.tipo === "serafim" ? 255 : u.lado === "heroi" ? 165 : 150;
    barraVida(u.x, u.y - topo, u.tipo === "serafim" ? 120 : 76, u.vida / u.vidaMax, u.lado === "heroi" ? "#ff5a5a" : u.corBarra);
  }
  if (u.defendendo) {
    ctx.save(); ctx.globalAlpha = 0.35 + 0.2 * Math.sin(tempo * 5); ctx.strokeStyle = "#9fd4ff"; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(u.x, u.y - 75, 70, 95, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  }
}
// converte um ponto do mundo na casa da arena (para toques e mouse)
function casaNoPonto(p) {
  if (!batalha) return null;
  for (const u of [...batalha.unidades].sort((a, z) => z.y - a.y)) {  // tocar no corpo seleciona a casa da unidade
    if (u.morto) continue;
    const topo = u.tipo === "serafim" ? 230 : 150;
    if (Math.abs(p.x - u.x) < 50 * u.esc && p.y < u.y + 20 && p.y > u.y - topo) return { i: u.i, j: u.j };
  }
  const t = mundoParaTile(p.x, p.y);
  return { i: Math.round(t.i), j: Math.round(t.j) };
}
