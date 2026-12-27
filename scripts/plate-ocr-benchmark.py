import io, json, os, subprocess, sys, time
from pathlib import Path
from PIL import Image, ImageOps, ImageEnhance, ImageFilter
sys.path.insert(0, str(Path('ai/src').resolve()))
from localvision_ai.identifier import parse_tesseract_tsv

root=Path('storage/plate-ocr-evaluation')
exe=os.environ.get('LOCALVISION_TESSERACT', 'tesseract')
tune={3:'UW-3932',6:'BBX 3499',8:'XF 1521',9:'BEHM 927',10:'HV13 OTP',15:'GLENIE',18:'VK04 NMJ',21:'VI47 JAR'}
evaluation={50:'B 76 ZHN',54:'L328 DFP',63:'6EVY261',72:'BT11 AHV',88:'219108'}
explore={1:'1063 HFG',26:'WM64 UMA',32:'C26727',37:'M5 CEU',52:'2398 DXD',55:'ACHTUNG',57:'5752 FXX',64:'B 87 GLA',66:'UM 96 201',70:'AVF-198',75:'C8M UK',83:'0695 DVH',89:'VNK296 GP',91:'9578 HGX'}
group=sys.argv[1]
samples=tune if group=='tune' else explore if group=='explore' else evaluation
variants={'baseline':('original',7,False),'resize-psm7':('resize',7,False),'resize-psm11':('resize',11,False),'resize-psm13':('resize',13,False),'contrast-psm7':('contrast',7,False),'contrast-psm11':('contrast',11,False),'resize-whitelist':('resize',7,True)}
if group in ('eval','explore'): variants={sys.argv[2]:variants[sys.argv[2]],'baseline':variants['baseline']}
rows=[]
for ident,expected in samples.items():
    for name,(mode,psm,whitelist) in variants.items():
        image=Image.open(root/f'crop-{ident:03}.png').convert('RGB')
        if mode!='original':
            image=ImageOps.grayscale(image); image=ImageOps.autocontrast(image)
            if mode=='contrast': image=ImageEnhance.Contrast(image).enhance(1.8)
            if image.height<160: image=image.resize((round(image.width*160/image.height),160),Image.Resampling.LANCZOS)
            image=ImageOps.expand(image,border=12,fill='white')
        data=io.BytesIO(); image.save(data,format='PNG')
        cmd=[exe,'stdin','stdout','-l','eng','--psm',str(psm)]
        if whitelist: cmd+=['-c','tessedit_char_whitelist=ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-']
        start=time.perf_counter(); p=subprocess.run(cmd+['tsv'],input=data.getvalue(),capture_output=True,timeout=20); elapsed=time.perf_counter()-start
        result=parse_tesseract_tsv(p.stdout.decode('utf8',errors='replace'))
        rows.append({'id':ident,'expected':expected,'variant':name,'ocr':result,'exact':result['text'].casefold()==expected.casefold(),'seconds':round(elapsed,3)})
(root/f'{group}-results.json').write_text(json.dumps(rows,indent=2),encoding='utf8')
for name in variants:
    subset=[r for r in rows if r['variant']==name];print(name, sum(r['exact'] for r in subset),'/',len(subset),'eligible',sum(r['ocr']['confidence'] is not None and r['ocr']['confidence']>=0.7 for r in subset))
    for r in subset: print(r['id'],repr(r['ocr']['text']),r['ocr']['confidence'],r['exact'])
