# Cuentas de los últimos 12 meses a fecha del último trimestre publicado, y lo mismo para los años anteriores
import datetime as dt
from cuentas import FL as FL0,ST,ANTES
FL={**FL0,'antes_imp':ANTES}
from deuda import deuda,LARGA,TOTAL
AN=('10-K','10-KT','10-K405','10-K/A');TR=('10-Q','10-Q/A','10-QT');D=dt.date.fromisoformat
CLAVE=('ventas','operativo','neto','caja_negocio')
def doce(j,n=8,trimestre=None,hasta=None):
    """trimestre: 1, 2 o 3 para forzar uno; None = el último publicado"""
    g=j.get('facts',{}).get('us-gaap',{});rows=lambda t:[x for k,v in g.get(t,{}).get('units',{}).items() if k in('USD','shares') for x in v if x['form'] in AN+TR and (hasta is None or x['filed']<=hasta)]
    m={}
    for x in rows('Assets'):
        k=x['accn'];m[k]=max(m.get(k,('','','')),(x['end'],x['filed'],x['form']))
    FY=sorted({e for e,f,o in m.values() if o in AN});QS=sorted({e for e,f,o in m.values() if o in TR}-set(FY))
    if not FY or not QS: return []
    def fy(q): 
        a=[e for e in FY if 60<=(D(q)-D(e)).days<=290];return a[-1] if a else None
    if trimestre: q0=[q for q in QS if fy(q) and round((D(q)-D(fy(q))).days/91.3)==trimestre]
    else: q0=[q for q in QS if q>FY[-1] and fy(q)==FY[-1]]
    if not q0: return []
    L=[q0[-1]]
    while len(L)<n:
        a=[q for q in QS if abs((D(L[-1])-D(q)).days-365)<=12]
        if not a: break
        L.append(a[-1])
    L=L[::-1];pares=[(q,fy(q)) for q in L];pares=[p for p in pares if p[1]];mes={q:(D(q)-D(f)).days for q,f in pares};R={q:{'cierre':q} for q,f in pares}
    if not pares: return []
    pub={}
    for a,(e,f,o) in m.items():
        if e in R and (e not in pub or f<pub[e]): pub[e]=f
    def serie(t):
        a,y,i={}, {}, {}
        for x in rows(t):
            if 'start' in x:
                d=(D(x['end'])-D(x['start'])).days
                if 340<=d<=385: k,b=x['end'],a
                else: k,b=(x['end'],d),y
            else: k,b=x['end'],i
            if k not in b or x['filed']<b[k][0]: b[k]=(x['filed'],x['val'])
        return a,y,i
    def ytd(y,q,d):
        c=[(abs(k[1]-d),v[1]) for k,v in y.items() if k[0]==q and abs(k[1]-d)<=10];return min(c)[1] if c else None
    cache={t:serie(t) for v in list(FL.values())+list(ST.values()) for t in v if t in g};QY={q:next((p for p in QS if abs((D(q)-D(p)).days-365)<=12),None) for q in R}
    for q,f in pares:
        r=R[q];r['presentado']=pub.get(q)
        for k,ts in FL.items():
            for t in ts:
                if t not in cache: continue
                a,y,_=cache[t];A=a.get(f);b=ytd(y,q,mes[q]);c=ytd(y,QY[q],mes[q]) if QY[q] else None
                if k=='acciones_medias':
                    if b: r[k]=b/1e6;break
                    continue
                if A and b is not None and c is not None: r[k]=(A[1]+b-c)/1e6;break
            else:
                if k not in CLAVE and k not in('acciones_medias','bruto','inversion','financiacion','antes_imp'):
                    for t in ts:
                        if t in cache and f in cache[t][0]: r[k]=cache[t][0][f][1]/1e6;break
        for k,ts in ST.items():
            for t in ts:
                if t in cache and q in cache[t][2]: r[k]=cache[t][2][q][1]/1e6;break
            else:
                if k in('vence_1a','vence_2a','pensiones','alquileres','alq_c','alq_l'):
                    for t in ts:
                        if t in cache and f in cache[t][2]: r[k]=cache[t][2][f][1]/1e6;break
        if 'alquileres' not in r and ('alq_c' in r or 'alq_l' in r): r['alquileres']=r.get('alq_c',0)+r.get('alq_l',0)
        r.pop('alq_c',None);r.pop('alq_l',None)
        for k in('inversion','intereses','recompras','dividendos','deterioros'):
            if k in r: r[k]=abs(r[k])
    # muchas empresas detallan menos la deuda en el trimestre: si solo hay un trozo, vale la del último año cerrado
    dq,df=deuda(rows,set(R)),deuda(rows,{f for q,f in pares});fuerte=lambda e:any(e in cache_i(t) for t in LARGA+TOTAL[:5]);memo={}
    def cache_i(t):
        if t not in memo: memo[t]={x['end'] for x in rows(t) if 'start' not in x}
        return memo[t]
    for q,f in pares:
        v,w=dq.get(q),df.get(f)
        if w and (not v or (not fuerte(q) and sum(v)<sum(w))): v=w;R[q]['deuda_del_cierre']=f
        if v: R[q]['deuda_larga'],R[q]['deuda_corta']=v[0]/1e6,v[1]/1e6
    if sum('operativo' in R[q] for q,f in pares)<len(pares)/2:
        for q,f in pares:
            R[q].pop('operativo',None)
            if 'antes_imp' in R[q]: R[q]['operativo']=R[q]['antes_imp']+abs(R[q].get('intereses',0));R[q]['operativo_estimado']=1
    for q,f in pares: R[q].pop('antes_imp',None)
    # 'Revenues' a veces trae solo un trozo: vale el total del contrato con clientes si es mucho mayor
    def ttm(t,q,f):
        if t not in cache: return None
        a,y,_=cache[t];A=a.get(f);b=ytd(y,q,mes[q]);c=ytd(y,QY[q],mes[q]) if QY[q] else None;return (A[1]+b-c)/1e6 if A and b is not None and c is not None else None
    for q,f in pares:
        w=[x for x in(ttm(t,q,f) for t in FL['ventas'][:4]) if x is not None];v=R[q].get('ventas')
        if w and max(w)>5 and v is not None and max(w)>1.5*max(v,0): R[q]['ventas']=max(w)
    # si el año anterior se ha vuelto a contar de otra forma (casi siempre por vender una división), la resta mezcla dos empresas distintas: no vale
    def cambia(q,lim,k='ventas'):
        for t in FL[k][:6]:
            if t not in cache or not QY[q]: continue
            w=[x for x in rows(t) if x['end']==QY[q] and 'start' in x and abs((D(x['end'])-D(x['start'])).days-mes[q])<=10]
            if w and ytd(cache[t][1],q,mes[q]) is not None:
                a,b=min(w,key=lambda x:x['filed'])['val'],max(w,key=lambda x:x['filed'])['val'];return bool(a) and abs(b/a-1)>lim
        return False
    if cambia(pares[-1][0],.04): return 'cambio'
    for i in range(len(pares)-2,-1,-1):
        if cambia(pares[i][0],.1): # ese año y los anteriores son de otra empresa: sus ventas no se pueden comparar
            for q,f in pares[:i+1]:
                for k in('ventas','bruto','operativo'): R[q].pop(k,None)
                R[q]['ventas_rehechas']=1
            break
    from cuentas import unidades,ventas_raras,portada,inversiones
    o=[R[q] for q,f in pares];unidades(o,portada(j));ventas_raras(o);inversiones(rows,o)
    return o if all(k in o[-1] for k in('ventas','neto','caja_negocio','activo')) else []
def compara(C,d):
    # los 12 meses solo valen si dejan comparar las ventas tan bien como los años cerrados
    k=lambda L:sum(c.get('ventas') is not None for c in L[-4:]);return not(k(d)<3 and k(C)>k(d))
def trimestre(j):
    """Último trimestre suelto frente al mismo de hace un año"""
    g=j.get('facts',{}).get('us-gaap',{});V={}
    for k in('ventas','operativo','neto'):
        for t in FL[k]:
            b={}
            for v in g.get(t,{}).get('units',{}).get('USD',[]):
                if 'start' in v and v['form'] in AN+TR and 80<=(D(v['end'])-D(v['start'])).days<=100 and (v['end'] not in b or v['filed']<b[v['end']][0]): b[v['end']]=(v['filed'],v['val'])
            for q in b:
                p=next((e for e in b if abs((D(q)-D(e)).days-365)<=12),None)
                if p: V.setdefault(q,{}).setdefault(k,(b[q][1],b[p][1]))
    Q=[q for q in V if 'ventas' in V[q]]
    if not Q: return None
    q=max(Q);o={'cierre':q}
    for k,(a,b) in V[q].items(): o[k]=round(a/1e6,3);o[k+'_antes']=round(b/1e6,3)
    return o
