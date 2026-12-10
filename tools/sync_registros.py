#!/usr/bin/env python3
"""Passa os registros do Achilles para arquivos legíveis em Backups/atual/.

Tudo o que é decisão fica aqui, para que a rotina diária (docs/SYNC.md) possa ser
executada por um modelo pequeno: ele só copia as linhas que o banco do artefato devolve
para um arquivo .jsonl e roda este script.

Uso:
  python3 tools/sync_registros.py --entrada Backups/atual/entrada.jsonl
  python3 tools/sync_registros.py --seed Backups/achilles-backup-tiago-AAAA-MM-DD.json
  python3 tools/sync_registros.py --status

Saída (pasta Backups/atual/, ignorada pelo Git):
  <usuario>.json        histórico completo + cargas + preferências, JSON simples
  <usuario>-resumo.md   uma linha por treino, para qualquer IA ler rápido
  sync-estado.json      slug do artefato, último sync, última execução
"""
import argparse, json, os, sys
from datetime import datetime, timezone

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PASTA = os.path.join(RAIZ, 'Backups', 'atual')
ESTADO = os.path.join(PASTA, 'sync-estado.json')
NOMES = {'tiago': 'Tiago', 'esposa': 'Elisa'}


def agora():
    return datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.000Z')


def ler(caminho, padrao):
    try:
        with open(caminho, encoding='utf-8') as f:
            return json.load(f)
    except FileNotFoundError:
        return padrao


def gravar(caminho, obj):
    tmp = caminho + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)
        f.write('\n')
    os.replace(tmp, caminho)


def arquivo_usuario(uid):
    return os.path.join(PASTA, f'{uid}.json')


def carregar_usuario(uid):
    return ler(arquivo_usuario(uid), {
        'usuario': NOMES.get(uid, uid), 'userId': uid, 'atualizadoEm': None,
        'historico': [], 'cargas': {}, 'preferencias': {}, 'perfil': {}})


def salvar_usuario(u):
    # um registro por id (o último vence), em ordem de data
    por_id = {}
    for s in u['historico']:
        por_id[str(s['id'])] = s
    u['historico'] = sorted(por_id.values(), key=lambda s: (s.get('data', ''), str(s['id'])))
    u['atualizadoEm'] = agora()
    gravar(arquivo_usuario(u['userId']), u)
    escrever_resumo(u)


def fmt_serie(it):
    feitas = [x for x in it.get('series', []) if x.get('feito')]
    if not feitas:
        return None
    if it.get('tipo') == 'tempo':
        total = sum(x.get('tempoSeg', 0) for x in feitas)
        txt = f'{round(total / 60)} min' if total >= 120 else f'{len(feitas)}×{feitas[0].get("tempoSeg", 0)}s'
    else:
        partes = []
        for x in feitas:
            p = x.get('peso') or 0
            partes.append(f'{p:g}kg×{x.get("reps", 0)}' if p else f'{x.get("reps", 0)}')
        txt = ' / '.join(partes)
    esf = [x.get('esforco') for x in feitas if x.get('esforco')]
    if esf:
        txt += f' ({esf[-1].lower()})'
    return f'{it.get("nome", it.get("exerciseId"))}: {txt}'


def escrever_resumo(u):
    linhas = [f'# Achilles: treinos de {u["usuario"]}', '',
              f'Gerado por `tools/sync_registros.py` em {u["atualizadoEm"]}. '
              f'Fonte completa: `{u["userId"]}.json` nesta pasta.', '']
    for s in reversed(u['historico']):
        dur = s.get('duracaoSeg') or 0
        cab = f'## {s.get("data")} · {s.get("planNome", "")}'
        if s.get('diaNome'):
            cab += f' · {s["diaNome"]}'
        if dur:
            cab += f' · {round(dur / 60)} min'
        linhas.append(cab)
        if s.get('livre'):
            linhas.append('- Livre: ' + ', '.join(f'{k} {v}' for k, v in s['livre'].items() if v))
        for it in s.get('itens', []):
            t = fmt_serie(it)
            if t:
                linhas.append(f'- {t}')
        linhas.append('')
    with open(os.path.join(PASTA, f'{u["userId"]}-resumo.md'), 'w', encoding='utf-8') as f:
        f.write('\n'.join(linhas))


