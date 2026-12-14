import json,re,math,collections,sys
sys.path.insert(0,'/tmp/work'); from fix import fixline
S=open('/tmp/src/mikraot_summary.txt').read().split('\n')
def rng(a,b): return '\n'.join(S[a-1:b])
def readc(p):
    t=open(p).read(); return t
import glob
mil={k:readc(glob.glob(f'/tmp/src/{p}*.c.txt')[0]) for k,p in [('weapon','0a69'),('firstaid','7d2d'),('topo','c6bd'),('tahkir','cd3e')]}
UNITS=[
 ('s1a','שער 1','יהודית ודמוקרטית ורשויות השלטון',rng(1,128),'mikraot'),
 ('s1b','שער 1','מוסדות המדינה וסמלים לאומיים',rng(129,294),'mikraot'),
 ('s2a','שער 2','תורה שבכתב ושבעל פה ומושגי יהדות',rng(295,444),'mikraot'),
 ('s2b','שער 2','לוח השנה, צומות ומועדים',rng(445,585),'mikraot'),
 ('s2c','שער 2','המיעוטים בישראל',rng(586,675),'mikraot'),
 ('s3a','שער 3','מהעת העתיקה ועד גירוש ספרד',rng(676,860),'mikraot'),
 ('s3b','שער 3','אמנציפציה וציונות',rng(861,979),'mikraot'),
 ('s4a','שער 4','עליית הנאצים והפתרון הסופי',rng(980,1091),'mikraot'),
 ('s4b','שער 4','הצלה, התנגדות וקהילות',rng(1092,1186),'mikraot'),
 ('s5a','שער 5','יישוב ישן וחדש, העליות והשמירה',rng(1187,1300),'mikraot'),
 ('s5b','שער 5','המנדט, המאבק והדרך להקמה',rng(1301,1421),'mikraot'),
 ('s6a','שער 6','עלייה, קליטה ואירועים במדינה',rng(1422,1569),'mikraot'),
 ('s6b','שער 6','נשיאי המדינה',rng(1570,1845),'mikraot'),
 ('s6c','שער 6','ראשי הממשלה',rng(1846,2139),'mikraot'),
 ('s6d','שער 6','הרמטכ"לים',rng(2140,2330),'mikraot'),
 ('s7a','שער 7','ארגוני שמירה, מחתרות ומלחמת העצמאות',rng(2331,2468),'mikraot'),
 ('s7b','שער 7','מסיני ועד יום הכיפורים ואנטבה',rng(2469,2650),'mikraot'),
 ('s7c','שער 7','מאופרה ועד צוק איתן',rng(2651,len(S)),'mikraot'),
 ('weapon','צבאי','נשק M16 ועקרונות הקליעה',mil['weapon'],'military'),
 ('firstaid','צבאי','עזרה ראשונה',mil['firstaid'],'military'),
 ('topo','צבאי','טופוגרפיה וניווט',mil['topo'],'military'),
 ('tahkir','צבאי','מבנה דו"ח תחקיר',mil['tahkir'],'military'),
]
PRE='והבלמשכ'
def toks(s):
    out=[]
    for w in re.findall(r'[א-ת"\'A-Za-z0-9]+',s):
        w=w.strip('"\'')
        if len(w)<2: continue
        out.append(w)
        if len(w)>3 and w[0] in PRE: out.append(w[1:])
        if len(w)>4 and w[0] in PRE and w[1] in PRE: out.append(w[2:])
    return out
utok=[collections.Counter(toks(u[3])) for u in UNITS]
df=collections.Counter()
for c in utok:
    for w in c: df[w]+=1
N=len(UNITS)
WEAP=re.compile(r'M16|נשק|ירי|יורה|מעצור|מחסנית|הדק|קליע|איפוס|נפ"מ|כוונת|רובה|כדור|קת |מקבץ|שושנה|נוקר|להב|חרירית|רוס"ר|מצב אפס|עלרוד|צידוד|עקרונות הקליעה')
FA=re.compile(r'פצוע|דימום|חסם עורקים|הכרה|נשימה|ח"ע|עזרה ראשונה|שטף דם|משולש החיים|SABC|טראומה|כוויה|החייאה|הלם|דם ')
TOPO=re.compile(r'מפה|קווי גובה|כיפה|אוכף|שלוחה|גיא |מדרון|טופוגרפ|נ"צ|ניווט|קו גובה|תבליט|תכסית')
TAH=re.compile(r'תחקיר')
def classify(text):
    if TAH.search(text): return 'tahkir'
    if TOPO.search(text): return 'topo'
    if FA.search(text) and not re.search('מגילת|שואה',text): return 'firstaid'
    if WEAP.search(text) and not re.search(r'הסכמי שביתת נשק|מלחמ|מבצע|ארגון',text): return 'weapon'
    tw=toks(text);best=None;bs=0
    for i,c in enumerate(utok):
        if UNITS[i][4]=='military': continue
        s=sum(math.log(1+c[w])*math.log(N/df[w]) for w in set(tw) if w in c)
        if s>bs: bs=s;best=UNITS[i][0]
    return best or 's1a'
