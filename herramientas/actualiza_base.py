#!/usr/bin/env python3
"""Pone al día la base de empresas de EE. UU. que lleva dentro analizador.html.

    python3 herramientas/actualiza_base.py            baja las cuentas nuevas y rehace la base
    python3 herramientas/actualiza_base.py --reusar   sigue donde se quedó, sin volver a bajar lo ya bajado

Baja las cuentas oficiales de data.sec.gov, vuelve a calcular cada empresa y solo cambia
analizador.html si pasa todas las comprobaciones. No toca las fórmulas ni el estudio histórico.
Tarda entre media hora y una hora. Hace falta Python 3 con numpy y pandas, Node y curl.
Al terminar deja herramientas/ultimo-informe.txt con lo que ha cambiado."""
import sys,os,re,json,gzip,base64,time,threading,subprocess,argparse,tempfile,datetime as dt,concurrent.futures as cf
from collections import Counter
from multiprocessing import Pool
AQUI=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,AQUI)
import numpy as np,pandas as pd
from cuentas import cuentas
from doce import doce,compara
D=dt.date.fromisoformat
CAM=['ventas','bruto','operativo','neto','caja_negocio','inversion','financiacion','amortizacion','intereses','gastos_generales','recompras','dividendos','pago_en_acciones','deterioros','acciones_medias','activo','activo_corriente','pasivo_corriente','pasivo','caja','inversiones_corto','clientes','inventario','inmovilizado','fondo_comercio','deuda_larga','deuda_corta','vence_1a','vence_2a','alquileres','pensiones','fondos_propios','reservas']
BOLSAS={'nasdaq':'Nasdaq','nyse':'NYSE','cboe':'CBOE'}

# ───── Descargas: seis por segundo como mucho, que es menos de lo que permite la SEC ─────
_c=threading.Lock();_u=[0.]
def baja(url,o,cada=.17):
    with _c:
        w=_u[0]+cada-time.time()
        if w>0: time.sleep(w)
        _u[0]=time.time()
    for i in range(3):
        r=subprocess.run(['curl','-s','--compressed','-m','120']+(['-A','estudio personal'] if 'sec.gov' in url else [])+['-o',o+'.tmp','-w','%{http_code}',url],capture_output=True,text=True).stdout
        if r=='200': os.replace(o+'.tmp',o);return 'ok'
        if r in('403','404'): break
        time.sleep(3*(i+1))
    if os.path.exists(o+'.tmp'): os.remove(o+'.tmp')
    return r
def tanda(que,L,dire,reusar):
    os.makedirs(dire,exist_ok=True);t0=time.time();n=[0]
    def uno(c):
        o=f'{dire}/{c}.json'
        if reusar and os.path.exists(o): return 'ya estaba'
        u=f'https://data.sec.gov/submissions/CIK{int(c):010d}.json' if que=='fichas' else f'https://data.sec.gov/api/xbrl/companyfacts/CIK{int(c):010d}.json'
        r=baja(u,o);n[0]+=1
        if n[0]%500==0: print(f'  {que}: {n[0]} bajadas en {(time.time()-t0)/60:.0f} min',flush=True)
        return r
    with cf.ThreadPoolExecutor(8) as e: r=Counter(e.map(uno,L))
    print(f'  {que}: {dict(r)}',flush=True);return r

# ───── Una empresa ─────
def lee(f):
    try: return json.load(open(f))
    except Exception: return None
