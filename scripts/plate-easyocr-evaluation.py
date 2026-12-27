"""Independent CPU recognizer trial using already-detected plate crops."""
import json, sys, time
from pathlib import Path
import numpy as np
from PIL import Image
import easyocr
from importlib import import_module

fixture=import_module('plate-consensus-evaluation')
root=Path('storage/plate-ocr-evaluation')
group=sys.argv[1]
samples=fixture.TUNE if group=='tune' else fixture.HELDOUT
reader=easyocr.Reader(['en'], gpu=False, detector=False, model_storage_directory=str(root/'easyocr-models'), download_enabled=False, verbose=False)
rows=[]
for ident, expected in samples.items():
    image=np.asarray(Image.open(root/f'crop-{ident:03}.png').convert('RGB'))
    start=time.perf_counter();result=reader.recognize(image, detail=1, paragraph=False)
    text=' '.join(str(item[1]) for item in result)
    row={'id':ident,'expected':expected,'text':text,'confidence':[float(item[2]) for item in result], 'exact':text.casefold()==expected.casefold(),'edit_distance':fixture.distance(text.casefold(),expected.casefold()),'seconds':round(time.perf_counter()-start,2)}
    rows.append(row); print(json.dumps(row),flush=True)
(root/f'easyocr-{group}.json').write_text(json.dumps(rows,indent=2),encoding='utf8')
print('TOTAL',len(rows),'exact',sum(row['exact'] for row in rows),'edit',sum(row['edit_distance'] for row in rows))
