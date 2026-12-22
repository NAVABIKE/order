#!/usr/bin/env python3
"""แยกรูปที่ฝังใน JSON (data:image/...) ออกเป็นไฟล์ img/<hash>.jpg แล้วใส่ที่อยู่รูปแทน
รันทุกครั้งหลังเพิ่ม/แก้รูปใน all.json gal.json gal2.json shop.json shopgal.json (รันซ้ำได้ ไม่มีผลข้างเคียง)
ใช้: python3 split_images.py   (ในโฟลเดอร์ repo)"""
import base64, hashlib, json, os, re
ROOT = os.path.dirname(os.path.abspath(__file__))
EXT = {'jpeg': 'jpg', 'jpg': 'jpg', 'png': 'png', 'webp': 'webp', 'gif': 'gif', 'svg+xml': 'svg'}
os.makedirs(os.path.join(ROOT, 'img'), exist_ok=True)

def conv(x):
    if isinstance(x, dict): return {k: conv(v) for k, v in x.items()}
    if isinstance(x, list): return [conv(v) for v in x]
    m = isinstance(x, str) and re.match(r'data:image/([\w+]+);base64,', x)
    if not m: return x
    b = base64.b64decode(x[m.end():], validate=True)
    rel = 'img/%s.%s' % (hashlib.sha256(b).hexdigest()[:16], EXT[m.group(1)])
    p = os.path.join(ROOT, rel)
    if not os.path.exists(p): open(p, 'wb').write(b)
    return rel

for f in ('all.json', 'gal.json', 'gal2.json', 'shop.json', 'shopgal.json'):
    p = os.path.join(ROOT, f)
    s = open(p, encoding='utf-8').read()
    if 'data:image/' not in s: print(f, 'ไม่มีรูปฝัง'); continue
    o = json.dumps(conv(json.loads(s)), ensure_ascii=False, separators=(',', ':'))
    open(p, 'w', encoding='utf-8').write(o)
    print(f, len(s), '->', len(o))
