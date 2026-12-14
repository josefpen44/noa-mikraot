import sys,re,json,glob;sys.path.insert(0,'/tmp/work')
from lines import llines
L=llines('/mnt/user-data/uploads/30bea932-____________-1.pdf')
qs=[];cur=None;sec=''
for l in L:
    t=l['t']
    if not t or re.fullmatch(r'\d+',t): continue
    if t.startswith('שער'): sec=t;continue
    m=re.match(r'^(\d+)\s*\.\s*(.*)$',t)
    if m and (cur is None or cur.get('a') or not cur['q'].endswith(('?',':'))) and len(m.group(2))>3 and (cur is None or cur.get('a')):
        cur={'q':m.group(2),'a':'','src':'ktuvot','sec':sec};qs.append(cur);continue
    if cur is None: continue
    if not cur['a'] and not cur['q'].rstrip().endswith(('?',':')): cur['q']+=' '+t
    else: cur['a']+=(' ' if cur['a'] else '')+t
print(len(qs)); import random
for q in random.sample(qs,5): print(q)
print(sorted(set(q['sec'] for q in qs)))
json.dump(qs,open('/tmp/work/qa_ktuvot.json','w'),ensure_ascii=False,indent=0)
# docx
ex=[]
for f in sorted(glob.glob('/tmp/src/*docx*.txt'))+sorted(glob.glob('/tmp/src/*_____[1-4]*.txt')):
    pass