def seed(caminho):
    dump = ler(caminho, None)
    if dump is None:
        sys.exit(f'ERRO: não achei {caminho}')
    if 'dados' in dump:  # formato "Exportar backup" do app
        d = dump['dados']
        uids = {k.split(':')[2] for k in d if k.startswith('achilles:history:')}
        for uid in uids:
            u = carregar_usuario(uid)
            u['historico'] += json.loads(d[f'achilles:history:{uid}'])
            if f'achilles:weights:{uid}' in d:
                u['cargas'].update(json.loads(d[f'achilles:weights:{uid}']))
            if f'achilles:perfil:{uid}' in d:
                u['perfil'].update(json.loads(d[f'achilles:perfil:{uid}']))
            if 'achilles:settings' in d:
                u['preferencias'].update(json.loads(d['achilles:settings']))
            salvar_usuario(u)
            print(f'OK seed {uid}: {len(u["historico"])} treinos')
    else:  # formato "Copiar histórico"
        h = dump['historico']
        uid = h[0]['userId']
        u = carregar_usuario(uid)
        u['historico'] += h
        salvar_usuario(u)
        print(f'OK seed {uid}: {len(u["historico"])} treinos')


def entrada(caminho, estado):
    docs, erros = [], 0
    with open(caminho, encoding='utf-8') as f:
        for n, linha in enumerate(f, 1):
            linha = linha.strip()
            if not linha:
                continue
            try:
                docs.append(json.loads(linha))
            except json.JSONDecodeError:
                erros += 1
                print(f'AVISO linha {n} não é JSON válido; ignorada')
    usuarios, maior = {}, estado.get('ultimoSync') or ''
    for doc in docs:
        dados = doc.get('data', doc)
        maior = max(maior, dados.get('atualizadoEm') or '')
        uid = dados.get('userId')
        if not uid:
            continue
        u = usuarios.setdefault(uid, carregar_usuario(uid))
        if dados.get('tipoDoc') == 'aparelho':
            for chave in ('cargas', 'preferencias', 'perfil'):
                if isinstance(dados.get(chave), dict):
                    u[chave] = dados[chave]
        elif dados.get('excluido'):
            u['historico'] = [s for s in u['historico'] if str(s['id']) != str(dados['id'])]
        else:
            sessao = {k: v for k, v in dados.items() if k not in ('tipoDoc', 'atualizadoEm')}
            u['historico'] = [s for s in u['historico'] if str(s['id']) != str(sessao['id'])] + [sessao]
        maior = max(maior, dados.get('atualizadoEm') or '')
    for u in usuarios.values():
        salvar_usuario(u)
    estado['ultimoSync'] = maior
    return len(docs), erros, sorted(usuarios)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--entrada')
    ap.add_argument('--seed')
    ap.add_argument('--status', action='store_true')
    a = ap.parse_args()
    os.makedirs(PASTA, exist_ok=True)
    estado = ler(ESTADO, {'slug': '', 'ultimoSync': '', 'ultimaExecucao': ''})
    if a.seed:
        seed(a.seed)
    elif a.entrada:
        n, erros, quem = entrada(a.entrada, estado)
        estado['ultimaExecucao'] = agora()
        print(f'OK {n} documentos ({", ".join(quem) or "nenhum usuário"}), {erros} com erro. '
              f'ultimoSync={estado["ultimoSync"] or "-"}')
    if a.status or not (a.seed or a.entrada):
        print(json.dumps(estado, ensure_ascii=False))
    gravar(ESTADO, estado)


if __name__ == '__main__':
    main()
