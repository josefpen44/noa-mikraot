import re,json
files={'1':'c5454190-_____1_____________','2':'d395f6e2-_____2_____________','3':'5da66193-_____3_____________','4':'1da1b705-_____4_____________'}
allq=[]
for n,f in files.items():
    paras=[re.sub(r'\s+',' ',p).strip() for p in open(f'/tmp/src/{f}.txt').read().split('\n\n') if p.strip()]
    cur=None;qs=[]
    for p in paras:
        m=re.match(r'^(\d+)\.\s+(.*)$',p)
        if m: cur={'q':m.group(2),'a':'','src':'exam'+n};qs.append(cur)
        elif cur: cur['a']+=(' ' if cur['a'] else '')+p
    print(n,len(qs),[q['q'][:20] for q in qs if not q['a']])
    allq+=qs
json.dump(allq,open('/tmp/work/qa_exams.json','w'),ensure_ascii=False,indent=0)