def ficha(j,hoy,vieja=None,bolsa=None):
    """siglas, actividad, bolsa y avisos; None si ya no cotiza en una bolsa grande"""
    T=[(t,BOLSAS.get(str(x).lower())) for t,x in zip(j.get('tickers') or [],j.get('exchanges') or [])];T=[x for x in T if x[1]]
    r=j['filings']['recent'];k={}
    if not T: # la SEC a veces quita las siglas (p. ej. al cambiar de sociedad matriz): se queda si sigue presentando cuentas y no se ha dado de baja
        u=max([q for a,q in zip(r['form'],r['filingDate']) if a in('10-K','10-Q')] or ['']);baja_=any(a.startswith('15-12') for a,q in zip(r['form'],r['filingDate']) if q>=u)
        if not vieja or baja_ or u<(pd.Timestamp(hoy)-pd.Timedelta(days=200)).strftime('%Y-%m-%d'): return None
        T=[(vieja,bolsa)]
    t=next((x for x in T if x[0]==vieja),T[0])
    for a,i,q in zip(r['form'],r['items'],r['filingDate']):
        if a=='8-K':
            for x in i.split(','): k.setdefault(x,[]).append(q)
        elif a=='NT 10-K': k.setdefault('NT',[]).append(q)
    return dict(tick=t[0],ex=t[1],sic=j.get('sic') or '',k=k,forms=set(r['form']),tipo=j.get('entityType'))
def avisos(k,hoy):
    m=lambda n:(pd.Timestamp(hoy)-pd.DateOffset(months=n)).strftime('%Y-%m-%d');z=lambda x,n:sum(q>=m(n) for q in k.get(x,[]))
    return [z('4.02',24),z('2.04',24),z('4.01',24),z('NT',12),z('3.01',12),z('5.02',24),1 if z('1.03',24) else 0]
KS=[2,3,4,5,6,7,8,10,12,15,20,25,30,35,40,50,60,75,80,100]
def division(r,e):
    o=1
    for k in KS:
        for f in(k,1/k):
            if abs(r/f-1)<.03 and not abs((e or 0)/f-1)<.25: o=f
    return o
g3=lambda v:'' if v is None else ('0' if v==0 else (f'{v:.3g}' if abs(v)<1000 else str(int(float(f'{v:.4g}')))).replace('e+0','e').replace('e-0','e-'))
def fila_historia(j,n=11):
    """hasta 11 años de cuentas y un precio aproximado: valor en bolsa declarado entre acciones"""
    r=cuentas(j,n,False)
    if not r: return ''
    C=r['cuentas'];pf=sorted({x['end']:x['val']/1e6 for v in j['facts'].get('dei',{}).get('EntityPublicFloat',{}).get('units',{}).values() for x in v}.items());f=1.;adj={}
    for i in range(len(C)-1,-1,-1):
        a=C[i].get('acciones_medias');adj[i]=a*f if a else None
        if i and a and C[i-1].get('acciones_medias'):
            b=C[i-1]['acciones_medias'];q=C[i].get('fondos_propios');p=C[i-1].get('fondos_propios');f*=division(a/b,q/p if q and p else 0)
    out=[]
    for i,c in enumerate(C):
        v=[x for e,x in pf if 60<(D(c['cierre'])-D(e)).days<290];p=None
        if v and adj[i]:
            p=v[0]/adj[i];real=v[0]/c['acciones_medias']
            if not .02<real<15000 or v[0]>100*max(c.get('ventas') or 0,c.get('activo') or 0,1): p=None
        cn,cx=c.get('caja_negocio'),c.get('inversion');fc=None if cn is None else cn-(cx or 0);de=None if c.get('deuda_larga') is None and c.get('deuda_corta') is None else (c.get('deuda_larga') or 0)+(c.get('deuda_corta') or 0);ca=None if c.get('caja') is None and c.get('inversiones_corto') is None else (c.get('caja') or 0)+(c.get('inversiones_corto') or 0)
        out.append([c['cierre'].replace('-',''),p,c.get('ventas'),c.get('operativo'),c.get('neto'),fc,de,ca,adj[i]])
    for i in range(1,len(out)-1): # precios sueltos 15 veces por encima o por debajo de los dos de al lado: error de unidades
        a,b,c=out[i-1][1],out[i][1],out[i+1][1]
        if a and b and c and ((b>15*a and b>15*c) or (b<a/15 and b<c/15)): out[i][1]=None
    return ';'.join(o[0]+','+','.join(g3(x) for x in o[1:]) for o in out)
