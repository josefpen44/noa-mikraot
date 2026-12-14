import subprocess,re,json,sys
sys.path.insert(0,'/tmp/work'); from fix import fix
f='/mnt/user-data/uploads/e6bcf807-mikraot_qa.pdf'
out=[];last=None;mis=[]
for pg in range(1,69):
    t=subprocess.run(['pdftotext','-f',str(pg),'-l',str(pg),f,'-'],capture_output=True,text=True).stdout
    t=re.sub('[‪-‮‎‏]','',t)
    toks=[x.strip() for x in re.split(r'\n\s*\n',t) if x.strip()]
    blocks=[];qs=[];lab=None;cur=None;cont=[]
    for x in toks:
        if x.split()==['answers','type']: x='type'
        if x in('answers','question','answer'): continue
        if x=='type': cur=[];blocks.append(cur);continue
        if x in('true','false'): lab=(x=='true');continue
        if lab is not None:
            (cur if cur is not None else cont).append([fix(x),lab]);lab=None
        else: qs.append(fix(x))
    if cont and last: last['opts']+= [c[0] for c in cont]; last['ans']+=[len(last['opts'])-len(cont)+i for i,c in enumerate(cont) if c[1]]
    if len(qs)!=len(blocks): mis.append((pg,len(qs),len(blocks),qs))
    if len(qs)!=len(blocks): last=None; continue
    for qq,b in zip(qs,blocks):
        last={'q':qq,'opts':[x[0] for x in b],'ans':[i for i,x in enumerate(b) if x[1]],'src':'mikraot_qa','page':pg}; out.append(last)
json.dump(out,open('/tmp/work/qa1.json','w'),ensure_ascii=False,indent=0)
print(len(out))
for m in mis: print(m)
print(sum(1 for o in out if len(o['ans'])!=1))
