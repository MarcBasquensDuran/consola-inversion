#!/usr/bin/env python3
"""Mapas de sector y casos parecidos de la pestaña «Situaciones», que van dentro de analizador.html.

    python3 herramientas/situaciones.py saca   mapas.json     los copia a un archivo para editarlos
    python3 herramientas/situaciones.py cifras mapas.json     pone al día las cifras oficiales (FRED)
    python3 herramientas/situaciones.py mete   mapas.json     los comprueba y los guarda en analizador.html

Cada sector: id, n, sic (códigos de actividad), fecha, caduca, como, frena, cifras, fuerzas.
Cada fuerza: t, tipo (norma, ciclo, miedo, tecnologia), signo (1 a favor, -1 en contra), estado, fecha
(AAAA-MM-DD o vacía), aprox, caso (id de un caso o vacío), gana, pierde, precio, fuentes [t, url, fecha, nivel].
Cada caso: id, g (grupo), n, p [mínimo, máximo] o null, nivel (A-D), plazo, dato, url, ojo."""
import sys,os,re,json,gzip,base64,subprocess,csv,io,datetime as dt
AQUI=os.path.dirname(os.path.abspath(__file__));HTML=os.environ.get('ANALIZADOR',AQUI+'/../analizador.html');RE=re.compile(r'(<script type="text/plain" id="d-situaciones">)([^<]*)(</script>)')
FE=re.compile(r'^\d{4}-\d\d-\d\d$')
def saca(h): return json.loads(gzip.decompress(base64.b64decode(RE.search(h)[2])))
def serie(u):
    k=u.rstrip('/').split('/')[-1];t=subprocess.run(['curl','-sf','-m','60','https://fred.stlouisfed.org/graph/fredgraph.csv?id='+k],capture_output=True,text=True,check=True).stdout
    V={r[0][:7]:float(r[1]) for r in list(csv.reader(io.StringIO(t)))[1:] if len(r)>1 and r[1] not in('','.')};m=max(V);a,b=int(m[:4]),m[5:]
    # por fecha y no contando filas: a veces falta un mes
    def hace(n):
        y=f'{a-n}-{b}'
        if y not in V: y=max(x for x in V if x<y)
        return round(V[m]/V[y]-1,3)
    return dict(v=round(V[m],1),mes=m,a1=hace(1),a5=hace(5))
def falla(D):
    M=[];ids={c['id'] for c in D['casos']};pon=lambda c,t:M.append(t) if not c else None;url=lambda u:str(u).startswith('https://')
    for c in D['casos']:
        pon(all(c.get(k) for k in('id','g','n','dato','plazo')),f"caso {c.get('id')}: le falta un campo");p=c.get('p');pon(p is None or (len(p)==2 and 0<=p[0]<=p[1]<=1),f"caso {c['id']}: probabilidad mal puesta");pon(c.get('nivel') in('A','B','C','D'),f"caso {c['id']}: nivel mal puesto");pon(not c.get('url') or url(c['url']),f"caso {c['id']}: enlace mal puesto")
    pon(len(ids)==len(D['casos']),'hay casos repetidos')
    for s in D['sectores']:
        pon(all(s.get(k) for k in('id','n','sic','como','frena','fecha','caduca','fuerzas')),f"sector {s.get('n')}: le falta un campo");pon(FE.match(s.get('caduca','')) and FE.match(s.get('fecha','')),f"sector {s['n']}: fechas mal puestas")
        for c in s.get('cifras',[]): pon(all(k in c for k in('n','v','mes','a1','a5')) and url(c.get('url','')),f"{s['n']}: cifra incompleta, {c.get('n')}")
        for f in s['fuerzas']:
            n=f"{s['n']}, «{f.get('t')}»";pon(all(f.get(k) for k in('t','tipo','estado','precio')) and (f.get('gana') or f.get('pierde')) and f.get('signo') in(1,-1),n+': le falta un campo');pon(not f.get('caso') or f['caso'] in ids,n+': ese caso no existe');pon(not f.get('fecha') or FE.match(f['fecha']),n+': fecha mal puesta')
            pon(bool(f.get('fuentes')) and all(url(x.get('url','')) and FE.match(x.get('fecha','')) and x.get('nivel') in('A','B','C','D') for x in f['fuentes']),n+': sin fuente completa')
    return M
def main():
    if len(sys.argv)!=3 or sys.argv[1] not in('saca','cifras','mete'): raise SystemExit(__doc__)
    q,f=sys.argv[1:]
    if q=='saca': D=saca(open(HTML,encoding='utf-8').read());json.dump(D,open(f,'w',encoding='utf-8'),ensure_ascii=False,indent=1);print('Guardado en',f,'·',len(D['sectores']),'sectores y',len(D['casos']),'casos');return
    D=json.load(open(f,encoding='utf-8'))
    if q=='cifras':
        for s in D['sectores']:
            for c in s.get('cifras',[]):
                try: n=serie(c['url'])
                except Exception as e: print('SIN CAMBIAR',c['n'],type(e).__name__);continue
                print(c['n'],':',c.get('v'),c.get('mes'),'->',n['v'],n['mes']);c.update(n)
        json.dump(D,open(f,'w',encoding='utf-8'),ensure_ascii=False,indent=1);return
    M=falla(D)
    if M: raise SystemExit('No se ha guardado:\n- '+'\n- '.join(M))
    h=open(HTML,encoding='utf-8').read();b=base64.b64encode(gzip.compress(json.dumps(D,ensure_ascii=False,separators=(',',':')).encode(),9,mtime=0)).decode();x=RE.sub(lambda m:m[1]+b+m[3],h,count=1);assert saca(x)==D
    open(HTML+'.nuevo','w',encoding='utf-8').write(x);os.replace(HTML+'.nuevo',HTML);print('Hecho. Falta subir el número de VERSION en sw.js.')
if __name__=='__main__': main()
