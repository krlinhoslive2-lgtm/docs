"""
Monta os atlas (folhas de sprites) do jogo a partir dos packs da elie automata.

Como usar:
  1. Baixe os packs no itch.io (elie automata) e coloque os .zip (ou as pastas
     já extraídas) dentro de  jogo/packs/
       - Black-Assassin-FREE
       - floating-eldritch-organism-COMPLETE-FREE
       - demonic-gothic-seraph-COMPLETE-FREE
       - sanctuary-seraph-VFX-FREE
  2. Na pasta jogo/, rode:
       pip install pillow numpy
       python ferramentas/montar_atlas.py
  3. Abra jogo/index.html no navegador.

Saída em jogo/atlas/: páginas .webp (sem perdas) + metadados em .js.
Cada quadro é recortado no próprio conteúdo; os metadados guardam onde ele estava no
quadro original de 256x256, para o jogo alinhar tudo pela âncora (os pés).

Os packs e o atlas NÃO vão para o GitHub: a licença proíbe redistribuir os arquivos.
"""
import glob
import json
import os
import shutil
import sys
import tempfile
import zipfile

import numpy as np
from PIL import Image

AQUI = os.path.dirname(os.path.abspath(__file__))
JOGO = os.path.dirname(AQUI)
PACKS = sys.argv[1] if len(sys.argv) > 1 else os.path.join(JOGO, "packs")
SAIDA = sys.argv[2] if len(sys.argv) > 2 else os.path.join(JOGO, "atlas")
PAGINA = 2048

# Cada personagem: uma pasta "marcadora" que identifica o pack, onde ficam as animações,
# quais animações usar (nome no jogo -> pasta no pack) e a âncora (pés) no quadro 256x256.
PERSONAGENS = {
    "assassino": {
        "marca": "animations/dagger-slash",
        "anims": {"idle": "idle", "andar": "walk", "correr": "run", "golpe": "dagger-slash", "arremesso": "throw"},
        "ancora": [127, 210],
    },
    "organismo": {
        "marca": "Animations/Void_Beam",
        "anims": {"idle": "Floating_Idle", "andar": "Floating_Movement", "raio": "Void_Beam", "morte": "Death"},
        "ancora": [125, 196],
    },
    "serafim": {
        "marca": "Animations/Crimson_Impale",
        "anims": {"idle": "Idle", "empalar": "Crimson_Impale", "consagracao": "Infernal_Consecration"},
        "ancora": [124, 189],
    },
    "vfx": {
        "marca": "VFX/Solar_Judgment_Sigil",
        "anims": {"sigilo": "Solar_Judgment_Sigil", "asas": "Golden_Wing_Burst", "halo": "Radiant_Halo_Pulse"},
        "ancora": [128, 128],
    },
}


def preparar_packs(pasta):
    """Extrai os .zip encontrados para uma pasta temporária e devolve as pastas a procurar."""
    raizes = [pasta]
    tmp = None
    zips = glob.glob(os.path.join(pasta, "**", "*.zip"), recursive=True)
    if zips:
        tmp = tempfile.mkdtemp(prefix="packs_")
        for z in zips:
            destino = os.path.join(tmp, os.path.splitext(os.path.basename(z))[0])
            with zipfile.ZipFile(z) as arq:
                for membro in arq.namelist():  # proteção contra caminhos maliciosos no zip
                    alvo = os.path.realpath(os.path.join(destino, membro))
                    if not alvo.startswith(os.path.realpath(destino) + os.sep) and alvo != os.path.realpath(destino):
                        raise SystemExit(f"Caminho suspeito dentro de {z}: {membro}")
                arq.extractall(destino)
        raizes.append(tmp)
    return raizes, tmp


def achar_raiz(raizes, marca):
    for r in raizes:
        for d in glob.glob(os.path.join(r, "**", marca), recursive=True):
            if os.path.isdir(d):
                return os.path.dirname(d)  # pasta "animations"/"Animations"/"VFX"
    return None


def recortar(caminho):
    im = Image.open(caminho).convert("RGBA")
    a = np.array(im)
    ys, xs = np.where(a[:, :, 3] > 0)
    if len(xs) == 0:
        return None, (0, 0)
    x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
    return im.crop((x0, y0, x1, y1)), (int(x0), int(y0))


