"""Evaluate the unmodified production consensus adapter on the fixed holdout."""
import json, sys
from pathlib import Path
from PIL import Image
from importlib import import_module

sys.path.insert(0, str(Path('ai/src').resolve()))
from localvision_ai.identifier import recognize_configured_crop
samples=import_module('plate-consensus-evaluation')
root=Path('storage/plate-ocr-evaluation')
rows=[]
for ident, expected in samples.HELDOUT.items():
    with Image.open(root / f'crop-{ident:03}.png') as image:
        ocr=recognize_configured_crop(image.convert('RGB'))
    verification=ocr.get('verification',{})
    primary=ocr.get('text',''); second=verification.get('text','')
    eligible=bool(primary) and primary.strip().casefold()==second.strip().casefold() and (ocr.get('confidence') or 0)>=.7 and (verification.get('confidence') or 0)>=.7
    row={'id':ident,'expected':expected,'ocr':ocr,'agreement_and_threshold':eligible,'exact':primary.casefold()==expected.casefold()}
    rows.append(row); print(json.dumps(row),flush=True)
(root/'production-consensus-heldout.json').write_text(json.dumps(rows,indent=2),encoding='utf8')
print('TOTAL',len(rows),'eligible',sum(r['agreement_and_threshold'] for r in rows),'correct eligible',sum(r['agreement_and_threshold'] and r['exact'] for r in rows),'incorrect eligible',sum(r['agreement_and_threshold'] and not r['exact'] for r in rows))
