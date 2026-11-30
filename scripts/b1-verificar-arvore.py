# Simula as regras B1 sobre uma árvore fin_v5 inteira (como um set/restauro a reescreveria).
# Uso: python3 -I scripts/b1-verificar-arvore.py <ficheiro.json> [...]. Aceita {fin_v5:..}, {dados:..} ou a árvore.
import json, sys, re
DOM = set("receitas despesasFixas despesasCorrentes parcelas eventos fundos transferencias veiculo tvde".split())
def falhas(arv):
    out = []
    def no(v, cam, nivel, cap, maxn):
        if isinstance(v, str) and len(v) > cap: out.append(f"texto {len(v)} > {cap}: {'/'.join(cam)}")
        filhos = v.items() if isinstance(v, dict) else enumerate(v) if isinstance(v, list) else []
        filhos = list(filhos)
        if filhos and nivel >= maxn: out.append(f"fundo demais (nível {nivel}): {'/'.join(cam)}")
        for k, f in filhos: no(f, cam + [str(k)], nivel + 1, cap, maxn)
    if not isinstance(arv, dict): return ["fin_v5 não é objeto"]
    for k, v in arv.items():
        if k == "iaUso":
            if not isinstance(v, dict): out.append("iaUso não é objeto"); continue
            for d, n in (v or {}).items():
                if not isinstance(n, (int, float)) or isinstance(n, bool) or n < 0: out.append(f"iaUso/{d}")
        elif k == "cfg":
            if not isinstance(v, dict): out.append("cfg não é objeto"); continue
            for c, f in v.items():
                if c == "foto":
                    if not isinstance(f, str) or len(f) > 42000: out.append("cfg/foto")
                else: no(f, ["cfg", c], 2, 4000, 10)
        elif k in DOM: no(v, [k], 1, 4000, 10)
        else: out.append(f"domínio desconhecido: {k}")
    return out
for f in sys.argv[1:]:
    d = json.load(open(f))
    d = d.get("fin_v5", d.get("dados", d)) if isinstance(d, dict) else d
    r = falhas(d)
    print(("OK  " if not r else "FALHA ") + f.split("/")[-1], *r[:10], sep="\n  ")
