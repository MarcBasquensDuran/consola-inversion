# Saca las cuentas anuales de una empresa de la SEC en el formato del informe (cifras en millones)
import json,datetime as dt
from deuda import deuda
FL={'ventas':['Revenues','RevenueFromContractWithCustomerExcludingAssessedTax','SalesRevenueNet','RevenueFromContractWithCustomerIncludingAssessedTax','SalesRevenueGoodsNet','Revenue','RevenuesNetOfInterestExpense','RegulatedAndUnregulatedOperatingRevenue','RegulatedOperatingRevenue','ElectricUtilityRevenue','OilAndGasRevenue','RealEstateRevenueNet','HomeBuildingRevenue','HealthCareOrganizationRevenue','SalesRevenueServicesNet','RevenueMineralSales'],'bruto':['GrossProfit'],'operativo':['OperatingIncomeLoss','ProfitLossFromOperatingActivities'],'neto':['NetIncomeLoss','ProfitLoss','NetIncomeLossAvailableToCommonStockholdersBasic','ProfitLossAttributableToOwnersOfParent'],'caja_negocio':['NetCashProvidedByUsedInOperatingActivities','NetCashProvidedByUsedInOperatingActivitiesContinuingOperations','CashFlowsFromUsedInOperatingActivities'],'inversion':['PaymentsToAcquirePropertyPlantAndEquipment','PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities','PaymentsToAcquireProductiveAssets'],'financiacion':['NetCashProvidedByUsedInFinancingActivities','NetCashProvidedByUsedInFinancingActivitiesContinuingOperations','CashFlowsFromUsedInFinancingActivities'],'amortizacion':['DepreciationDepletionAndAmortization','DepreciationAmortizationAndAccretionNet','DepreciationAndAmortization','DepreciationAmortizationAndOther','Depreciation'],'intereses':['InterestExpense','InterestExpenseDebt','InterestExpenseNonoperating'],'gastos_generales':['SellingGeneralAndAdministrativeExpense','GeneralAndAdministrativeExpense'],'recompras':['PaymentsForRepurchaseOfCommonStock'],'dividendos':['PaymentsOfDividendsCommonStock','PaymentsOfDividends','DividendsPaidClassifiedAsFinancingActivities'],'pago_en_acciones':['ShareBasedCompensation'],'deterioros':['GoodwillImpairmentLoss'],'acciones_medias':['WeightedAverageNumberOfSharesOutstandingBasic','WeightedAverageNumberOfShareOutstandingBasicAndDiluted','WeightedAverageShares']}
ANTES=['IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest','IncomeLossFromContinuingOperationsBeforeIncomeTaxesMinorityInterestAndIncomeLossFromEquityMethodInvestments']
ST={'activo':['Assets'],'activo_corriente':['AssetsCurrent','CurrentAssets'],'pasivo_corriente':['LiabilitiesCurrent','CurrentLiabilities'],'pasivo':['Liabilities'],'caja':['CashAndCashEquivalentsAtCarryingValue','CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents','Cash','CashAndCashEquivalents'],'inversiones_corto':['ShortTermInvestments','MarketableSecuritiesCurrent','AvailableForSaleSecuritiesDebtSecuritiesCurrent','AvailableForSaleSecuritiesCurrent'],'clientes':['AccountsReceivableNetCurrent'],'inventario':['InventoryNet','Inventories'],'inmovilizado':['PropertyPlantAndEquipmentNet','PropertyPlantAndEquipment'],'fondo_comercio':['Goodwill'],'vence_1a':['LongTermDebtMaturitiesRepaymentsOfPrincipalInNextTwelveMonths'],'vence_2a':['LongTermDebtMaturitiesRepaymentsOfPrincipalInYearTwo'],'alquileres':['OperatingLeaseLiability'],'alq_c':['OperatingLeaseLiabilityCurrent'],'alq_l':['OperatingLeaseLiabilityNoncurrent'],'pensiones':['DefinedBenefitPensionPlanLiabilitiesNoncurrent','PensionAndOtherPostretirementDefinedBenefitPlansLiabilitiesNoncurrent','PensionAndOtherPostretirementAndPostemploymentBenefitPlansLiabilitiesNoncurrent'],'fondos_propios':['StockholdersEquity','StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest','EquityAttributableToOwnersOfParent','Equity'],'reservas':['RetainedEarningsAccumulatedDeficit','RetainedEarnings']}
FORMS=('10-K','10-KT','10-K405','20-F','40-F','10-K/A','20-F/A')
def unidades(C,hoy=None):
    # algunas empresas declaran sus acciones en miles o en millones: se pone todo en la misma unidad
    v=[c['acciones_medias'] for c in C if c.get('acciones_medias')]
    if not v: return
    cab=lambda a,r:next((f for f in(1e3,1e6,1e-3,1e-6) if .2<a*f/r<5),None);ref=hoy if hoy and hoy>.02 and any(.1<a/hoy<10 or cab(a,hoy) for a in v) else sorted(v)[len(v)//2]
    for c in C:
        a=c.get('acciones_medias')
        if a and not .02<a/ref<50:
            f=cab(a,ref)
            if f: c['acciones_medias']=a*f
def portada(j):
    sh=[x for v in j.get('facts',{}).get('dei',{}).get('EntityCommonStockSharesOutstanding',{}).get('units',{}).values() for x in v if x['val']>0]
    return max(sh,key=lambda x:(x['end'],x['val']))['val']/1e6 if sh else None
def inversiones(rows,C):
    # algunas empresas cambian el nombre con el que publican sus inversiones a corto plazo: se buscan los otros nombres solo si otros años sí las publicó
    if not any(c.get('inversiones_corto') for c in C): return
    v=lambda t,e:next((x['val']/1e6 for x in sorted((x for x in rows(t) if x['end']==e and 'start' not in x),key=lambda x:x['filed'])),None)
    for c in C:
        if c.get('inversiones_corto') is not None: continue
        e,ca,to=c['cierre'],c.get('caja') or 0,(c.get('activo_corriente') or c.get('activo') or 0);j=v('CashCashEquivalentsAndShortTermInvestments',e);d=v('DebtSecuritiesCurrent',e);q=v('EquitySecuritiesFvNi',e)
        L=[j-ca if j else None,(d or 0)+(q or 0) if d else None,d,v('DebtSecuritiesAvailableForSaleExcludingAccruedInterestCurrent',e),v('OtherShortTermInvestments',e)];x=next((x for x in L if x and 0<x<=1.001*(to-ca)),None)
        if x: c['inversiones_corto']=x
def ventas_raras(C):
    # cero o negativo de golpe, o un año 10 veces menor que los dos de al lado en una empresa grande: error del documento, el dato falta
    for i,c in enumerate(C):
        v=c.get('ventas');a=C[i-1].get('ventas') if i else None;b=C[i+1].get('ventas') if i+1<len(C) else None
        if v is not None and ((v<0) or (v==0 and a and a>20 and (c.get('neto') or 0)>-5*a and (c.get('activo') or 0)>50 and (a>100 or c.get('clientes') or c.get('bruto') or c.get('inventario'))) or (a and b and a>200 and b>200 and v<.1*min(a,b))): c.pop('ventas')
def cuentas(j,n=6,rehace=True):
    fa=j.get('facts',{});g={**fa.get('ifrs-full',{}),**fa.get('us-gaap',{})};d_=fa.get('dei',{});D=dt.date.fromisoformat
    mon=None
    for t in('Assets',):
        u=g.get(t,{}).get('units',{});c={}
        for k,v in u.items(): c[k]=max([x['end'] for x in v if x['form'] in FORMS] or [''])
        if c: mon=max(c,key=lambda k:(c[k],k=='USD'))
    if not mon: return None
    def rows(t):
        return [x for k,v in g.get(t,{}).get('units',{}).items() if k in(mon,'shares') for x in v if x['form'] in FORMS]
    m={}
    for x in rows('Assets'): m[x['accn']]=max(m.get(x['accn'],('','')),(x['end'],x['filed']))
    ends={}
    for a,(e,f) in m.items():
        if e not in ends or f<ends[e]: ends[e]=f
    es=sorted(ends)[-n:];R={e:{'cierre':e,'presentado':ends[e]} for e in es}
    for S,flow in((FL,1),(ST,0)):
        for k,ts in S.items():
            for t in ts:
                b={}
                for x in rows(t):
                    if x['end'] not in R: continue
                    if flow:
                        if 'start' not in x or not 340<=(D(x['end'])-D(x['start'])).days<=385: continue
                    if x['end'] not in b or x['filed']<b[x['end']][0]: b[x['end']]=(x['filed'],x['val'])
                for e,(f,v) in b.items(): R[e].setdefault(k,v/1e6)
    # sin beneficio operativo publicado: beneficio antes de impuestos + intereses (se desvía menos de 3 puntos de margen en 3 de cada 4)
    ai={}
    for tg in ANTES:
        for x in rows(tg):
            if x['end'] in R and 'start' in x and 340<=(D(x['end'])-D(x['start'])).days<=385: ai.setdefault(x['end'],x['val']/1e6)
    if sum('operativo' in R[e] for e in es)<len(es)/2:
        for e in es: R[e].pop('operativo',None)
        for e,v in ai.items(): R[e]['operativo']=v+abs(R[e].get('intereses',0));R[e]['operativo_estimado']=1
    # ventas con otros nombres: solo si cuadran con el año de al lado; y si la fecha de inicio está mal puesta, la cifra mayor de ese cierre
    pral=set()
    for tg in FL['ventas'][:6]:
        for x in rows(tg):
            if x['end'] in R and 'start' in x and 340<=(D(x['end'])-D(x['start'])).days<=385: pral.add(x['end'])
    for i,e in enumerate(es):
        v=R[e].get('ventas');p=R[es[i-1]].get('ventas') if i else None
        if e not in pral and v and p and es[i-1] in pral and not .6<=v/p<=1.7: R[e].pop('ventas');v=None
        if v is None and p:
            q=[x['val']/1e6 for tg in FL['ventas'][:6] for x in rows(tg) if x['end']==e and x['form'] in FORMS]
            if q and .85<=max(q)/p<=1.2: R[e]['ventas']=max(q)
    for e,v in deuda(rows,set(R)).items():
        if v: R[e]['deuda_larga'],R[e]['deuda_corta']=v[0]/1e6,v[1]/1e6
    for r in R.values():
        if 'alquileres' not in r and ('alq_c' in r or 'alq_l' in r): r['alquileres']=r.get('alq_c',0)+r.get('alq_l',0)
        r.pop('alq_c',None);r.pop('alq_l',None)
        for k in('inversion','intereses','recompras','dividendos','deterioros'):
            if k in r: r[k]=abs(r[k])
    sh=[x for v in d_.get('EntityCommonStockSharesOutstanding',{}).get('units',{}).values() for x in v]
    port=None
    if sh:
        u=max(x['end'] for x in sh);port=(sum({x['val'] for x in sh if x['end']==u and x['accn']==max(y['accn'] for y in sh if y['end']==u)})/1e6,u)
    # 'Revenues' a veces trae solo un trozo: si el contrato con clientes es mucho mayor, ese es el total
    VT=FL['ventas'][:4];pri={}
    for t in VT:
        for x in rows(t):
            if x['end'] in R and 'start' in x and 340<=(D(x['end'])-D(x['start'])).days<=385:
                k=(t,x['end'])
                if k not in pri or x['filed']<pri[k]['filed']: pri[k]=x
    for e in es:
        w=[pri[(t,e)]['val']/1e6 for t in VT if (t,e) in pri];v=R[e].get('ventas')
        if w and v is not None and max(w)>1.5*max(v,0) and max(w)>5: R[e]['ventas']=max(w)
    # si un informe anual vuelve a contar las ventas del año anterior (por vender o separar una parte), se usan esas; las más viejas ya no se pueden comparar
    def rehecha(i):
        for t in VT:
            x=pri.get((t,es[i]))
            if not x or not R[es[i]].get('ventas') or abs(x['val']/1e6-R[es[i]]['ventas'])>.01*abs(R[es[i]]['ventas']): continue
            nue=lambda tg,e:next((y['val']/1e6 for y in rows(tg) if y['end']==e and y['accn']==x['accn'] and 'start' in y and 340<=(D(y['end'])-D(y['start'])).days<=385),None);a=nue(t,es[i-1]);b=R[es[i-1]].get('ventas')
            if a and b and abs(a/b-1)>.1: return t,nue
            if a: return None
        return None
    for i in range(len(es)-1,0,-1) if rehace else []:
        h=rehecha(i)
        if not h: continue
        t,nue=h
        for m_,e in enumerate(es[:i]):
            v=nue(t,e) if m_>=i-2 else None
            for k in('ventas','bruto','operativo'): R[e].pop(k,None)
            R[e]['ventas_rehechas']=1
            if v is not None:
                R[e]['ventas']=v
                for k in('bruto','operativo'):
                    q=next((z for z in(nue(tg,e) for tg in FL[k]) if z is not None),None)
                    if q is not None: R[e][k]=q
        break
    if port and not port[0]>0: port=None
    C=[R[e] for e in es];unidades(C,port[0] if port else None);ventas_raras(C);inversiones(rows,C);ult=[c['acciones_medias'] for c in C if c.get('acciones_medias')]
    # dos clases de acciones y en la portada solo una: el recuento sale mucho menor que la media, y ya pasaba el año anterior
    if ult and port and ult[-1]/port[0]>1.5:
        ra=[]
        for c in C[:-1][-3:]:
            z=sorted((x['end'],x['val']/1e6) for x in sh if 0<=(D(x['end'])-D(c['cierre'])).days<=150 and x['val']>0)
            if z and c.get('acciones_medias'):
                q=z[0][0];w=sum({v for e,v in z if e==q});ra.append(c['acciones_medias']/w)
        if ra and sorted(ra)[len(ra)//2]>1.5: port=(ult[-1],es[-1],'media')
    # recuento de acciones viejo (empresas con dos clases dejaron de darlo) o sin sentido: valen las medias del último año
    if ult and (not port or (D(es[-1])-D(port[1])).days>120 or port[0]<ult[-1]/2000): port=(ult[-1],es[-1],'media')
    pf=[(x['end'],x['val']) for v in d_.get('EntityPublicFloat',{}).get('units',{}).values() for x in v]
    return dict(nombre=j.get('entityName'),moneda=mon,cuentas=[R[e] for e in es],acciones_hoy=port,valor_flotante=max(pf) if pf else None)
