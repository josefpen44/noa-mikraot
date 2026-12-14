import re
def fixline(l):
    l=l.strip()
    m=re.match(r'^([?.:!,]+)(.*)$',l)
    if m: l=m.group(2).strip()+m.group(1)
    l=re.sub(r' ([,.:;!?])(?=\S)',r'\1 ',l)
    l=re.sub(r'(?<=\S) -(?=\S)',r'- ',l)
    l=re.sub(r'(^|\s)(\d+)(?=[א-ת])',r'\1\2 ',l)
    l=re.sub(r'\(\)(\d{4})',r'(\1)',l)
    l=re.sub(r'\s+',' ',l)
    return l.strip()
def fix(t): return ' '.join(fixline(x) for x in t.split('\n') if x.strip())
