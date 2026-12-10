# Achilles — Guia do Projeto (para o Claude e para o Tiago)

> **Este é o arquivo-mestre.** Se você abrir o projeto em outra máquina ou em outro login do Claude,
> comece lendo aqui. Ele explica o que é o app, como está organizado, como rodar/publicar e o que
> já foi feito / o que falta.

## O que é
Webapp (PWA) responsivo, **mobile-first**, para controle de musculação de **duas pessoas sem login**
(Tiago e esposa). Hospedado no **GitHub Pages**. Sem backend e **sem build** — HTML + CSS + JavaScript
vanilla (ES modules). O app é **movido por JSON**: treinos e exercícios são arquivos em `data/`, então
**criar/editar treino = editar JSON** (o código não muda).

## Princípios de arquitetura (importante manter)
- **Sem etapa de build.** Nada de bundler/npm. O Pages serve os arquivos direto e qualquer arquivo é
  editável pelo Claude sem pipeline. Não introduza um passo de build sem necessidade real.
- **Dados separados do código.** Conteúdo em `data/*.json` (versionado no git, editável pelo Claude).
  Uso/histórico em `localStorage` (por usuário), com backup export/import.
- **`js/store.js` é a única camada de armazenamento.** Para trocar por sync em nuvem (ex.: git/token)
  no futuro, reimplemente só esse módulo.

## Mapa de arquivos
```
index.html            Shell (header, view, tabbar) + registro do service worker
manifest.json         PWA
service-worker.js     Offline (cache-first no app, network-first em data/). Bump VERSION ao mudar o app.
assets/css/styles.css Tema escuro, mobile-first, safe-area (notch)
assets/icons/         icon.svg + PNGs (gerados por scratchpad/gen_icons.py)
js/
  app.js         Init, roteador (hash), telas Home / Seleção de usuário / Config+Backup
  data.js        Carrega os JSON de data/
  store.js       localStorage + export/import de backup (única camada de dados)
  cloud.js       Só no artefato do Claude: espelha o store no banco e grava as pastas no app do Mac
  ui.js          Helpers de DOM, modal, toast, som/vibração, formatação
  workout.js     MODO TREINO: séries, check, timers, instruções, cancelar, substituir/±exercício, finalizar
  recommend.js   "Treino do dia": pergunta tempo + modalidade e sugere o treino (histórico + objetivos)
  session-edit.js Registrar um treino já feito e editar/excluir sessões do histórico
  perfil.js       Aba Perfil (dados editáveis do usuário) + questionário de objetivo (override no localStorage)
  history.js     Histórico, recordes (PR), gráficos SVG, progresso por exercício
  plans.js       Lista/detalhe de planos + montador de treinos personalizados
  progression.js Sugestão de sobrecarga progressiva + CARGA INICIAL em kg (peso corporal × fator)
  motivation.js  Dicas práticas (técnicas/médicas/psicológicas), streak, volume semanal
  hr.js          Frequência cardíaca: FCmáx (Tanaka), Karvonen, faixas-alvo por exercício (Apple Watch)
  metrics.js     Calorias estimadas (METs) e leitura didática do volume levantado
tools/
  skeleton.py            Esqueleto do boneco com VALIDAÇÃO ANATÔMICA (recusa joelho/cotovelo impossível)
  draw.py                Primitivas SVG (corpo, halteres, banco, máquina, bike, boneco...)
  gen_exercise_svgs.py   Gera assets/exercises/*.svg a partir da tabela de poses (offline, não é build)
  sync_registros.py      Sync diário 22h (tarefa agendada, Haiku): banco do artefato → Backups/atual/ (ver docs/SYNC.md)
data/
  exercises.json      Biblioteca (instruções didáticas PT-BR)
  equipment.json      Equipamentos reais (Academia Euroville + pista na rua + bike em casa)
  perfis.json         Perfil de TREINO por usuário (objetivo, foco, duração, considerações) — NÃO clínico
  users.json          Tiago + Elisa
  plans/index.json    Lista de planos a carregar (adicione novos aqui!)
  plans/*.json        Planos de treino
docs/
  SCHEMA.md               Contrato de todos os JSON
  PROMPT-CRIAR-TREINOS.md Como montar o Projeto no Claude.ai que gera treinos no formato do app
```