def empresa(a):
    c,f=a
    try:
        j=lee(f);r=cuentas(j) if j else None
        if not r: return c,None,''
        d=doce(j,6);cam=d=='cambio' or (len(d)>0 and not compara(r['cuentas'],d));d=[] if cam else d;r.update(doce=d);p=r['acciones_hoy']
        # valor en bolsa: el del último documento, si no es viejo (algunas dejaron de darlo hace años y otras lo ponen con la fecha mal)
        v=[(x['filed'],x['end'],x['val']) for w in j['facts'].get('dei',{}).get('EntityPublicFloat',{}).get('units',{}).values() for x in w];v=max(v) if v else None;r['valor_flotante']=(v[0],v[2]) if v else None
        if p and len(p)>2 and d and d[-1].get('acciones_medias') and d[-1]['cierre']>p[1]: r['acciones_hoy']=(d[-1]['acciones_medias'],d[-1]['cierre'],'media')
        return c,r,fila_historia(j)
    except Exception as e: return c,None,'error '+type(e).__name__
def n4(v):
    if v is None: return ''
    if v==0: return '0'
    s=f'{v:.4g}' if abs(v)<1e4 else str(int(float(f'{v:.4g}')));return re.sub(r'^(-?)0\.',r'\1.',s) if 'e' not in s else f'{v:.6f}'.rstrip('0')
def nombre(s): return ' '.join({'THE':'The','CO':'Co','INC':'Inc','OF':'of','AND':'and','CORP':'Corp'}.get(w,w.capitalize() if w.isupper() and len(w)>3 else w) for w in re.split(r'\s*/[A-Za-z]{2,3}/?$',str(s).replace('&amp;','&'))[0].split())[:44]
def tamano(p,u,r):
    if p is None: return None
    p/=1e6;a=r['acciones_hoy'][0] if r['acciones_hoy'] else None;v=max(u.get('ventas') or 0,u.get('activo') or 0,1)
    return None if p>100*v or p<.0005*v or (a and (p/a>15000 or p/a<.02)) else p

