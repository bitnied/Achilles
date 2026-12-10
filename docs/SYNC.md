# Artefato + sync para as pastas do projeto

Objetivo: todo registro feito no Achilles vira arquivo legível em `Backups/atual/`, para
qualquer IA (Claude, GPT, Gemini) ler. A pasta é ignorada pelo Git: nada disso vai para o
repositório público.

## As peças

| Peça | Onde | O que faz |
|---|---|---|
| Artefato "Achilles: Treinos" | https://claude.ai/artifact/CE3q4RH9sZxMSLYcUuDgP1 (slug `5ae6effd-407a-48f6-aef0-316fb832f3b8`) | O mesmo app (mesmos arquivos do repositório), publicado como artefato com as capacidades `db` e `desktop` |
| `js/cloud.js` | app | Só age dentro do artefato: carrega a coleção `registros` antes da primeira tela e espelha cada gravação do `store.js` no banco. Sem conexão, guarda em `achilles:nuvem:pendentes` e reenvia depois |
| App instalado no Mac | Claude desktop, "Install as app" no artefato | Escuta o banco ao vivo e, a cada mudança, grava `Backups/atual/entrada.jsonl` e roda `tools/sync_registros.py`. **Sem IA.** Ativa em Config > Nuvem e pastas do projeto |
| `tools/sync_registros.py` | Mac | Mescla e gera os arquivos. Toda regra fica aqui |
| Tarefa `achilles-sync-diario` (22h, Haiku) | app Claude no Mac | Reserva: faz o mesmo via IA. Desligar quando o app instalado estiver gravando |

No GitHub Pages, `cloud.js` não faz nada e o app segue só com o localStorage.

## Contrato da coleção `registros`

Um documento por treino, id `<userId>_<idDaSessão>`, com os campos da sessão
(`docs/SCHEMA.md`) e:

| Campo | Para quê |
|---|---|
| `userId` | `tiago` ou `esposa` |
| `atualizadoEm` | ISO UTC, regravado a cada edição. O sync da reserva filtra por ele |
| `excluido: true` | Sessão apagada. O documento fica, para os outros aparelhos e o sync saberem |

Outros documentos: `aparelho-<userId>` (`tipoDoc: "aparelho"`, `cargas`, `perfil` sem
`fcMedicacao`, que fica só no aparelho) e `geral` (`tipoDoc: "geral"`, `preferencias`,
`planos` criados no app). Sessão em andamento e usuário ativo ficam só no aparelho.

## Arquivos gerados em `Backups/atual/`

| Arquivo | Conteúdo |
|---|---|
| `<userId>.json` | Histórico completo, cargas, preferências e perfil. JSON simples |
| `<userId>-resumo.md` | Um bloco por treino (data, duração, exercício com kg×reps e esforço). Melhor ponto de partida para uma IA |
| `sync-estado.json` | `slug` e `url` do artefato, `ultimoSync`, `ultimaExecucao` |

## Atualizar o artefato depois de mudar o app

Republique os arquivos alterados com `publish_files` (slug acima, `base_version` do
`get_artifact`). O banco não muda num republish. Lembre de que o mesmo código serve o
GitHub Pages.

## Rodar o sync à mão

```bash
python3 tools/sync_registros.py --status
python3 tools/sync_registros.py --entrada Backups/atual/entrada.jsonl
python3 tools/sync_registros.py --seed Backups/achilles-backup-tiago-AAAA-MM-DD.json   # importar backup antigo do app
```

## Estado

- 2026-12-09: artefato publicado (v1.22) e banco carregado com os 16 treinos do backup do
  iPhone (o 06/10 duplicado foi unificado; a "Elevação de pernas" de 03/11 teve o peso zerado,
  digitado por engano). Falta: o Tiago instalar o app no Mac e ativar a gravação; depois,
  desligar a tarefa do Haiku. A Elisa só grava se for convidada como Editora do artefato;
  até lá ela segue no GitHub Pages.
