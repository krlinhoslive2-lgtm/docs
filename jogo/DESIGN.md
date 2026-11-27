# Brasões da Arena — Documento de Design (v0.1)

> Proposta inicial para discutir e ajustar. Os números são ponto de partida para balancear depois.

## 1. Ciclo principal

```
 PVE (campanha na arena tática)
   │  XP da conta, XP dos heróis, ouro, materiais, EQUIPAMENTOS (% de drop)
   ▼
 CIDADE (construir e evoluir prédios)
   ├─ Altar de Invocação ──► novos heróis (gacha)
   ├─ Forja ──────────────► melhorar equipamentos
   ├─ Academia ───────────► TECNOLOGIA (PV, ATK, DEF, VEL… para todos os heróis)
   └─ Produção ───────────► recursos para construir
   ▼
 ARENA PVP 3x3 (primeiro contra times salvos; depois em tempo real)
```

**Regra central:** o **nível da conta** é o teto do nível dos heróis e o que libera os prédios da cidade. Jogar PVE é a forma principal de subir o nível da conta.

## 2. Nível da conta (Brasão)
- Vai do nível 1 ao **60** na primeira versão.
- Ganha XP em: estágios de PVE (principal), missões diárias e construções concluídas.
- **Nível máximo de cada herói = nível da conta.**
- Cada nível libera algo novo (veja a tabela da cidade) e dá uma recompensa pequena (diamantes e ouro).

XP para o próximo nível: `100 × nível^1.5` (nível 1→2 = 100 · 10→11 ≈ 3.160 · 30→31 ≈ 16.400).

## 3. Cidade

### Como construir
1. A cidade é um **mapa isométrico com lotes fixos**: cada prédio tem o seu lugar, como no Legend Online. É mais simples de equilibrar e de desenhar.
2. **Lote bloqueado:** aparece com cadeado e mostra "Libera no nível X da conta".
3. **Lote liberado:** ao tocar, aparece o card com custo, tempo e o que o prédio faz. O botão **Construir** desconta os recursos.
4. **Em construção:** toca a animação de obra do pack, com uma barra de tempo por cima. O tempo é **real**, conta com o jogo fechado (guardamos o horário de término).
5. **Concluído:** animação de conclusão, +XP da conta e o prédio passa a funcionar.
6. **Evoluir:** cada prédio tem níveis 1 a 10. Nenhum prédio pode passar do nível do **Castelo**.
7. **Fila de obras:** 1 construtor no início; o 2º construtor é liberado no nível 20 da conta.
8. **Acelerar:** itens de "Pergaminho de Pressa" (−5 min, −1 h), ganhos no PVE. Sem dinheiro real nesta fase.

**Custo e tempo por nível:** `custo = base × 1,6^(n−1)` e `tempo = base × 1,5^(n−1)`
(ex.: Forja nível 1 = 300 ouro / 1 min → nível 5 ≈ 1.966 ouro / 5 min → nível 10 ≈ 20.600 ouro / 38 min).

### Prédios (12 no total; 8 na primeira versão)

| # | Prédio | Libera no nível da conta | Função | 1ª versão |
|---|---|---|---|---|
| 1 | **Castelo do Brasão** | 1 | Centro da cidade. O nível dele limita o nível dos outros prédios | ✅ |
| 2 | **Salão dos Heróis** | 1 | Lista de heróis, montar o time de 3, subir de nível, equipar | ✅ |
| 3 | **Altar de Invocação** | 2 | Gacha: invocar heróis com diamantes | ✅ |
| 4 | **Armazém** | 3 | Aumenta o limite de recursos guardados | ✅ |
| 5 | **Serraria** | 3 | Produz madeira por hora | ✅ |
| 6 | **Mina** | 4 | Produz pedra/ferro por hora | ✅ |
| 7 | **Forja** | 5 | Melhorar (+1…+10), desmontar e fundir equipamentos | ✅ |
| 8 | **Academia** | 8 | Tecnologia: pesquisas de PV, ATK, DEF, VEL e Crítico para todos os heróis | ✅ |
| 9 | **Mercado** | 10 | Loja diária (trocar ouro e materiais) | — |
| 10 | **Taverna** | 12 | Missões diárias e expedições (heróis ociosos trazem recursos) | — |
| 11 | **Arena** | 15 | PVP 3x3 e ranking semanal | — |
| 12 | **Torre de Vigia** | 20 | Eventos de invasão (PVE especial com drops raros) | — |

**Recursos:**
- **Ouro:** construir, pesquisar e melhorar.
- **Madeira** e **Pedra:** construir.
- **Diamantes:** invocar heróis. Vêm de níveis da conta, chefes e missões, ou de compra.
- **Essência:** pesquisar e melhorar equipamentos. Vem de desmontar equipamentos.

### O que o pack de prédios precisa ter
Para cada um dos 12 prédios, o ideal é:
- lote vazio, que pode ser o mesmo para todos;
- **animação de obra** (andaimes);
- prédio pronto, de preferência com **2 ou 3 aparências por nível** (nível 1–3, 4–7, 8–10);
- opcional: animação "funcionando" (fumaça da forja, brilho do altar).

Se o pack tiver menos prédios, juntamos funções (ex.: Armazém dentro do Castelo; Serraria + Mina = "Oficina").

