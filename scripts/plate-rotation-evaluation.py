"""Explore modest fixed rotations on tuning samples only; no source changes."""
import json, sys, time
from pathlib import Path
from importlib import import_module
import numpy as np
from PIL import Image
from rapidocr_onnxruntime import RapidOCR

m=import_module('plate-consensus-evaluation'); root=Path('storage/plate-ocr-evaluation'); engine=RapidOCR(); rows=[]
for ident,expected in m.TUNE.items():
    original=Image.open(root/f'crop-{ident:03}.png').convert('RGB')
    for angle in (-5,5):
        image=original.rotate(angle,expand=True,fillcolor='white',resample=Image.Resampling.BICUBIC)
        start=time.perf_counter(); result,_=engine(np.asarray(image)[:,:,::-1].copy()); text=' '.join(word['text'] for word in m.row_candidate(result or []))
        rows.append({'id':ident,'expected':expected,'angle':angle,'text':text,'exact':text.casefold()==expected.casefold(),'seconds':round(time.perf_counter()-start,2)})
        print(json.dumps(rows[-1]),flush=True)
(root/'rotation-tune.json').write_text(json.dumps(rows,indent=2),encoding='utf8')
for angle in (-5,5): print('angle',angle,'exact',sum(r['exact'] for r in rows if r['angle']==angle),'/',len(m.TUNE))