## Ilustrações dos exercícios (importante)
As ilustrações **não são desenhadas à mão**: são geradas por `tools/gen_exercise_svgs.py`. O boneco
é um **esqueleto 3D** (`tools/skeleton.py`): cada segmento tem ângulo sagital (0 = baixo, 90 = frente)
e abertura lateral, e o script **falha** se a articulação dobrar para um lado impossível (joelho
0°–155°, cotovelo até 158°, tornozelo 37°–143°). O gerador também recusa pose que **atravessa o chão**
e confere `touch` (pontos que precisam encostar no chão) e `fixed` (pontos que não saem do lugar).
Padrão visual (manter igual em todas):
- Cada linha é uma **vista** com o nome no canto: `side` (lateral), `front` (de frente) ou `top` (de cima).
  Use 2ª vista só quando de lado fica ambíguo (braço abre para o lado x vai para frente).
- Quadros ① início › ② fim. O ② mostra o **fantasma** da posição ① e a **seta segue a trajetória
  real** (interpolação das poses): `trace` diz quais articulações viram seta.
- Isometria (`iso=True`): ✗ erro mais comum | ✓ posição certa, com a linha `align`.
- Poses deitadas/apoiadas usam `world=True` (ângulos de tela) para apoiar mãos e pés no chão.
```bash
python3 tools/gen_exercise_svgs.py --check   # só valida as poses
python3 tools/gen_exercise_svgs.py           # regenera os SVGs (e a lista no service-worker.js)
python3 tools/gen_exercise_svgs.py --only=prancha --out=/tmp/x   # revisar um só, fora dos assets
python3 tools/gen_exercise_svgs.py --sheet=/tmp/ilustracoes.html   # folha de contato p/ revisar
```
Ao adicionar um exercício novo, acrescente a pose em `EX` (em `gen_exercise_svgs.py`); se não houver
ilustração, o app simplesmente esconde a imagem.

## Como rodar localmente
Service worker/ES modules exigem servidor http (não abra via `file://`):
```bash
cd "$(dirname CLAUDE.md)"   # a pasta do projeto
python3 -m http.server 8000
# abra http://localhost:8000
```

## Como publicar no GitHub Pages
O usuário tem conta no GitHub, ainda **sem repositório**. Passos (ver `README.md` para detalhes):
1. `git init && git add -A && git commit -m "Achilles"` na pasta do projeto.
2. Criar repo (ex.: `gh repo create achilles --public --source=. --push`) ou pelo site e dar push.
3. GitHub → **Settings → Pages → Deploy from branch → `main` / root**.
4. Abrir `https://bitnied.github.io/Achilles/` no celular e “Adicionar à tela de início”.
5. Ao atualizar o app: **suba `APP_VERSION` e adicione uma entrada no `CHANGELOG` em `js/version.js`**
   (numeração: sobe a casa decimal, 1.9 → 1.10 → 1.11; o primeiro número só muda em reescrita grande)
   (aparece no topo da Home como "novidades") **e suba a `VERSION` em `service-worker.js`** para forçar
   o cache novo nos celulares.
6. **Push é pelo GitHub Desktop (preferência do Tiago).** O Claude deixa tudo pronto (bump de versão,
   changelog, commit em `main`) e termina dizendo "pode apertar **Push origin** no GitHub Desktop".
   Não tentar `git push` pelo sandbox nem pelo terminal: não há credencial e ele pede usuário/senha.

## Privacidade / dados de saúde (IMPORTANTE)
As fichas clínicas (pasta `Fichas Clinicas/`) contêm dados sensíveis (medicações, saúde mental,
histórico familiar). Elas estão no `.gitignore` e **nunca** devem ir para o repositório público nem
para treinos publicados. Para o app e o gerador, use apenas `data/perfis.json` (objetivo, foco,
duração, considerações de execução — sem dados clínicos). O prontuário completo do Tiago (exames,
medicamentos, metas de saúde) fica no projeto privado `../Saude/`; a pasta `Exames/` foi movida
para lá e está no `.gitignore` daqui.

**Antes de criar ou ajustar treino, plano ou perfil do Tiago, leia** `../Saude/00_estado_atual.md`,
`../Saude/perfil/05_exercicio.md` e `../Saude/ponte_achilles/LEIA-ME.md`. Use o que está lá para
decidir, mas grave em `data/perfis.json` **só a orientação de execução**, sem nome de condição,
remédio, exame, peso ou nascimento (esses entram no aparelho pelo arquivo de importação gerado em
`../Saude/ponte_achilles/`). Backups do app (`Backups/`) são a via de volta: o Saúde lê deles. Se quiser versionar a ficha, use um
repositório **privado**. Nada aqui é aconselhamento médico: recomende avaliação profissional.