## 4. Heróis e Gacha
- **Raridades:** R · SR · SSR (e talvez UR depois).
- **Chances do Altar:** R 70% · SR 25% · SSR 5%. **Garantia (pity):** 1 SSR a cada 60 invocações sem SSR.
- **Herói repetido** vira **fragmentos** que sobem **estrelas** (★1→★5, +atributos).
- Cada herói tem: classe (Assassino, Guardião, Mago, Suporte…), atributos base, 2 a 3 habilidades e **brasão** próprio (ícone de coleção).
- **As chances ficam sempre visíveis no Altar.**

### Monetização (decidido: diamantes grátis ou pagos)
- **Diamantes** são a moeda do gacha. Dá para ganhar jogando (níveis da conta, chefes, missões, arena) ou comprar.
- **Pacotes sugeridos:** pacotes de diamantes, **passe mensal** (diamantes por dia durante 30 dias), **passe de temporada** (trilha grátis + trilha paga) e pacotes de "primeira compra".
- **O que pode ser vendido sem estragar a arena:** diamantes, aparências (skins e brasões), aceleração de obras. Evitar vender equipamento lendário direto.
- **Pagamento:** em app de celular, a Google Play e a App Store exigem o sistema de cobrança delas para itens digitais (comissão de 15–30%). No navegador, usar um processador como Stripe ou Mercado Pago.

### Pontos legais e de loja (verificar com um advogado antes de lançar)
- **Brasil — ECA Digital (Lei 15.211/2025):** proíbe "caixas de recompensa" (loot boxes) em jogos destinados a crianças e adolescentes ou com acesso provável por eles. Na prática, o gacha pago exige **classificação 18+** e verificação de idade, ou um modelo **sem sorteio pago** para menores (ex.: invocação paga só com resultado conhecido).
- **Google Play e App Store:** obrigam a **mostrar as chances** de cada item antes da compra.
- **Outros países** (Bélgica, Holanda, China, Japão…) têm regras próprias sobre loot boxes. Lançar primeiro só no Brasil simplifica.
- **Termos de uso, política de privacidade e LGPD** são necessários quando houver contas e pagamentos.
- **Arte:** as licenças da elie automata permitem uso comercial, com crédito obrigatório. Conferir cada pack novo antes de usar.

## 5. PVE e equipamentos
- **Campanha:** capítulos de 10 estágios (o 10º é chefe), cada um numa arena tática. Até 3 estrelas por estágio (vencer · sem perder herói · em até N turnos).
- **Recompensas:** XP da conta, XP dos heróis, ouro, materiais e **chance de equipamento**.
- **Chance de equipamento:** 25% por estágio normal, 100% no chefe.
- **Raridade do item que cai:**

| Comum | Raro | Épico | Lendário |
|---|---|---|---|
| 60% | 28% | 10% | 2% |

- **Itens exclusivos:** cada chefe tem um **conjunto próprio** (ex.: "Conjunto do Serafim"), que só cai dele. Usar 2 ou 4 peças dá um bônus de conjunto.
- **Espaços por herói:** Arma · Armadura · Elmo · Amuleto.

## 6. Tecnologia (Academia)
São melhorias permanentes, válidas para **todos** os heróis. É a "base" para competir na arena.

| Pesquisa | Por nível | Nível máx. |
|---|---|---|
| Vigor (PV) | +3% | 20 |
| Fúria (ATK) | +3% | 20 |
| Couraça (DEF) | +3% | 20 |
| Agilidade (VEL) | +1 VEL a cada 4 níveis | 20 |
| Precisão (Crítico) | +1% de chance | 10 |

- O nível máximo de cada pesquisa depende do nível da Academia (Academia nível 5 → pesquisas até o nível 10).
- O custo é ouro + essência, com tempo real, usando a mesma fila de obras ou uma fila própria de pesquisa.

## 7. Arena PVP
1. **Primeira fase (assíncrona):** você enfrenta o **time salvo** de outro jogador, controlado pela IA. Não precisa de servidor em tempo real. Ranking semanal.
2. **Segunda fase (tempo real, J×J):** os dois jogadores jogam ao vivo, com turnos de tempo limitado. Exige **servidor** (Node.js + WebSocket) que valide as jogadas, para evitar trapaça.

**Para isso funcionar mais tarde,** a lógica da batalha deve ficar separada do desenho na tela, para poder rodar igual no servidor. Isso será feito aos poucos.

## 8. Ordem de desenvolvimento sugerida
1. **Salvar o jogo** (no navegador; servidor mais tarde) e **nível da conta**.
2. **Tela da cidade** com os 8 prédios da 1ª versão, construção com tempo real e as animações do pack.
3. **Vários heróis:** grupo de 3 na arena tática, Salão dos Heróis e nível limitado pela conta.
4. **Campanha PVE** (capítulo 1) com drops e equipamentos; Forja.
5. **Altar de Invocação** (gacha) e **Academia** (tecnologia).
6. **Arena assíncrona** → depois **tempo real** com servidor.

## 9. Pendências (decidir com o time)
- [ ] Lista final de prédios conforme o que existe no pack de construção
- [ ] Heróis da primeira versão (dos packs gratuitos enviados) e a classe de cada um
- [ ] Nome dos recursos
- [x] Monetização: diamantes grátis ou pagos (veja a seção 4)
- [ ] Classificação etária e modelo do gacha para menores (ECA Digital)
