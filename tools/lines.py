import subprocess,re,sys,pdfplumber,html
sys.path.insert(0,'/tmp/work'); from fix import fixline
def lines(pdf):
    x=subprocess.run(['pdftotext','-bbox-layout',pdf,'-'],capture_output=True,text=True).stdout
    p=pdfplumber.open(pdf)
    out=[]
    pages=re.findall(r'<page width="([\d.]+)" height="([\d.]+)">(.*?)</page>',x,re.S)
    for pi,(w,h,body) in enumerate(pages):
        pg=p.pages[pi]
        chars=pg.chars
        hl=[r for r in pg.rects if r.get('non_stroking_color') and len(r['non_stroking_color'])==3 and r['non_stroking_color'][2]<0.5 and r['non_stroking_color'][0]>0.8]
        for lm in re.finditer(r'<line xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">(.*?)</line>',body,re.S):
            x0,y0,x1,y1=map(float,lm.groups()[:4])
            words=[html.unescape(wd) for wd in re.findall(r'>([^<]*)</word>',lm.group(5))]
            txt=' '.join(words)
            txt=re.sub('[‪-‮‎‏]','',txt)
            cs=[c for c in chars if c['x0']>=x0-1 and c['x1']<=x1+1 and c['top']>=y0-2 and c['bottom']<=y1+2 and c['text'].strip()]
            n=len(cs) or 1
            bold=sum('Bold' in c['fontname'] for c in cs)/n
            col=lambda c: c.get('non_stroking_color')
            red=sum(1 for c in cs if col(c) and len(col(c))==3 and col(c)[0]>0.5 and col(c)[1]<0.3)/n
            hi=any(r['x0']<x1 and r['x1']>x0 and r['top']<y1 and r['bottom']>y0 for r in hl)
            out.append(dict(p=pi+1,t=fixline(txt),raw=txt,bold=round(bold,2),red=round(red,2),hl=hi,y=y0))
    return out
if __name__=='__main__':
    for l in lines(sys.argv[1])[:int(sys.argv[2])]: print(l['p'],l['bold'],l['red'],l['hl'],l['t'])

MIR={'(':')',')':'(','[':']',']':'[','<':'>','>':'<'}
def v2l(s):
    r=''.join(MIR.get(c,c) for c in s[::-1])
    r=re.sub(r'[A-Za-z0-9][A-Za-z0-9/.:%,\-+]*[A-Za-z0-9]',lambda m:m.group(0)[::-1],r)
    return r
def llines(pdf):
    L=lines(pdf)
    for l in L: l['t']=fixline(v2l(l['raw']))
    return L
