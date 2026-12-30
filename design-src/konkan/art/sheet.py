import sys
from PIL import Image
out,H,*fs=sys.argv[1:];H=int(H);ims=[]
for f in fs:
    i=Image.open(f).convert('RGB');i.thumbnail((900,H));ims.append(i)
rows=[[]];w=0
for i in ims:
    if w+i.width>1700: rows.append([]);w=0
    rows[-1].append(i);w+=i.width+8
s=Image.new('RGB',(1710,len(rows)*(H+8)),'#555');y=0
for r in rows:
    x=0
    for i in r: s.paste(i,(x,y));x+=i.width+8
    y+=H+8
s.save(out)
