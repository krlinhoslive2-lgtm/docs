// Teste automático (Playwright): abre o jogo como celular, provoca uma batalha e tira prints.
// Uso (na pasta jogo/):  node ferramentas/teste.js [saida] [arquivo.html]
const { chromium, devices } = require("playwright");
const path = require("path");
const fs = require("fs");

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

    // anda até o inimigo mais próximo para provocar o encontro
    await p.evaluate(() => { window.__seguir = setInterval(() => {
      const h = jogo.heroi, e = jogo.inimigosMapa[0], dx = e.x - h.x, dy = e.y - h.y, d = Math.hypot(dx, dy);
      window.__entrada = jogo.batalha ? { x: 0, y: 0, forca: 0 } : { x: dx / d, y: dy / d, forca: 1 };
    }, 30); });
    await p.waitForFunction(() => jogo.batalha && jogo.batalha.fase === "escolher", null, { timeout: 20000 });
    await p.evaluate(() => { clearInterval(window.__seguir); window.__entrada = { x: 0, y: 0, forca: 0 }; });
    await p.waitForTimeout(300);
    await foto("02_sua_vez");

    // joga até acabar: golpe no 1º turno, sol no 2º, depois golpe/kunai
    let turno = 0, fotosAtaque = 0;
    while (true) {
      const estado = await p.evaluate(() => jogo.batalha ? jogo.batalha.fase : "fim");
      if (estado === "fim") break;
      if (estado === "escolher") {
        const acao = turno === 1 ? "sol" : turno % 2 ? "kunai" : "golpe";
        await p.evaluate((a) => jogo.escolherAcao(a), acao);
        await p.waitForTimeout(150);
        const fase = await p.evaluate(() => jogo.batalha && jogo.batalha.fase);
        if (fase === "alvo") {
          if (turno === 0) await foto("03_escolher_alvo");
          await p.evaluate(() => jogo.escolherAlvo(jogo.batalha.inimigos.find((e) => !e.morto)));
        }
        turno++;
        if (fotosAtaque < 2) { await p.waitForTimeout(acao === "golpe" ? 520 : 450); await foto(`04_ataque_${acao}`); fotosAtaque++; }
      }
      if (estado === "inimigo" && fotosAtaque === 2) { await p.waitForTimeout(800); await foto("05_turno_inimigo"); fotosAtaque++; }
      await p.waitForTimeout(100);
      if (turno > 40) break;
    }
    await p.waitForFunction(() => jogo.batalha && jogo.batalha.banner && jogo.batalha.banner.t > 0.5, null, { timeout: 10000 }).catch(() => {});
    await foto("06_resultado");
    await p.waitForFunction(() => !jogo.batalha, null, { timeout: 10000 });
    await p.waitForTimeout(500);
    await foto("07_de_volta");

    if (nome === "paisagem") {  // luta contra o chefe
      await p.evaluate(() => { jogo.heroi.imune = 0; jogo.encontroChefe(); });
      await p.waitForFunction(() => jogo.batalha && jogo.batalha.fase === "escolher", null, { timeout: 20000 });
      await foto("08_chefe");
      await p.evaluate(() => jogo.escolherAcao("defender"));
      await p.waitForFunction(() => jogo.batalha && jogo.batalha.fase === "inimigo" && jogo.batalha.atual.tipo === "serafim", null, { timeout: 20000 }).catch(() => {});
      await p.waitForTimeout(900);
      await foto("09_chefe_ataca");
    }
    console.log(nome, "turnos:", turno, "erros:", erros.length ? erros : "nenhum");
    await ctx.close();
  }
  await nav.close();
})();
