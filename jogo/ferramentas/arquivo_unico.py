"""
Gera dist/brasoes_da_arena.html: o jogo inteiro (código + arte) em UM arquivo.
Serve para abrir no celular (o Android não deixa o navegador ler arquivos vizinhos).

Uso (na pasta jogo/, depois de montar o atlas):  python ferramentas/arquivo_unico.py

Atenção: o arquivo gerado contém a arte dos packs. Pode usar e mandar para quem for testar,
mas NÃO publique no GitHub nem como download avulso (licença da elie automata).
"""
import base64
import json
import os
import re

AQUI = os.path.dirname(os.path.abspath(__file__))
JOGO = os.path.dirname(AQUI)
ATLAS = os.path.join(JOGO, "atlas")
SAIDA = os.path.join(JOGO, "dist", "brasoes_da_arena.html")


def ler(*p):
    with open(os.path.join(JOGO, *p), encoding="utf-8") as f:
        return f.read()


def main():
    html = ler("index.html")
    # metadados: executa os .js do atlas como JSON (formato conhecido)
    meta = {}
    for f in sorted(os.listdir(ATLAS)):
        if f.endswith(".js"):
            m = re.search(r'ATLAS_META\[("[^"]+")\] = (.*);\s*$', ler("atlas", f), re.S)
            meta[json.loads(m.group(1))] = json.loads(m.group(2))
    arquivos = {}
    for f in sorted(os.listdir(ATLAS)):
        if f.endswith((".webp", ".png")):
            mime = "image/webp" if f.endswith(".webp") else "image/png"
            with open(os.path.join(ATLAS, f), "rb") as arq:
                arquivos[f] = f"data:{mime};base64," + base64.b64encode(arq.read()).decode()
    embutido = "<script>window.ATLAS_EMBUTIDO = " + json.dumps({"arquivos": arquivos, "meta": meta}, separators=(",", ":")) + ";</script>"

    html = re.sub(r'<script src="atlas/[^"]+"></script>\n?', "", html)
    html = re.sub(r'<script src="(js/[^"]+)"></script>', lambda m: "<script>\n" + ler(m.group(1)) + "\n</script>", html)
    html = html.replace('<canvas id="tela"></canvas>', '<canvas id="tela"></canvas>\n' + embutido)
    os.makedirs(os.path.dirname(SAIDA), exist_ok=True)
    with open(SAIDA, "w", encoding="utf-8") as f:
        f.write(html)
    print(f"Gerado: {SAIDA} ({os.path.getsize(SAIDA) // 1024} KB)")


if __name__ == "__main__":
    main()
