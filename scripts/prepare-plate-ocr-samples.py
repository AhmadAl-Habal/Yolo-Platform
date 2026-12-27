import json, sys, math
from pathlib import Path
from PIL import Image, ImageDraw, ImageOps

base = Path('storage/vehicle-registration-verification')
output = Path('storage/plate-ocr-evaluation')
output.mkdir(exist_ok=True)
items = []
for file in sorted(base.glob('inference-*/results.json')):
    data = json.loads(file.read_text(encoding='utf8'))
    for im in data['images']:
        for detection in im['detections']:
            if detection['className'] != 'license-plate': continue
            box = detection['boxPixelsXYXY']
            image = Image.open(im['source']).convert('RGB')
            crop = image.crop((max(0,math.floor(box[0])),max(0,math.floor(box[1])),min(image.width,math.ceil(box[2])),min(image.height,math.ceil(box[3]))))
            ident = len(items)
            crop.save(output / f'crop-{ident:03}.png')
            items.append({'id':ident, 'source':im['source'], 'sha256':im['sourceSha256'], 'box':box, 'size':crop.size, 'confidence':detection['confidence']})
(output / 'crops.json').write_text(json.dumps(items,indent=2),encoding='utf8')
for start in range(0,len(items),40):
    subset=items[start:start+40]; sheet=Image.new('RGB',(1000, math.ceil(len(subset)/4)*120),'white'); draw=ImageDraw.Draw(sheet)
    for i,item in enumerate(subset):
        x=(i%4)*250;y=(i//4)*120; crop=Image.open(output/f"crop-{item['id']:03}.png"); crop.thumbnail((230,88)); draw.text((x,y),str(item['id']),fill='black'); sheet.paste(crop,(x,y+20))
    sheet.save(output/f'contact-{start:03}.png')
print(len(items))
