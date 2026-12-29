# Deuda total de cada cierre. Devuelve (larga, corta) o None si no aparece en ninguna etiqueta
LARGA=['LongTermDebtNoncurrent','LongTermDebtAndCapitalLeaseObligations','NoncurrentPortionOfNoncurrentBorrowings','LongtermBorrowings']
TOTAL=['LongTermDebt','LongTermDebtAndCapitalLeaseObligationsIncludingCurrentMaturities','DebtAndCapitalLeaseObligations','DebtLongtermAndShorttermCombinedAmount','Borrowings','DebtInstrumentCarryingAmount','LongTermNotesPayable','SeniorLongTermNotes','SeniorNotes','LongTermNotesAndLoans','ConvertibleLongTermNotesPayable','ConvertibleNotesPayableNoncurrent','LongTermLineOfCredit','LongTermLoansPayable','ConvertibleNotesPayable','NotesPayable','LineOfCredit','SecuredDebt','UnsecuredDebt','OtherLongTermDebtNoncurrent','OtherLongTermDebt']
CORTA=['DebtCurrent','LongTermDebtCurrent','LongTermDebtAndCapitalLeaseObligationsCurrent','CurrentPortionOfNoncurrentBorrowings','LongTermNotesPayableCurrent','NotesPayableCurrent','ConvertibleNotesPayableCurrent','LinesOfCreditCurrent','LoansPayableCurrent']
MAS=['ShortTermBorrowings','CommercialPaper','OtherShortTermBorrowings','ShorttermBorrowings']
def deuda(rows,ends):
    T={}
    for t in LARGA+TOTAL+CORTA+MAS:
        b={}
        for x in rows(t):
            if x['end'] in ends and 'start' not in x and (x['end'] not in b or x['filed']<b[x['end']][0]): b[x['end']]=(x['filed'],x['val'])
        T[t]={e:v for e,(f,v) in b.items()}
    p=lambda L,e:next(((t,T[t][e]) for t in L if e in T[t] and T[t][e] is not None),None);o={}
    for e in ends:
        l,t,c,m=p(LARGA,e),p(TOTAL,e),p(CORTA,e),p(MAS,e)
        if not(l or t or c or m): o[e]=None;continue
        if l: lg=l[1];st=(c[1] if c else 0)+(m[1] if m and not(c and c[0]=='DebtCurrent') else 0)
        elif t: lg=t[1];st=0 if t[0] in TOTAL[1:5] else (m[1] if m else 0)
        else: lg=0;st=(c[1] if c else 0)+(m[1] if m and not(c and c[0]=='DebtCurrent') else 0)
        # si el total declarado es mucho mayor que lo sumado, manda el total
        g=max([T[k][e] for k in TOTAL[:4] if e in T[k]] or [0])
        if g>1.5*(lg+st) and g>0: lg,st=g-min(st,g),min(st,g)
        o[e]=(max(lg,0),max(st,0))
    return o
