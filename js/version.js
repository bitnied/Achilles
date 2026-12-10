// version.js — controle de versão do app + histórico de novidades (changelog).
// AO FAZER UM UPDATE: suba o APP_VERSION e acrescente uma entrada no topo do CHANGELOG.
// (E lembre de subir a VERSION em service-worker.js para renovar o cache dos celulares.)
// NUMERAÇÃO: sobe a casa decimal (1.9 -> 1.10 -> 1.11 ...). O primeiro número só muda se o
// app virar outra coisa (reescrita grande) — não pule para 2.0 a cada rodada de ajustes.

export const APP_VERSION = '1.24';

export const CHANGELOG = [
  {
    v: '1.24', data: '2026-12-09', titulo: 'Favorito de caminhada e corrida',
    itens: [
      'Plano favorito "Caminhada e corrida" na aba Treinos: caminhada na rua, caminhada na esteira, corrida na rua e corrida na esteira. Inicie e use a lixeira para tirar o que não vai fazer.',
      'Cada um é um exercício próprio, então o histórico separa rua de esteira.',
    ],
  },
  {
    v: '1.23', data: '2026-12-09', titulo: 'Tênis no paredão',
    itens: [
      'Exercício novo "Tênis (paredão)", com instruções e faixa de batimentos.',
      'Plano favorito "Tênis (paredão)" na aba Treinos, só com ele (30 min, ajustável na hora).',
    ],
  },
  {
    v: '1.22', data: '2026-12-09', titulo: 'Achilles também como artefato do Claude',
    itens: [
      'Aberto pelo Claude, o app salva cada treino na nuvem do Claude e mostra os mesmos dados em qualquer aparelho.',
      'Instalado como app no Mac, ele grava os treinos nas pastas do projeto sozinho (Config > Nuvem e pastas do projeto).',
    ],
  },
  {
    v: '1.21', data: '2026-12-05', titulo: 'Favorito da academia',
    itens: ['Abra Treinos para iniciar o novo plano. Você pode retirar exercícios da sessão e repetir o plano inteiro outro dia.'],
  },
  {
    v: '1.20', data: '2026-11-17', titulo: 'Importar dados do perfil sem perder preferências',
    itens: [
      'Config > Importar agora mescla o perfil campo a campo: dá para importar só peso, altura, nascimento e FC de repouso (de um arquivo gerado fora do app) sem apagar as preferências que você já tinha salvo no aparelho.',
    ],
  },
  {
    v: '1.19', data: '2026-11-03', titulo: 'Escolha seus exercícios e busca com filtros',
    itens: [
      'Treino do dia ganhou "🎯 Escolher exercícios": você marca os exercícios que quer, ordena e inicia o treino na hora, sem montar um plano.',
      'Treino do dia ganhou "🕘 Registrar treino já feito": escolha o dia (atalhos Hoje, Ontem e Anteontem) e marque vários exercícios de uma vez com os filtros.',
      'As séries seguem a primeira: ao registrar um treino, mudar kg ou reps da série 1 atualiza as outras (as que você já ajustou ficam como estão), e "+ série" copia a primeira. Vale também no modo treino.',
      'Exercício novo na biblioteca: Tríceps na Polia (pulley/pushdown), com ilustração.',
      'A busca de exercícios agora tem filtros por equipamento e por grupo muscular, ignora acentos e mostra o grupo e o equipamento de cada um. Vale também em Treinos > + Criar e ao trocar ou adicionar um exercício durante o treino.',
    ],
  },
  {
    v: '1.18', data: '2026-10-10', titulo: 'Sem aparelhos e Treino livre',
    itens: [
      'Treino do dia ganhou "🤸 Sem aparelhos": um treino completo só com o peso do corpo (pernas, peito, costas, ombros, core) mais um circuito de cardio curto. Serve para quando você não tem academia.',
      '17 exercícios novos sem equipamento: agachamento, afundo, elevação pélvica, superman, bird dog, flexão diamante e pike, polichinelo, joelho alto, burpee e outros, todos com ilustração.',
      'Treino do dia ganhou "📝 Livre": você treinou por conta própria e digita o resumo do Apple Watch (nome, data, duração, distância opcional, energia ativa e de repouso, batimentos médios). Entra no histórico e na meta da semana.',
    ],
  },
  {
    v: '1.17', data: '2026-10-09', titulo: 'Sua semana no Treino do dia',
    itens: [
      'No topo do Treino do dia, uma tabelinha de segunda a domingo mostra em que dias você treinou e quantos exercícios de musculação fez em cada um (🏃 marca os dias com cardio).',
      'O dia de hoje vem destacado e embaixo aparece o total da semana contra a meta.',
    ],
  },
  {
    v: '1.16', data: '2026-10-09', titulo: 'Tempo livre no Treino do dia',
    itens: [
      'Nova opção de tempo: "♾️ Tempo livre". O relógio não importa: o treino sai do ritmo da sua semana e, se você está atrasado, vem maior para recuperar (até 8 exercícios).',
      'Aparece para todo mundo. Sem meta no Perfil, a referência é 4 exercícios por treino.',
      'Quem tem meta no Perfil e está atrasado já abre o Treino do dia no Tempo livre.',
    ],
  },
  {
    v: '1.15', data: '2026-10-08', titulo: 'Mais variedade e meta de exercícios',
    itens: [
      'O Treino do dia olha os últimos 6 treinos (não só o último): o que você fez há pouco vai para o fim da fila, e os grupos musculares menos treinados sobem.',
      'Nova opção ao lado do tempo: "🎯 N exercícios". Ela segue a meta mínima por treino (Tiago: 4) e o ritmo da semana. Ficou para trás? O alvo sobe (até 8) para recuperar.',
      'Quem está atrasado na semana já abre o Treino do dia nessa opção. O tempo do treino sai do que foi montado.',
      'Por tempo, o treino também nunca fica abaixo da meta mínima de exercícios.',
      'A meta mínima pode ser trocada em Perfil, Meu objetivo (ou desligada).',
    ],
  },
  {
    v: '1.14', data: '2026-10-01', titulo: 'Ilustrações dos exercícios refeitas',
    itens: [
      'Posições corrigidas: terra romeno, remada curvada e kettlebell com o quadril indo para trás; flexão, prancha e mountain climber com pés e mãos no chão; abdominal, ponte e elevação pélvica com os pés apoiados; coice de glúteo com o joelho a 90°.',
      'O quadro 2 mostra, apagada, a posição do quadro 1, e a seta laranja segue o caminho real do movimento (arco do cotovelo, do ombro, do quadril).',
      'Exercícios em que só de lado ficava ambíguo ganharam outra vista: elevação lateral e desenvolvimento de frente, voador de frente e de cima, puxada e barra fixa de frente, abdominal bicicleta de cima.',
      'Prancha, prancha lateral e ponte mostram o erro mais comum (✗) ao lado da posição certa (✓), com a linha de alinhamento.',
    ],
  },
  {
    v: '1.13', data: '2026-09-30', titulo: 'Meta da semana no lugar de dias seguidos',
    itens: [
      'A Home mostra a meta da semana (ex.: 2/3) e quantas semanas seguidas você bateu a meta. Descansar entre um treino e outro não zera mais nada.',
      'A meta vem da frequência do seu Perfil (3x por semana por padrão). A semana vai de segunda a domingo e dois treinos no mesmo dia contam como um.',
      'A semana em andamento não quebra a sequência: ela só conta quando você bate a meta.',
      'O fim do treino avisa quanto falta para a meta ou comemora quando ela é batida.',
    ],
  },
  {
    v: '1.12', data: '2026-09-29', titulo: 'Perfil da Elisa montado pelo questionário',
    itens: [
      'Elisa: objetivo, foco (abdômen, pernas e braços), 45 min e 3x por semana já vêm preenchidos a partir do questionário.',
      'O Treino do dia deixa de fora exercícios que não combinam com lesões do perfil (ex.: corrida e panturrilha para o tendão de Aquiles, flexão de braço para o punho), e a troca de exercício também não sugere esses.',
      'Considerações de execução novas no Perfil: punho reto, core começando por prancha e ponte, respiração sem prender o ar.',
      'Quem já tinha salvo dados no Perfil passa a receber as atualizações do perfil de treino sem perder o que salvou.',
    ],
  },
  {
    v: '1.11', data: '2026-09-08', titulo: 'Tempo em minutos e nada de 3 séries na caminhada',
    itens: [
      'Cardio (caminhada, corrida, bike, boneco) agora se anota em MINUTOS em todas as telas: registrar treino, treino do dia, montador e histórico. Só a isometria (prancha, ponte) continua em segundos, que é como ela se mede.',
      'Caminhada e corrida entram como UM bloco, não como 3 séries. As séries de musculação continuam 3.',
      'O tempo do treino é perguntado UMA vez: se você já escolheu no "Treino do dia", a tela de treino só mostra o que foi escolhido, com um "ajustar" do lado.',
      'Registrar um treino de cardio não pergunta mais a duração duas vezes: ela é o tempo dos blocos que você anotou.',
      'Histórico: recordes, gráfico e registros de cardio aparecem em minutos (era "1500s").',
      'Trocar um exercício de musculação por um cardio não arrasta mais as 3 séries junto.',
    ],
  },
  {
    v: '1.10', data: '2026-09-03', titulo: 'Cardio por batimentos, tela de treino mais limpa',
    itens: [
      'Peso e repetições agora se preenchem UMA vez por exercício: as séries viraram bolhas de check, e o exercício concluído se recolhe (tela muito mais curta).',
      'Sugestão de carga em KG na primeira vez (calculada pelo seu peso, sexo e exercício, com piso e teto de segurança).',
      'Cardio: caminhada (leve, rápida, inclinada e intervalada) para quem está começando (corrida só depois).',
      'Cardio medido por TEMPO (distância virou campo opcional) e faixa-alvo de BATIMENTOS por exercício, para acompanhar no Apple Watch.',
      'Aviso para iniciar o treino no Apple Watch (dá para desligar em Config). Cronômetro da sessão saiu de cena.',
      'Ilustrações refeitas com validação anatômica (nada de joelho dobrando para o lado errado) + link de vídeos de execução.',
      'Exercícios alternados (afundo, bicicleta, escalador) explicam como CONTAR as repetições.',
      'Boxe no boneco (Bob) como opção de cardio, com aviso para levar as luvas (ligado para o Tiago).',
      'Config: timer de descanso liga/desliga, "como foi?" a cada série / exercício / no fim, cardio antes ou depois da musculação.',
      'Fim do treino: estimativa de calorias e leitura do peso movido; a tela não volta mais para o topo ao abrir instruções ou apagar uma série.',
      'Treino do dia: caixinhas de "incluir hoje" (boneco, corrida na rua, bike, barra fixa, gaiola, kettlebell, TRX, abdominal).',
      'No aviso das luvas dá para responder "estou sem luvas": o app troca por um equivalente na hora.',
      'Cronômetro do treino virou opção em Config (ligado para a Elisa, desligado para o Tiago).',
      'As ilustrações agora ficam salvas no app (aparecem mesmo offline).',
    ],
  },
  {
    v: '1.9', data: '2026-09-02', titulo: 'Treinos mais inteligentes',
    itens: [
      'Trocar um exercício por QUALQUER outro (os equivalentes aparecem destacados).',
      'Ajuste de peso de 1 em 1 kg.',
      'Opção "sempre incluir abdominal" no Treino do dia (ligada por padrão para o Tiago).',
      'Sugestão de carga e repetições conforme o seu objetivo e histórico (sobe a carga só depois de sessões boas).',
      '4 variações de abdominal (prancha lateral, elevação de pernas, bicicleta, escalador).',
    ],
  },
  {
    v: '1.8', data: '2026-09-02', titulo: 'Perfil e personalização',
    itens: [
      'Aba Perfil com seus dados editáveis + questionário de objetivo.',
      'A dica e o objetivo na Home podem ser fechados (e ligados/desligados em Config).',
      'A carga não reduz sozinha entre sessões (memória de carga).',
    ],
  },
  {
    v: '1.7', data: '2026-09-02', titulo: 'Ilustrações',
    itens: ['Ilustração do movimento (início → fim) em todos os exercícios, nas instruções.'],
  },
  {
    v: '1.6', data: '2026-09-01', titulo: 'Treino do dia e histórico',
    itens: [
      'Treino do dia: escolhe tempo + modalidade e monta o treino pra você.',
      'Substituir e cancelar treino; registrar e editar treinos no histórico.',
      'Dicas práticas com embasamento no lugar das frases motivacionais.',
    ],
  },
  {
    v: '1.0', data: '2026-09-01', titulo: 'Primeira versão',
    itens: ['Modo treino com check e timers, instruções, histórico e progressão, backup e PWA.'],
  },
];