# ───── Base y medias de cada sector ─────
def monta(R,FI,hoy,viejas):
    tope=(pd.Timestamp(hoy)-pd.DateOffset(months=19)).strftime('%Y-%m-%d');E=[];L=[]
    for c,q in FI.items():
        j=R.get(c)
        if not j or not j['cuentas']: continue
        cs=j['cuentas'][-6:];d=j.get('doce') or [];q12='12' if len(d)>=4 and d[-1]['cierre']>cs[-1]['cierre'] and len(d)>=min(len(cs),5) else '';cs=d if q12 else cs;u=cs[-1]
        if u['cierre']<tope or (u.get('activo') or 0)<5 or (c not in viejas and len(cs)<3): continue # las recién llegadas entran con tres años de cuentas
        ah=j['acciones_hoy'];vf=j.get('valor_flotante');vf=vf if vf and vf[0]>=(pd.Timestamp(hoy)-pd.DateOffset(months=20)).strftime('%Y-%m-%d') else None
        E.append('|'.join([c,q['tick'],nombre(j['nombre']),str(q['sic']),q['ex'],j['moneda'],n4(tamano(vf[1] if vf else None,u,j)),n4(ah[0]) if ah else '',','.join(map(str,avisos(q['k'],hoy))),';'.join(r['cierre'].replace('-','')+','+','.join(n4(r.get(k)) for k in CAM) for r in cs),q12+('m' if ah and len(ah)>2 else '')+('r' if any(r.get('ventas_rehechas') for r in cs) else '')+('e' if u.get('operativo_estimado') else '')]))
        g=lambda r,k:r.get(k) if r.get(k) is not None else np.nan;sic=int(q['sic'] or 0);ve=(u.get('ventas') or 0)>0
        r=dict(sic=sic,sd=sic//100,s2=str(q['sic'])[:2],mo=np.clip(g(u,'operativo')/g(u,'ventas'),-3,1) if ve else np.nan,mb=g(u,'bruto')/g(u,'ventas') if ve else np.nan,cx=g(u,'inversion'),da=abs(g(u,'amortizacion')),D1=float(g(u,'neto')<0) if u.get('neto') is not None else np.nan,D6=np.nan,v3=np.nan);p=cs[-2] if len(cs)>1 else {}
        if p and u.get('acciones_medias') and p.get('acciones_medias'):
            x=u['acciones_medias']/p['acciones_medias'];x=1 if any(abs(x/k-1)<.03 or abs(x*k-1)<.03 for k in(2,3,4,5,8,10,15,20,25,30,40,50)) else x;r['D6']=float(x>=1.1)
        if len(cs)>3 and cs[-4].get('ventas') and u.get('ventas') is not None and 1050<=(D(u['cierre'])-D(cs[-4]['cierre'])).days<=1140: r['v3']=np.clip(u['ventas']/cs[-4]['ventas']-1,-1,9)
        L.append(r)
    L=pd.DataFrame(L).replace([np.inf,-np.inf],np.nan);qs=range(5,100,5);Q=lambda x:[round(float(v),4) for v in np.nanpercentile(x,qs)]
    S=dict(margen={'*':Q(L.mo)},bruto={'*':Q(L.mb)},inversion={},sector={},v3={})
    for s,g in L.groupby('sd'):
        if g.mo.notna().sum()>=8: S['margen'][str(s)]=Q(g.mo)
        if g.mb.notna().sum()>=8: S['bruto'][str(s)]=Q(g.mb)
        z=g[g.cx.notna()&g.da.notna()]
        if len(z)>=5 and z.da.sum()>0: S['inversion'][str(s)]=round(float(z.cx.sum()/z.da.sum()),3)
        if g.v3.notna().sum()>=6: S['v3']['g'+str(s)]=round(float(g.v3.median()),4)
    for s,g in L.groupby('sic'):
        if g.v3.notna().sum()>=6: S['v3'][str(s)]=round(float(g.v3.median()),4)
    for s,g in L.groupby('s2'):
        if g.D1.notna().sum()>=8: S['sector'][s]=dict(pierde=round(float(g.D1.mean()),3),diluye=round(float(g.D6.mean()),3),n=int(len(g)))
    return E,S

# ───── Economía: las ocho alarmas, de la Reserva Federal ─────
def economia(cache,hoy):
    N=['SPASTT01USM661N','IR3TIB01USM156N','QUSPAM770A','QUSR628BIS','CPIAUCSL','WTISPLC','IRLTLT01USM156N','SP500'];X={}
    for s in N:
        o=f'{cache}/{s}.csv'
        if baja(f'https://fred.stlouisfed.org/graph/fredgraph.csv?id={s}',o)!='ok': return None
        X[s]=pd.read_csv(o,parse_dates=[0],index_col=0,na_values='.').iloc[:,0].dropna()
    S,I3,Q,V,C,W,L=[X[s] for s in('SPASTT01USM661N','IR3TIB01USM156N','QUSPAM770A','QUSR628BIS','CPIAUCSL','WTISPLC','IRLTLT01USM156N')];sp0=X['SP500'];sp=sp0.resample('MS').mean();A=[];f=lambda x:f'{x:.1f}'.replace('.',',')
    n=lambda x,k:(x.iloc[-1],x[x.index<=x.index[-1]-pd.DateOffset(months=k)].iloc[-1])
    a,b=n(S,36);A.append(('Bolsa muy subida',a/b-1>=.5,f'{f((a/b-1)*100)}% en 3 años (salta con 50%)',S))
    a,b=n(I3,12);A.append(('Tipos subiendo',a-b>=1,f'{f(a-b)} puntos en un año (salta con 1)',I3))
    a,b=n(Q,36);A.append(('Deuda privada disparada',a-b>=10,f'{f(a-b)} puntos de PIB en 3 años (salta con 10)',Q))
    a,b=n(V,36);A.append(('Vivienda disparada',a/b-1>=.2,f'{f((a/b-1)*100)}% en 3 años, sin inflación (salta con 20%)',V))
    a,b=n(((C/C.shift(12)-1)*100).dropna(),12);A.append(('Inflación subiendo',a-b>=2,f'{f(a)}% frente a {f(b)}% hace un año (salta con +2)',C))
    m=sp.rolling(10).mean();A.append(('Bolsa floja',sp.iloc[-1]<m.iloc[-1],f'{f((sp.iloc[-1]/m.iloc[-1]-1)*100)}% sobre su media de 10 meses (salta si es negativo)',sp))
    a,b=n(W,12);A.append(('Petróleo disparado',a/b-1>=.5,f'{f((a/b-1)*100)}% en un año (salta con 50%)',W))
    d=L.iloc[-1]-I3.iloc[-1];A.append(('Curva invertida',d<0,f'{f(d)} puntos entre 10 años y 3 meses (salta si es negativo)',L))
    x=np.mean([bool(q[1]) for q in A]);P=lambda a,b:round(float(1/(1+np.exp(-(a+b*x)))),4)
    return dict(fecha=hoy,pais='EE. UU.',alarmas=[dict(n=q[0],on=bool(q[1]),d=q[2],mes=str(q[3].index[-1])[:7]) for q in A],prob=[['Cae 10% en 12 meses',P(-1.42,2.56),.31],['Cae 20% en 12 meses',P(-2.74,3.40),.14],['Cae 30% en 12 meses',P(-4.21,4.39),.05],['Cae 20% en 24 meses',P(-2.04,3.15),.23]],sp12=round(float(sp0.iloc[-1]/sp0[sp0.index<=sp0.index[-1]-pd.DateOffset(years=1)].iloc[-1]-1),4)),sp

# ───── analizador.html ─────
RE=lambda k:re.compile(r'(<script type="text/plain" id="d-'+k+r'">)([^<]*)(</script>)')
def saca(h,k): return json.loads(gzip.decompress(base64.b64decode(RE(k).search(h)[2])))
def mete(h,k,o): b=base64.b64encode(gzip.compress(json.dumps(o,ensure_ascii=False,separators=(',',':')).encode(),9,mtime=0)).decode();return RE(k).sub(lambda m:m[1]+b+m[3],h,1)
def veredictos(html,emp,sec,mod):
    """las mismas fórmulas que usa la app, sacadas de analizador.html"""
    with tempfile.TemporaryDirectory() as t:
        for k,o in(('empresas',emp),('sectores',sec),('modelo',mod)): json.dump(o,open(f'{t}/{k}.json','w'),ensure_ascii=False)
        r=subprocess.run(['node',AQUI+'/resumen.js',html,t],capture_output=True,text=True)
        if r.returncode: raise SystemExit('Fallan las fórmulas: '+r.stderr[-600:])
        return json.load(open(t+'/resumen.json'))

def main():
    p=argparse.ArgumentParser();p.add_argument('--html',default=AQUI+'/../analizador.html');p.add_argument('--cache',default='/tmp/sec-cache');p.add_argument('--reusar',action='store_true');p.add_argument('--hoy',default=dt.date.today().isoformat());p.add_argument('--json',help='carpeta donde dejar también los datos sueltos');p.add_argument('--prueba',action='store_true',help='no cambia analizador.html');p.add_argument('--sin-nuevas',action='store_true')
    a=p.parse_args();hoy=a.hoy;h=open(a.html,encoding='utf-8').read();emp0,sec0,his0,mod,res0=[saca(h,k) for k in('empresas','sectores','historia','modelo','resumen')];V0={f.split('|',1)[0]:f.split('|') for f in emp0['filas']};os.makedirs(a.cache,exist_ok=True);NOTA=[]
    print(f'Base actual: {len(V0)} empresas, del {sec0["fecha"]}',flush=True);assert emp0['campos']==CAM,'La base tiene otros campos'
    # 1. fichas de las que están y de las que podrían entrar
    nuevas=[]
    if not a.sin_nuevas:
        y,q=int(hoy[:4]),(int(hoy[5:7])-1)//3+1;vistos={}
        for _ in range(3):
            q-=1
            if q==0: y,q=y-1,4
            o=f'{a.cache}/marco-{y}Q{q}.json'
            if (a.reusar and os.path.exists(o)) or baja(f'https://data.sec.gov/api/xbrl/frames/us-gaap/Assets/USD/CY{y}Q{q}I.json',o)=='ok':
                for x in lee(o)['data']: vistos.setdefault(str(x['cik']),x['val'])
        nuevas=[c for c,v in vistos.items() if c not in V0 and v>=5e6]
    print(f'1. Fichas ({len(V0)} de la base y {len(nuevas)} por mirar)',flush=True);tanda('fichas',list(V0)+nuevas,a.cache+'/fichas',a.reusar);FI={};fuera=[];siglas={v[1] for v in V0.values()} # fuera las sociedades sin negocio, los fondos de materias primas y las acciones preferentes
    for c in list(V0)+nuevas:
        j=lee(f'{a.cache}/fichas/{c}.json');f=ficha(j,hoy,*((V0[c][1],V0[c][4]) if c in V0 else ())) if j else None
        if c in V0:
            if not j: f=dict(tick=V0[c][1],ex=V0[c][4],sic=V0[c][3],k={});NOTA.append(f'{V0[c][1]}: sin ficha, se quedan sus siglas y sin avisos')
            if f: FI[c]=f
            else: fuera.append(V0[c][1])
        elif f and '10-K' in f['forms'] and f['tipo']=='operating' and str(f['sic']) not in('6770','6221','') and '-' not in f['tick'] and f['tick'] not in siglas: FI[c]=f;siglas.add(f['tick'])
    # 2. cuentas
    print(f'2. Cuentas de {len(FI)} empresas',flush=True);tanda('cuentas',list(FI),a.cache+'/cuentas',a.reusar)
    with Pool(os.cpu_count() or 4) as P: Z=list(P.imap_unordered(empresa,[(c,f'{a.cache}/cuentas/{c}.json') for c in FI],20))
    R={c:r for c,r,_ in Z};H={c:t for c,r,t in Z if t.count(';')>=2};er=[t for c,r,t in Z if t.startswith('error')];print('  leídas',sum(bool(r) for r in R.values()),'errores',Counter(er),flush=True)
    E,S=monta(R,FI,hoy,V0);C={f.split('|',1)[0]:f.split('|') for f in E}
    # 3. economía; lo que no se puede rehacer aquí se queda como estaba
    for k in('cambios','rel','es','sic49'): S[k]=sec0[k]
    e=None
    try: e=economia(a.cache,hoy)
    except Exception as x: print('  economía:',type(x).__name__,x)
    sp=his0['sp']
    if e:
        S['economia'],mes=e;S['sp12']=e[0]['sp12'];t0=pd.Timestamp('2015-06-01');fin=t0+pd.DateOffset(months=len(sp['v'])-1);sp['v']+=[int(round(v)) for d,v in mes.items() if d>fin and (d+pd.DateOffset(months=1))<=pd.Timestamp(hoy)+pd.DateOffset(days=3)]
    else: S['economia']=sec0['economia'];S['sp12']=sec0['sp12'];NOTA.append('La economía no se ha podido bajar: se queda la del '+sec0['economia']['fecha'])
    S['fecha']=hoy;emp=dict(campos=CAM,filas=E);his=dict(sp=sp,e={c:H[c] for c in C if c in H});res=veredictos(a.html,emp,S,mod)
    # 4. comprobaciones
    ver=lambda r,B:{f.split('|',1)[0]:(r['ver'][z[0]] if z else 'error') for f,z in zip(B['filas'],r['filas'])};v0,v1=ver(res0,emp0),ver(res,emp);com=[c for c in C if c in V0];cam=[c for c in com if v0[c]!=v1[c]];i=lambda k:CAM.index(k)+1;num=lambda x:float(x) if x else None
    def iguales(k):
        n=b=0
        for c in com:
            A={x.split(',')[0]:x.split(',') for x in V0[c][9].split(';')};B={x.split(',')[0]:x.split(',') for x in C[c][9].split(';')}
            for d in set(A)&set(B):
                x,y=num(A[d][i(k)]),num(B[d][i(k)])
                if x is not None: n+=1;b+=y is not None and abs(y-x)<=.02*max(abs(x),1)
        return b/n if n else 1
    ig={k:iguales(k) for k in('ventas','activo','neto','caja_negocio','deuda_larga')};con=lambda B,k:np.mean([bool(f.split('|')[9].split(';')[-1].split(',')[i(k)]) for f in B]);pct=lambda v:{k:round(100*n/len(v),1) for k,n in Counter(v.values()).items()};p0,p1=pct(v0),pct(v1)
    nue=[c for c in C if c not in V0];sal=[V0[c][1] for c in V0 if c not in C]
    PR=[('El número de empresas no cambia más de un 12%',abs(len(E)/len(V0)-1)<=.12,f'{len(V0)} → {len(E)}'),
        ('Las cifras de los años que ya estaban siguen igual',min(ig.values())>=.96,', '.join(f'{k} {100*v:.1f}%' for k,v in ig.items())),
        ('No faltan más datos que antes',all(con(['|'.join(C[c]) for c in com],k)>=con(['|'.join(V0[c]) for c in com],k)-.02 for k in('ventas','activo','neto','caja_negocio')),', '.join(f'{k} {100*con(E,k):.1f}%' for k in('ventas','activo','neto','caja_negocio'))),
        ('Los veredictos se reparten parecido',all(abs(p1.get(k,0)-p0.get(k,0))<=6 for k in set(p0)|set(p1)),f'antes {p0}; ahora {p1}'),
        ('Las fórmulas funcionan con todas',sum(z is None for z in res['filas'])<=5,f'{sum(z is None for z in res["filas"])} fallos'),
        ('Casi todas tienen historial',len(his['e'])>=.9*len(his0['e'])*len(E)/len(V0),str(len(his['e']))),
        ('Hay cuentas nuevas',a.prueba or (D(hoy)-D(sec0['fecha'])).days<60 or sum(C[c][9][-40:]!=V0[c][9][-40:] for c in com)>50,str(sum(C[c][9].split(';')[-1][:8]>V0[c][9].split(';')[-1][:8] for c in com))+' empresas con un cierre más nuevo')]
    bien=all(x[1] for x in PR);T=[f'PUESTA AL DÍA DE LA BASE · {hoy} (la anterior era del {sec0["fecha"]})','','COMPROBACIONES']+[f'{"bien" if o else "MAL "}  {t}: {d}' for t,o,d in PR]+['',f'Entran {len(nue)}: '+', '.join(C[c][1] for c in nue[:60])+('…' if len(nue)>60 else ''),f'Salen {len(sal)} (ya no cotizan en una bolsa grande o sin cuentas recientes): '+', '.join(sal[:60])+('…' if len(sal)>60 else ''),f'Cambian de veredicto {len(cam)} de {len(com)}:']+[f'  {C[c][1]} · {C[c][2]}: {v0[c]} → {v1[c]}' for c in sorted(cam,key=lambda c:C[c][1])[:400]]+(['','AVISOS']+NOTA[:40] if NOTA else [])
    t='\n'.join(T);print('\n'+'\n'.join(T[:14]),flush=True);open((a.cache if a.prueba else AQUI)+'/ultimo-informe.txt','w',encoding='utf-8').write(t+'\n')
    if a.json:
        os.makedirs(a.json,exist_ok=True)
        for k,o in(('empresas',emp),('sectores',S),('historia',his),('resumen',res)): json.dump(o,open(f'{a.json}/{k}.json','w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
    if not bien: raise SystemExit('No se ha cambiado analizador.html: hay comprobaciones que fallan.')
    if a.prueba: print('Prueba: analizador.html no se toca.');return
    for k,o in(('empresas',emp),('sectores',S),('historia',his),('resumen',res)): h=mete(h,k,o)
    open(a.html+'.nuevo','w',encoding='utf-8').write(h);x=open(a.html+'.nuevo',encoding='utf-8').read();assert len(saca(x,'empresas')['filas'])==len(E) and saca(x,'sectores')['fecha']==hoy;os.replace(a.html+'.nuevo',a.html);print(f'Hecho: analizador.html al día ({os.path.getsize(a.html)/1e6:.1f} MB). Sube también el número de VERSION en sw.js, para que los móviles bajen la nueva.')
if __name__=='__main__': main()
