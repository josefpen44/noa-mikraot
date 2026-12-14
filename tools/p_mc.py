import sys,re,json;sys.path.insert(0,'/tmp/work')
from lines import llines
U='/mnt/user-data/uploads/'
LET='אבגדהוזח'
def parse(f,qre,ore,correct,src,skip=()):
    L=llines(U+f);qs=[];cur=None;mode=None
    for l in L:
        t=l['t']
        if not t or t in skip or re.fullmatch(r'\d+',t): continue
        m=re.match(qre,t);o=re.match(ore,t)
        if o and cur is not None and not (m and mode!='q'):
            cur['opts'].append(o.group(1).strip());cur['_c'].append(correct(l));mode='o';continue
        if m:
            cur={'q':m.group(1).strip(),'opts':[],'_c':[],'src':src,'note':''};qs.append(cur);mode='q';continue
        if cur is None: continue
        if t.startswith('הערה'): cur['note']+=t;continue
        if mode=='o': cur['opts'][-1]+=' '+t; cur['_c'][-1]=cur['_c'][-1] or correct(l)
        elif mode=='q': cur['q']+=' '+t
        else: cur.setdefault('a','');cur['a']+=' '+t
        if mode=='q' and cur['q'].rstrip().endswith('?'): mode='a'
    out=[]
    for q in qs:
        if q['opts']:
            q['ans']=[i for i,c in enumerate(q['_c']) if c]
        else:
            q['open']=True
        del q['_c']
        out.append(q)
    return out
m16=parse('5a14798a-______-___________________M16.docx.pdf',r'^\(?(\d+)\)\s*(.*)$'.replace(r'(\d+)\)\s*(.*)',r'\d+\)\s*(.*)'),r'^[אבגדהו]\.\s*(.*)$',lambda l:l['bold']>0.6,'m16')
a=parse('17ceca18-__________________.pdf',r'^\d+\s*\.\s*(.*)$',r'^[אבגדהו]\s*\.\s*(.*)$',lambda l:l['red']>0.5,'shealot_mikraot',skip=('בס"ד',))
paz=parse('c56448dc-___________-____.pdf',r'^([^-].*)$',r'^-\s*(.*)$',lambda l:l['hl'],'paz',skip=('מאגר שאלות פ"ז',))
for name,d in [('m16',m16),('a',a),('paz',paz)]:
    mc=[q for q in d if q['opts']]
    print(name,len(d),'mc',len(mc),'noans',sum(1 for q in mc if not q['ans']),'open',sum(1 for q in d if q.get('open')))
    json.dump(d,open(f'/tmp/work/qa_{name}.json','w'),ensure_ascii=False,indent=0)
import random
for q in random.sample(m16,4)+random.sample(a,2)+random.sample(paz,3): print(q)
