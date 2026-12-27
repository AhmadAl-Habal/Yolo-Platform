import json, sys, time
from pathlib import Path
root=Path('storage/plate-ocr-evaluation')
from rapidocr_onnxruntime import RapidOCR
tune={3:'UW-3932',6:'BBX 3499',8:'XF 1521',9:'BEHM 927',10:'HV13 OTP',15:'GLENIE',18:'VK04 NMJ',21:'VI47 JAR'}
evaluation={50:'B 76 ZHN',54:'L328 DFP',63:'6EVY261',72:'BT11 AHV',88:'219108'}
which=sys.argv[1]; samples=tune if which=='tune' else evaluation
engine=RapidOCR(); rows=[]
for ident,expected in samples.items():
    start=time.perf_counter(); result,_=engine(str(root/f'crop-{ident:03}.png'))
    words=[item[1] for item in result or []]; scores=[item[2] for item in result or []]; text=' '.join(words)
    row={'id':ident,'expected':expected,'text':text,'scores':scores,'exact':text.casefold()==expected.casefold(),'seconds':round(time.perf_counter()-start,3)}
    rows.append(row);print(row,flush=True)
(root/f'rapid-{which}.json').write_text(json.dumps(rows,indent=2),encoding='utf8')
print('exact',sum(r['exact'] for r in rows),'/',len(rows))