def montar(nome, cfg, raiz_anims):
    quadros = []
    meta = {"ancora": cfg["ancora"], "anims": {}}
    for anim, pasta in cfg["anims"].items():
        meta["anims"][anim] = {}
        for d in sorted(glob.glob(os.path.join(raiz_anims, pasta, "*"))):
            if not os.path.isdir(d):
                continue
            direcao = os.path.basename(d)
            fs = sorted(glob.glob(os.path.join(d, "*.png")))
            meta["anims"][anim][direcao] = [None] * len(fs)
            for i, f in enumerate(fs):
                im, (ox, oy) = recortar(f)
                quadros.append((anim, direcao, i, im, ox, oy))

    ordem = sorted(range(len(quadros)), key=lambda i: -(quadros[i][3].height if quadros[i][3] else 0))
    paginas = []
    estado = {"x": 0, "y": 0, "alt": 0}

    def nova_pagina():
        paginas.append(Image.new("RGBA", (PAGINA, PAGINA), (0, 0, 0, 0)))
        estado.update(x=0, y=0, alt=0)

    nova_pagina()
    for i in ordem:
        anim, direcao, idx, im, ox, oy = quadros[i]
        if im is None:
            meta["anims"][anim][direcao][idx] = [0, 0, 0, 0, 0, 0, 0]
            continue
        w, h = im.size
        if estado["x"] + w > PAGINA:
            estado.update(x=0, y=estado["y"] + estado["alt"] + 1, alt=0)
        if estado["y"] + h > PAGINA:
            nova_pagina()
        paginas[-1].paste(im, (estado["x"], estado["y"]))
        meta["anims"][anim][direcao][idx] = [len(paginas) - 1, estado["x"], estado["y"], w, h, ox, oy]
        estado["x"] += w + 1
        estado["alt"] = max(estado["alt"], h)

    meta["paginas"] = []
    for n, p in enumerate(paginas):
        p = p.crop((0, 0, PAGINA, p.getbbox()[3]))
        arq = f"{nome}_{n}.webp"
        p.save(os.path.join(SAIDA, arq), "WEBP", lossless=True, quality=100, method=6)
        meta["paginas"].append(arq)
        print(f"  {arq}  {p.size[0]}x{p.size[1]}  {os.path.getsize(os.path.join(SAIDA, arq)) // 1024} KB")
    with open(os.path.join(SAIDA, nome + ".js"), "w", encoding="utf-8") as f:
        f.write("window.ATLAS_META = window.ATLAS_META || {};\n")
        f.write(f"ATLAS_META[{json.dumps(nome)}] = {json.dumps(meta, separators=(',', ':'))};\n")


def main():
    os.makedirs(SAIDA, exist_ok=True)
    raizes, tmp = preparar_packs(PACKS)
    try:
        faltando = []
        for nome, cfg in PERSONAGENS.items():
            raiz = achar_raiz(raizes, cfg["marca"])
            if not raiz:
                faltando.append(nome)
                continue
            print(f"{nome}: {raiz}")
            montar(nome, cfg, raiz)

        # extras do pack do assassino: sombra, kunai e retratos
        raiz_ass = achar_raiz(raizes, PERSONAGENS["assassino"]["marca"])
        if raiz_ass:
            pack = os.path.dirname(raiz_ass)
            for a, b in [("support/character_shadow_x1.png", "sombra.png"), ("support/kunai_black_medieval_x1.png", "kunai.png")]:
                Image.open(os.path.join(pack, a)).save(os.path.join(SAIDA, b))
            for a, b in [("portraits/01-neutral.png", "retrato.webp"), ("portraits/08-injured.png", "retrato_ferido.webp")]:
                im = Image.open(os.path.join(pack, a)).convert("RGBA")
                im.resize((im.width // 2, im.height // 2), Image.NEAREST).save(os.path.join(SAIDA, b), "WEBP", lossless=True)
        if faltando:
            print("\nATENÇÃO: não encontrei os packs de:", ", ".join(faltando))
            print("Coloque os .zip ou as pastas extraídas em", PACKS)
            sys.exit(1)
        print("\nPronto! Abra jogo/index.html no navegador.")
    finally:
        if tmp:
            shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