## Modelo de dados
Resumo em `docs/SCHEMA.md`. Chave: exercícios têm `tipo` (`reps`/`tempo`/`peso_corporal`); planos têm
`dias[].exercicios[]`; histórico fica no `localStorage` por usuário; `esforco` por série alimenta a
progressão.

## Backup / sincronização (decisão do projeto)
Sync escolhido: **local (localStorage) + backup manual**. Atualizar o app **não apaga** o histórico
(mesma origem). Para trocar de aparelho ou deixar o Claude analisar a evolução: aba **Config → Exportar
backup** (salva um JSON — coloque na pasta do iCloud do projeto) e **Importar** no outro aparelho
(mescla sem duplicar). Botão **“Copiar histórico”** copia o JSON para colar no Claude.
Limitação assumida: os históricos dos dois celulares **não** sincronizam sozinhos entre si.

## Como criar/editar treinos (3 formas)
1. **No app**: aba Treinos → “+ Criar” (montador). Fica salvo no `localStorage` daquele aparelho.
2. **Editando JSON** em `data/plans/` e registrando o arquivo em `data/plans/index.json` (fica no git,
   vale para todos os aparelhos após deploy).
3. **Pelo Claude** (aqui ou no Projeto do Claude.ai de `docs/PROMPT-CRIAR-TREINOS.md`): peça o treino,
   salve o JSON em `data/plans/` e atualize o `index.json`.