def norm(s):
    s=s.replace("''",'"').replace('״','"').replace('׳',"'")
    s=re.sub(r'\s+',' ',s).strip()
    return s
bank=[];seen=set()
def key(q): return re.sub(r'[^א-ת0-9]','',q)[:60]
def add(q,real=False):
    q['q']=norm(q['q'])
    if 'opts' in q:
        q['opts']=[norm(o) for o in q['opts']]
        if not q['ans'] or len(q['opts'])<2: return
    k=key(q['q'])+('|'+key(' '.join(sorted(q.get('opts',[])))) if 'opts' in q else '')
    if k in seen: return
    seen.add(k)
    text=q['q']+' '+' '.join(q.get('opts',[]))+' '+q.get('a','')
    q['t']=q.get('t') or classify(text)
    if real: q['real']=1
    bank.append(q)
# real image questions
for line in open('/tmp/work/img_qs.txt'):
    p=[x.strip() for x in line.strip().split('|')]
    if len(p)<3: continue
    opts=[x.lstrip('*') for x in p[1:]]; ans=[i for i,x in enumerate(p[1:]) if x.startswith('*')]
    q=re.sub(r'\s*\((בחרי \d|גרסה ב\')\)','',p[0])
    add({'q':q,'opts':opts,'ans':ans,'src':'real'},True)
for f in ['qa1','qa_a','qa_m16','qa_paz']:
    for q in json.load(open(f'/tmp/work/{f}.json')):
        if q.get('open'):
            if q.get('a'): add({'q':q['q'],'a':q['a'].strip(),'src':q['src']})
            continue
        q.pop('page',None); q.pop('note',None) if not q.get('note') else None
        add(q)
for q in json.load(open('/tmp/work/qa_exams.json')):
    add({'q':q['q'],'a':q['a'],'src':q['src'],'exam':q['src']},True)
for q in json.load(open('/tmp/work/qa_ktuvot.json')):
    if q['a'] and not q['a'].endswith('?') and len(q['a'])>1: add({'q':q['q'],'a':q['a'],'src':'ktuvot'})
for q in json.load(open('/tmp/work/order_qs.json')):
    q['t']=q.pop('topic'); add(q,True)
cnt=collections.Counter(q['t'] for q in bank)
print(len(bank), sum(1 for q in bank if 'opts' in q),'mc', sum(1 for q in bank if 'a' in q),'open')
for u in UNITS: print(u[0],u[2],cnt[u[0]])
units=[{'id':u[0],'gate':u[1],'name':u[2],'text':u[3],'kind':u[4]} for u in UNITS]
json.dump({'units':units,'bank':bank},open('/tmp/work/data.json','w'),ensure_ascii=False)

# clean unit texts and add explanation snippets
for u in units:
    lines=[fixline(l) for l in u['text'].split('\n')]
    u['text']='\n'.join(l for l in lines if l and not re.fullmatch(r'\d+',l) and 'הכנה לקצונה' not in l)
usents={}
for u in units:
    t=re.sub(r'\n(?=[^\n]{0,40}\n)',' ',u['text'])
    ss=[s.strip() for s in re.split(r'(?<=[.!?])\s+|\n',t) if len(s.strip())>25]
    usents[u['id']]=ss
allsents=[(uid,s,set(toks(s))) for uid,ss in usents.items() for s in ss]
for i,q in enumerate(bank):
    q['id']=i
    if 'opts' in q: ans=' '.join(q['opts'][j] for j in q['ans'])
    elif 'a' in q: ans=q['a']
    else: continue
    at=set(toks(ans)); qt=set(toks(q['q']))
    best=None;bs=0
    for uid,s,st in allsents:
        sc=sum(math.log(N/df[w]) if w in df else 1.5 for w in at&st)*2+sum(math.log(N/df[w]) if w in df else 1 for w in qt&st)+(1 if uid==q['t'] else 0)
        if sc>bs: bs=sc;best=s
    if best and bs>6: q['x']=best[:260]
for q in bank: q.pop('src',None) if q.get('src') in ('mikraot_qa',) else None
out={'units':units,'bank':bank}
s=json.dumps(out,ensure_ascii=False,separators=(',',':'))
open('/tmp/site/data.js','w').write('window.DATA='+s+';')
print('size',len(s.encode()), sum(1 for q in bank if 'x' in q))
