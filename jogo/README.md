# Brasões da Arena

RPG tático 2.5D em pixel art, com batalhas por turnos numa grade isométrica. Feito em HTML + JavaScript puro (Canvas 2D, sem bibliotecas). A ideia é crescer para um jogo de **coleção de heróis (gacha) + arena + turnos**, com tema medieval sombrio.

Arte: **elie automata** (veja [CREDITOS.md](CREDITOS.md)). Design e planos: [DESIGN.md](DESIGN.md).

## Como funciona hoje
- **Exploração livre:** o herói anda pela ilha. Encostar num inimigo inicia a batalha.
- **Batalha tática:** a área ao redor vira uma **arena de 9×9 casas** no próprio mapa. Pilares e pedras são **obstáculos**: bloqueiam a passagem e a linha de visão.
- **Turnos por velocidade (tempo de carga):** a cada instante, todos somam a sua velocidade. Quem chega a 100 age. Quem é bem mais rápido **joga mais de um turno** antes do adversário. A linha do tempo no topo mostra os próximos 8 turnos; "+1" marca um turno seguido.
- **No seu turno: mover E agir**, em qualquer ordem:
  - **Mover:** casas azuis (alcance de 4).
  - **Golpe:** alcance 1, inclui as diagonais.
  - **Kunai:** alcance de 2 a 4, precisa de linha de visão.
  - **Sol:** área 3×3 a até 4 casas (35 de energia).
  - **Asas:** cura (30 de energia).
  - **Defender:** metade do dano até o próximo turno e +15 de energia.
  - **Fim:** encerra o turno.
- **Agir menos faz voltar mais cedo:** mover e agir custa 100 de carga; só um dos dois, 80; nenhum, 60.
- **Direção importa:** as setinhas no chão mostram para onde cada um olha. Atacar pelas **costas** dá +50% de dano; pelo **flanco**, +25%. Os inimigos também tentam fazer isso.
- **Progressão:** XP, nível (+vida, +energia, +velocidade) e ouro.
- **Chefe:** o Serafim fica no altar ao norte e luta com dois guardiões. Tem um ataque em área de 5×5 (Consagração Infernal).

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
| Celular | arrastar na tela (arrastar mais longe faz correr) | tocar no botão da ação e depois na casa |
| Computador | WASD / setas / clique · Shift corre | clique nas casas · teclas 1–7 para as ações · Esc cancela · passar o mouse mostra caminho, área e dados das unidades |

### Versão para celular (arquivo único)
```
python ferramentas/arquivo_unico.py
```
Gera `dist/brasoes_da_arena.html`, com tudo dentro de um arquivo só (o Android não deixa o navegador ler arquivos vizinhos). Pode mandar para quem for testar, mas **não publique** esse arquivo, porque ele contém a arte.

## Estrutura
```
jogo/
├── index.html            página do jogo
├── js/
│   ├── base.js           nome do jogo, carregamento, sprites, partículas, tarefas (async/await)
│   ├── mapa.js           chão isométrico, obstáculos (pilares/pedras), altar
│   ├── exploracao.js     herói e inimigos no mapa, encontros
│   ├── batalha.js        batalha tática: grade, tempo de carga, ações, IA, dano, vitória/derrota
│   ├── hud.js            interface: painel do herói, linha do tempo, botões
│   └── principal.js      laço do jogo, câmera, toque/mouse/teclado
├── ferramentas/
│   ├── montar_atlas.py   packs -> atlas/ (webp + metadados)
│   ├── arquivo_unico.py  gera dist/brasoes_da_arena.html
│   └── teste.js          teste automático com Playwright (joga batalhas e tira prints)
├── packs/                (você coloca os .zip aqui — ignorado pelo git)
└── atlas/                (gerado — ignorado pelo git)
```

## Onde mexer
- **Inimigos** (vida, velocidade, movimento, dano, alcance, XP): `MODELOS_INIMIGO` em `js/batalha.js`
- **Habilidades** (alcance, área, custo, dano): `HABILIDADES` em `js/batalha.js`; o efeito de cada uma fica em `executarAcaoHeroi`
- **Tamanho da arena e regra de turnos:** `ARENA_TAM` e `CT_MAX` em `js/batalha.js`
- **Herói** (vida, energia, velocidade): `heroi` em `js/exploracao.js`
- **Obstáculos:** `gerarAderecos` em `js/mapa.js`
- **Velocidade das animações:** `FPS` em `js/base.js`

## Próximos passos (ideias)
- Mais heróis jogáveis e um grupo de até 3 na arena (a batalha já suporta vários por lado)
- Sistema de invocação (gacha) com raridades e brasões dos heróis
- Arenas desenhadas à mão (como salões góticos com vitrais) usando um pack de tiles isométricos