## Estado atual (2026-12-09) — v1.22
✅ **Achilles como artefato do Claude** (https://claude.ai/artifact/CE3q4RH9sZxMSLYcUuDgP1): mesmo
código, com `js/cloud.js` espelhando o `store.js` no banco do artefato (coleção `registros`). Instalado
como app no Mac, grava `Backups/atual/` sem IA via `tools/sync_registros.py`. Tarefa das 22h (Haiku)
é reserva. Tudo em `docs/SYNC.md`. Ao mudar o app, republique os arquivos no artefato também.

## Estado anterior (2026-10-10) — v1.18
✅ **Treino do dia: "🤸 Sem aparelhos" e "📝 Livre"** (modalidades em `js/recommend.js`).
- *Sem aparelhos*: `usaSoOCorpo` filtra só `peso_corporal`/`colchonete`; o cardio vem de exercícios
  com `soSemAparelhos: true` (polichinelo, joelho alto, burpee...), que **não** entram nos treinos normais.
  Circuito de cardio limitado a 10 min por bloco. Os 17 exercícios novos têm ilustração (a flexão
  diamante reaproveita a da flexão comum via `ALIAS`).
- *Livre*: `renderLivre` (`js/session-edit.js`, rota `#/livre`) grava sessão com `itens: []` e
  `livre: {distanciaKm, energiaAtivaKcal, energiaRepousoKcal, fcMedia}`. Conta na meta semanal,
  nas kcal da Home e na tabelinha (✓); histórico mostra o resumo e edita pelo mesmo formulário.

## Estado anterior (2026-10-09) — v1.17
✅ **Tabelinha "Sua semana"** no topo do Treino do dia: seg-dom com os exercícios de musculação por
dia (🏃 = cardio), hoje destacado, total contra a meta. Dados de `semanaPorDia` em `js/motivation.js`.

## Estado anterior (2026-10-09) — v1.16
✅ **"♾️ Tempo livre"** no Treino do dia (era o chip "🎯 N exercícios"): sempre aparece; sem
`exerciciosMinDia` no perfil usa 4 como referência (`metaDoDia` em `js/recommend.js`). Só abre
pré-selecionado para quem tem a meta no perfil e está atrasado. O texto do ritmo só aparece com ele marcado.

## Estado anterior (2026-10-08) — v1.15
✅ **Variedade no Treino do dia**: `usoRecente` em `js/recommend.js` pesa os últimos 6 treinos
(último = 6 … 6º = 1) por exercício e por grupo; exercícios recentes vão para o fim da fila, grupos
menos treinados sobem (panturrilha sempre por último) e o desempate é sorteado de forma estável no dia.
O cardio também cede a vez ao que foi feito há pouco.
✅ **Meta de exercícios** (`exerciciosMinDia` no perfil, Tiago = 4; editável em Meu objetivo):
`metaExercicios` em `js/motivation.js` conta a musculação da semana contra o ritmo de
`frequenciaSemana` e dá o `alvoHoje` (mínimo..2× mínimo). O Treino do dia ganha o chip
"🎯 N exercícios" (hoje "Tempo livre"); por tempo, nunca abaixo do mínimo.

## Estado anterior (2026-10-01) — v1.14
✅ **Ilustrações refeitas** com esqueleto 3D + câmeras (lateral/frente/cima), fantasma da posição
inicial e seta na trajetória real. Corrigidas posições erradas (quadril para frente no terra romeno/
remada/kettlebell, pés flutuando em flexão/prancha, canela atravessando o chão no abdominal/ponte,
coice com perna reta). Ver seção "Ilustrações dos exercícios".

## Estado anterior (2026-09-30) — v1.13
✅ **Meta semanal no lugar de "dias seguidos"**: a Home mostra `treinos da semana / frequenciaSemana`
e "semanas na meta" (`semanasNaMeta` em `js/motivation.js`: semana seg-dom, dias distintos; a semana
em andamento só conta quando bate a meta e não quebra a sequência). `mensagemFinal` fala da meta.
Memória de carga (lembrete): o stepper de peso grava em `achilles:weights:<id>` na hora; a progressão
lê as séries concluídas do histórico (peso, reps, esforço).

## Estado anterior (2026-09-29) — v1.12
✅ **Questionário da Elisa aplicado** em `data/perfis.json` (`esposa`): recomposição (perder gordura +
ganhar massa), foco abdômen/pernas/braços, 45 min, 3x/sem, cardio bike/caminhada. Lesões (punho direito,
Aquiles esquerdo) viram `evitarExercicios` (corrida, panturrilha, escalador, flexão de braço; crunch e elevação de pernas até o core firmar) e
considerações de execução. Dados clínicos (saúde da mulher, pressão, medicação, alergia) ficam só em
`Fichas Clinicas/Ficha Elisa.md` (privado). Ela **não** usa remédio de pressão (não marcar `fcMedicacao`).
✅ **Override do perfil não esconde mais o base**: `ctx.perfil()` em `js/app.js` mescla (campos vazios/
"a definir" caem para o base; considerações, lesões e `evitarExercicios` sempre vêm de `data/`).

## Estado anterior (2026-09-08) — v1.11
✅ **Tempo e séries com uma regra só** (`js/workout.js` exporta `usaMinutos`, `seriesPadrao` e
`tempoPadrao`, e todas as telas usam elas):
- **Minutos** para cardio e qualquer bloco de 2 min ou mais; **segundos** só para isometria
  (prancha, ponte). Vale no modo treino, no "ajustar série a série", em registrar/editar treino,
  no montador (`+ Criar`), no detalhe do plano e no histórico (recordes, gráfico e registros).
- **Cardio entra como 1 bloco**, não 3 séries (registrar, montador, "+ adicionar exercício",
  substituir exercício e troca por falta de luvas). Musculação e isometria seguem em 3.
  Onde o treino é só cardio, a tela fala em "blocos" em vez de "séries".
✅ **O tempo é perguntado uma vez só**: quem escolheu no "Treino do dia" (`tempoEscolhido: true`)
vê na tela de treino apenas "Tempo de hoje: 30 min" + um botão "ajustar"; planos fixos, que não
perguntam antes, continuam com as opções na tela. No registrar treino, se tudo é cardio o campo
"Duração" some e a duração vira a soma dos blocos.
✅ **Aquecimento respeita o plano**: `obs` com "aquecimento" ignora a sugestão de progressão, então
"caminhada leve, 5 min" não vira os 28 min do último cardio de verdade.
✅ `[hidden]` agora vence os `display: flex` das classes (`assets/css/styles.css`).

## Estado anterior (2026-09-03) — v1.10
✅ **Tela de treino refeita**: peso/reps preenchidos **uma vez por exercício** (as séries viraram
bolhas de check), exercício concluído **colapsa**, dica de progressão fechável, "ajustar série a
série" só quando precisa. Sem cronômetro de sessão (o tempo é do Apple Watch) e a tela **não volta
mais ao topo** ao abrir instruções ou apagar série/exercício (`keepScroll` em `app.js` + trava de
rolagem no modal em `ui.js`).
✅ **Carga em kg de verdade**: `cargaInicial` por exercício (fração do peso corporal, ajuste por
sexo/idade, piso e teto) → a primeira sessão já vem com o peso sugerido no campo.
✅ **Cardio por batimentos**: caminhada (leve/rápida/inclinada/intervalada) para quem começa; corrida
só a partir de `nivel: intermediario`. Métrica padrão = **tempo**, distância é campo opcional.
Faixa-alvo de FC por exercício (`js/hr.js`), com aviso mais conservador para quem marca uso de
medicação que altera os batimentos (ex.: remédio de pressão; a marcação fica **só no
aparelho**, nunca em `data/`).
✅ **Preferências por usuário** (salvas no override do perfil, editáveis em Config): timer de descanso
(Tiago off / Elisa on), aviso do Apple Watch, "como foi?" por série/exercício/fim (padrão: exercício,
pré-marcado "Médio"), boneco de golpes Bob (Tiago on / Elisa off, entra rotativo no cardio e avisa
das luvas), cardio antes/depois/dias separados.
✅ **Fim do treino**: séries + **calorias estimadas** + leitura didática do peso movido; CTA claro
("✓ Concluir e voltar à Home").
✅ **Treino do dia** tem caixinhas de "incluir hoje" (boneco, corrida na rua, bike, gaiola, barra fixa,
kettlebell, TRX, abdominal) — ver `EXTRAS` em `js/recommend.js`.
✅ **Aviso das luvas** aceita "estou sem luvas" e troca o exercício por um equivalente sem acessório.
✅ **Cronômetro do treino** é opção em Config (Elisa on / Tiago off).
✅ **Ilustrações no cache**: `tools/gen_exercise_svgs.py` mantém a lista dentro do
`service-worker.js` (bloco `<ilustracoes>`) e os SVGs saem com `width`/`height` — sem isso o iOS
não desenha o SVG dentro de `<img>` e a imagem "desaparecia" no app instalado.

### Convenções de texto
- **Sem travessão (—) nos textos do app.** Use dois-pontos, vírgula, ponto ou parênteses.
- A academia **não tem esteira com inclinação** (`esteira-inclinacao` fica `disponivel: false` em
  `data/equipment.json`) — por isso a caminhada inclinada não é sugerida; a intervalada é de pista/rua.

## Estado anterior (2026-09-02)
✅ **Concluído e testado ponta a ponta** (seleção de usuário, home, modo treino com check, timer de
descanso, timer por tempo, instruções, finalizar+salvar, histórico com gráficos/PR, progressão,
montador de treinos, backup export/import, PWA, ícones).
✅ **Rodada UX/features**: botão voltar no cabeçalho; **"Treino do dia"** (pergunta tempo → modalidade
musc/cardio → sugere o treino a partir do histórico e do objetivo/foco, com o cardio ajustado ao tempo);
**substituir** exercício por equivalente e **adicionar/remover** exercícios/séries no treino; **cancelar**
treino (no modo treino e no card de retomar); **registrar treino já feito** e **editar/excluir** sessões
do histórico; frases motivacionais trocadas por **dicas práticas com embasamento**.
✅ **Rodada Perfil/UX**: **aba Perfil** (5ª aba) com dados editáveis do usuário (altura, peso, nascimento,
observações) + o objetivo; destaques da Home (dica e objetivo) **fecháveis** e com liga/desliga em Config
(**Tela inicial**); **memória de carga** — ao alterar o peso de um exercício, ele vira o piso da próxima
sessão (a carga nunca reduz sozinha). Perfil editado é salvo como override por usuário (`achilles:perfil:<id>`),
preservando as considerações clínicas do perfil base; última carga em `achilles:weights:<id>`.
Equipamentos reais da Academia Euroville já
mapeados em `data/equipment.json` (a partir das fotos em `Aparelhos da Academia Euroville/`), com
exercícios de máquina/barra/cardio na biblioteca e o plano `euroville-full-body`. Falta apenas:
**criar o repo e publicar no Pages** (passo do usuário).

## Ideias para evoluir (backlog)
- Sync automático opcional via token do GitHub (novo adaptador em `store.js`).
- Mais exercícios/planos (usar o Projeto do Claude.ai).
- Superséries, aquecimento/drop set como tipos de série.
- Gráfico de volume por grupo muscular; metas semanais.
- Vídeos de execução (`videoUrl` já suportado em exercises.json).
