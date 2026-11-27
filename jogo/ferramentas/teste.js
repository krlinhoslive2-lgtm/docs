// Teste automático (Playwright): abre o jogo como celular, provoca batalhas táticas e tira prints.
// Uso (na pasta jogo/):  node ferramentas/teste.js [saida] [arquivo.html]
const { chromium, devices } = require("playwright");
const path = require("path");
const fs = require("fs");

// "Jogador robô": anda até o inimigo mais próximo, de preferência para as costas dele, e ataca.
async function jogarTurno(p, foto, fotos) {
  return p.evaluate(() => {
    const b = jogo.batalha, h = b.heroi;
    const vivos = b.unidades.filter((u) => u.lado === "inimigo" && !u.morto);
    const alvoMaisPerto = vivos.sort((a, z) => (Math.abs(a.i - h.i) + Math.abs(a.j - h.j)) - (Math.abs(z.i - h.i) + Math.abs(z.j - h.j)))[0];
    if (b.fase === "menu" && !b.turno.agiu) {
      // ataca se der
      for (const acao of (h.mp >= 35 && vivos.length >= 2 ? ["sol", "golpe", "kunai"] : ["golpe", "kunai"])) {
        jogo.selecionarAcao(acao);
        if (b.fase === "alvo" && b.vermelho.size) {
          let melhor = null, nota = -1;
          for (const c of b.vermelho.values()) {
            const n = acao === "sol" ? vivos.filter((e) => Math.abs(e.i - c.i) <= 1 && Math.abs(e.j - c.j) <= 1).length : 1;
            if (n > nota) { nota = n; melhor = c; }
          }
          if (acao !== "sol" || nota >= 2) { jogo.tocarCasa(melhor.i, melhor.j); return "atacou:" + acao; }
        }
        if (b.fase === "alvo") { jogo.tocarCasa(-99, -99); }  // cancela
      }
    }
    if (b.fase === "menu" && !b.turno.moveu && b.azul) {
      // anda para a casa vizinha ao alvo mais próxima das costas dele
      let melhor = null, nota = -1e9;
      for (const c of b.azul.values()) {
        const d = Math.max(Math.abs(c.i - alvoMaisPerto.i), Math.abs(c.j - alvoMaisPerto.j));
        const n = -d * 10 - c.passos;
        if (n > nota && c.passos > 0) { nota = n; melhor = c; }
      }
      if (melhor) { jogo.tocarCasa(melhor.i, melhor.j); return "moveu"; }
    }
    jogo.selecionarAcao("esperar");
    return "fim";
  });
}

(async () => {
  const saida = process.argv[2] || "testes";
  const arquivo = path.resolve(process.argv[3] || "index.html");
  fs.mkdirSync(saida, { recursive: true });
  const nav = await chromium.launch();
  for (const [nome, disp] of [["paisagem", devices["Pixel 7 landscape"]], ["retrato", devices["Pixel 7"]]]) {
    const ctx = await nav.newContext(disp);
    const p = await ctx.newPage();
    const erros = [];
    p.on("pageerror", (e) => erros.push(String(e)));
    p.on("console", (m) => m.type() === "error" && erros.push(m.text()));
    await p.goto("file://" + arquivo);
    await p.waitForFunction(() => window.pronto === true, null, { timeout: 30000 });
    const foto = (n) => p.screenshot({ path: `${saida}/${nome}_${n}.png` });
    await p.waitForTimeout(800);
    await foto("01_exploracao");

    const lutar = async (prefixo) => {
      const tiradas = new Set();
      let acoes = 0;
      while (acoes < 80) {
        const fase = await p.evaluate(() => (jogo.batalha ? jogo.batalha.fase : "acabou"));
        if (fase === "acabou" || fase === "fim") break;
        const vez = await p.evaluate(() => jogo.batalha.atual === jogo.batalha.heroi && !!jogo.batalha.resolver);
        if (vez && fase === "menu") {
          if (!tiradas.has("mover")) { await p.waitForTimeout(200); await foto(`${prefixo}_a_sua_vez`); tiradas.add("mover"); }
          const r = await jogarTurno(p);
          acoes++;
          if (r.startsWith("atacou") && !tiradas.has(r)) { await p.waitForTimeout(r.includes("sol") ? 450 : 260); await foto(`${prefixo}_b_${r.replace(":", "_")}`); tiradas.add(r); }
        } else if (fase === "inimigo" && !tiradas.has("inimigo")) {
          await p.waitForTimeout(900); await foto(`${prefixo}_c_turno_inimigo`); tiradas.add("inimigo");
        }
        const extra = await p.evaluate(() => jogo.batalha && jogo.batalha.aviso && jogo.batalha.aviso.texto === "Turno extra!");
        if (extra && !tiradas.has("extra")) { await foto(`${prefixo}_d_turno_extra`); tiradas.add("extra"); }
        await p.waitForTimeout(120);
      }
      await p.waitForFunction(() => jogo.batalha && jogo.batalha.banner && jogo.batalha.banner.t > 0.5, null, { timeout: 15000 }).catch(() => {});
      await foto(`${prefixo}_e_resultado`);
      await p.waitForFunction(() => !jogo.batalha, null, { timeout: 15000 });
      return acoes;
    };

    // anda até o inimigo mais próximo
    await p.evaluate(() => { window.__seguir = setInterval(() => {
      const h = jogo.heroi, e = jogo.inimigosMapa[0], dx = e.x - h.x, dy = e.y - h.y, d = Math.hypot(dx, dy);
      window.__entrada = jogo.batalha ? { x: 0, y: 0, forca: 0 } : { x: dx / d, y: dy / d, forca: 1 };
    }, 30); });
    await p.waitForFunction(() => jogo.batalha && jogo.batalha.fase === "menu", null, { timeout: 20000 });
    await p.evaluate(() => { clearInterval(window.__seguir); window.__entrada = { x: 0, y: 0, forca: 0 }; });
    const a1 = await lutar("02");
    await p.waitForTimeout(400);
    await foto("03_de_volta");

    let a2 = 0;
    if (nome === "paisagem") {
      await p.evaluate(() => { jogo.heroi.imune = 0; jogo.heroi.vida = jogo.heroi.vidaMax; jogo.heroi.mp = jogo.heroi.mpMax; jogo.encontroChefe(); });
      await p.waitForFunction(() => jogo.batalha && jogo.batalha.fase === "menu", null, { timeout: 20000 });
      a2 = await lutar("04_chefe");
    }
    console.log(nome, "ações:", a1, a2, "erros:", erros.length ? erros : "nenhum");
    await ctx.close();
  }
  await nav.close();
})();
