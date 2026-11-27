# Ilha Sombria — protótipo de RPG 2.5D com batalha por turnos

Protótipo de jogo isométrico (2.5D) em pixel art, feito em HTML + JavaScript puro (Canvas 2D, sem bibliotecas).

- **Exploração livre:** o herói anda pela ilha. Encostar num inimigo inicia a batalha.
- **Batalha por turnos:** acontece ali mesmo, no mapa. A ordem é decidida pela velocidade. No seu turno você escolhe a ação e o alvo, e depois os inimigos agem.
- **Ações:** Golpe (corre até o alvo), Kunai (à distância), Sol (dano em área, 35 de energia), Asas (cura, 30 de energia) e Defender (metade do dano e recupera energia).
- **Progressão:** XP, nível (aumenta vida e energia) e ouro.
- **Chefe:** o Serafim fica no altar ao norte e luta com dois guardiões.

Arte: **elie automata** (veja [CREDITOS.md](CREDITOS.md)).

## Como rodar no computador

A arte **não está no repositório**, porque a licença dos packs proíbe redistribuir os arquivos. Você baixa os packs uma vez e gera o atlas localmente:

1. Instale o [Python 3](https://www.python.org/downloads/) (no Windows, marque *"Add Python to PATH"*).
2. Baixe os 4 packs gratuitos da **elie automata** no itch.io e coloque os `.zip` em `jogo/packs/`:
   - Black Assassin (FREE)
   - Floating Eldritch Organism (COMPLETE FREE)
   - Demonic Gothic Seraph (COMPLETE FREE)
   - Sanctuary Seraph VFX (FREE)
3. Abra um terminal na pasta `jogo/` e rode:
   ```
   pip install pillow numpy
   python ferramentas/montar_atlas.py
   ```
4. Dê **duplo clique em `index.html`**. Não precisa de servidor.

### Controles
| | Exploração | Batalha |
|---|---|---|
| Celular | arrastar na tela (arrastar mais longe faz correr) | tocar no botão da ação e depois no inimigo |
| Computador | WASD / setas / clique · Shift corre | teclas 1–5 · Tab/setas + Enter escolhem o alvo · Esc cancela |

### Versão para celular (arquivo único)
```
python ferramentas/arquivo_unico.py
```
Gera `dist/ilha_sombria.html`, com tudo dentro de um arquivo só (o Android não deixa o navegador ler arquivos vizinhos). Pode mandar para quem for testar, mas **não publique** esse arquivo, porque ele contém a arte.

## Estrutura
```
jogo/
├── index.html            página do jogo
├── js/
│   ├── base.js           carregamento, sprites, partículas, tarefas (async/await)
│   ├── mapa.js           chão isométrico, pilares/pedras, altar
│   ├── exploracao.js     herói e inimigos no mapa, encontros
│   ├── batalha.js        batalha por turnos (ações, IA, dano, vitória/derrota)
│   ├── hud.js            interface: painel do herói, ordem dos turnos, botões
│   └── principal.js      laço do jogo, câmera, toque/mouse/teclado
├── ferramentas/
│   ├── montar_atlas.py   packs -> atlas/ (webp + metadados)
│   ├── arquivo_unico.py  gera dist/ilha_sombria.html
│   └── teste.js          teste automático com Playwright (prints de uma batalha)
├── packs/                (você coloca os .zip aqui — ignorado pelo git)
└── atlas/                (gerado — ignorado pelo git)
```

## Onde mexer
- **Atributos dos inimigos** (vida, dano, velocidade, XP): `MODELOS_INIMIGO` em `js/batalha.js`
- **Habilidades do herói** (nome, custo): `HABILIDADES` em `js/batalha.js`; o efeito de cada uma fica em `executarAcaoHeroi`
- **Velocidade das animações:** `FPS` em `js/base.js`
- **Mapa:** `gerarChao` e `gerarAderecos` em `js/mapa.js`. O cenário é provisório, feito por código; o ideal é trocar por um pack de tiles isométricos.
