"""Evaluate text-region grouping and independent Tesseract reads on fixed crops.

The labels are visual transcriptions, not source-provided ground truth.
Run `tune` before `heldout`; neither command mutates the source images.
"""
import io, json, math, os, subprocess, sys, time
from pathlib import Path
import numpy as np
from PIL import Image, ImageOps
from rapidocr_onnxruntime import RapidOCR

sys.path.insert(0, str(Path('ai/src').resolve()))
from localvision_ai.identifier import parse_tesseract_tsv

ROOT=Path('storage/plate-ocr-evaluation')
TUNE={3:'UW-3932',6:'BBX 3499',8:'XF 1521',9:'BEHM 927',10:'HV13 OTP',15:'GLENIE',18:'VK04 NMJ',21:'VI47 JAR'}
HELDOUT={48:'729-XRV',51:'81-ZF-JD',61:'BJ 03 LB',73:'6NCE831',76:'M20 CPR',77:'N HZ 1002',78:'CY-110-KS',79:'990 XWK',90:'10 000 51',93:'M PX 9357',94:'303-WVD',96:'PIW4215'}
# Crop 82 was later found visually ambiguous (V/W). Its expected text is unknown.

def distance(a,b):
    prev=list(range(len(b)+1))
    for i,x in enumerate(a,1):
        cur=[i]
        for j,y in enumerate(b,1): cur.append(min(cur[-1]+1,prev[j]+1,prev[j-1]+(x!=y)))
        prev=cur
    return prev[-1]

def row_candidate(rows):
    if not rows: return []
    boxes=[]
    for polygon,text,score in rows:
        x=[p[0] for p in polygon];y=[p[1] for p in polygon]
        boxes.append({'box':[min(x),min(y),max(x),max(y)],'text':text,'score':float(score)})
    # Select the text line occupying the greatest combined detected character area.
    clusters=[]
    for word in sorted(boxes,key=lambda w:(w['box'][1]+w['box'][3])/2):
        x1,y1,x2,y2=word['box']; cy=(y1+y2)/2; height=y2-y1
        cluster=next((c for c in clusters if abs(c['center']-cy)<=0.5*max(c['height'],height)),None)
        if cluster is None: cluster={'center':cy,'height':height,'words':[]};clusters.append(cluster)
        cluster['words'].append(word)
    best=max(clusters,key=lambda c:sum((w['box'][2]-w['box'][0])*(w['box'][3]-w['box'][1]) for w in c['words']))
    return sorted(best['words'],key=lambda w:w['box'][0])

def tesseract(image):
    buf=io.BytesIO();image.save(buf,format='PNG')
    exe=os.environ.get('LOCALVISION_TESSERACT','tesseract')
    out=subprocess.run([exe,'stdin','stdout','-l','eng','--psm','7','tsv'],input=buf.getvalue(),capture_output=True,timeout=20,check=False)
    return parse_tesseract_tsv(out.stdout.decode('utf8',errors='replace'))

def main():
    which=sys.argv[1]; samples=TUNE if which=='tune' else HELDOUT
    engine=RapidOCR(); manifest=json.loads((ROOT/'crops.json').read_text(encoding='utf8'))
    assert len({manifest[i]['sha256'] for i in (*TUNE,*HELDOUT)})==len(TUNE)+len(HELDOUT)
    report=[]
    for ident,expected in samples.items():
        image=Image.open(ROOT/f'crop-{ident:03}.png').convert('RGB')
        start=time.perf_counter(); rows,_=engine(np.asarray(image)[:,:,::-1].copy()); words=row_candidate(rows or [])
        rapid=' '.join(w['text'] for w in words); tess=[]
        for word in words:
            x1,y1,x2,y2=word['box']; x1=max(0,math.floor(x1)-2);y1=max(0,math.floor(y1)-2);x2=min(image.width,math.ceil(x2)+2);y2=min(image.height,math.ceil(y2)+2)
            wordim=image.crop((x1,y1,x2,y2)).convert('L');wordim=ImageOps.autocontrast(wordim)
            if wordim.height<80: wordim=wordim.resize((round(wordim.width*80/wordim.height),80),Image.Resampling.LANCZOS)
            result=tesseract(ImageOps.expand(wordim,border=8,fill='white'));tess.append(result)
        text=' '.join(t['text'] for t in tess).strip()
        row={'id':ident,'expected':expected,'rapid_full':' '.join(r[1] for r in rows or []),'rapid_row':rapid,'rapid_word_scores':[w['score'] for w in words], 'tesseract_row':text,'tesseract_word_scores':[t['confidence'] for t in tess], 'rapid_exact':rapid.casefold()==expected.casefold(), 'tesseract_exact':text.casefold()==expected.casefold(), 'agreement':bool(rapid) and rapid.casefold()==text.casefold(), 'edit_distance':distance(rapid.casefold(),expected.casefold()),'seconds':round(time.perf_counter()-start,2)}
        report.append(row);print(json.dumps(row,ensure_ascii=False),flush=True)
    (ROOT/f'consensus-{which}.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
    print('TOTAL',len(report),'rapid exact',sum(r['rapid_exact'] for r in report),'tesseract exact',sum(r['tesseract_exact'] for r in report),'agree',sum(r['agreement'] for r in report),'correct agreement',sum(r['agreement'] and r['rapid_exact'] for r in report))
if __name__=='__main__': main()
