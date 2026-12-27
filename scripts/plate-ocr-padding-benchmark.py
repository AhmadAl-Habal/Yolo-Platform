"""Exploratory 5% detection-box padding on tuning samples only."""
import io
import json
import math
import subprocess
import sys
from pathlib import Path
from PIL import Image

sys.path.insert(0, str(Path('ai/src').resolve()))
from localvision_ai.identifier import parse_tesseract_tsv

root = Path('storage/plate-ocr-evaluation')
items = json.loads((root / 'crops.json').read_text(encoding='utf8'))
samples = {3:'UW-3932', 6:'BBX 3499', 8:'XF 1521', 9:'BEHM 927', 10:'HV13 OTP', 15:'GLENIE', 18:'VK04 NMJ', 21:'VI47 JAR'}
executable = sys.argv[1] if len(sys.argv) > 1 else 'tesseract'
rows = []
for ident, expected in samples.items():
    entry=items[ident]; x1,y1,x2,y2=entry['box']; dx=(x2-x1)*.05; dy=(y2-y1)*.05
    image=Image.open(entry['source']).convert('RGB')
    crop=image.crop((max(0,math.floor(x1-dx)),max(0,math.floor(y1-dy)),min(image.width,math.ceil(x2+dx)),min(image.height,math.ceil(y2+dy))))
    data=io.BytesIO(); crop.save(data,format='PNG')
    for psm in (7,11):
        result=subprocess.run([executable,'stdin','stdout','-l','eng','--psm',str(psm),'tsv'],input=data.getvalue(),capture_output=True,timeout=20,check=False)
        ocr=parse_tesseract_tsv(result.stdout.decode('utf8',errors='replace'))
        rows.append({'id':ident,'psm':psm,'expected':expected,'ocr':ocr,'exact':ocr['text'].casefold()==expected.casefold()})
(root/'padding-tune.json').write_text(json.dumps(rows,indent=2),encoding='utf8')
for psm in (7,11): print('psm',psm,'exact',sum(row['exact'] for row in rows if row['psm']==psm),'/',len(samples))
