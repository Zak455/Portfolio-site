from PIL import Image,ImageDraw
import sys
W='REPO/src/assets/img/work/';C='../cap/';A='../art/'
def phone(src,out,scale=2,bar=100):
    m=Image.open(src).convert('RGB');m=m.resize((780,round(m.height*780/m.width)),Image.LANCZOS);P=Image.new('RGB',(780,m.height+bar),m.getpixel((4,4)));P.paste(m,(0,bar));P.save(A+out)
for n in 'vkz':
    Image.open(A+f'site-{n}-d.png').convert('RGB').save(A+f'full-{n}-d.png');phone(A+f'site-{n}-m.png',f'full-{n}-m.png')
for n,k in(('s','spintly'),('p','portfolio')):
    Image.open(C+k+'-d.png').convert('RGB').save(A+f'full-{n}-d.png');phone(C+k+'-m.png',f'full-{n}-m.png')
# dashboard: pad 16:9 to 16:10
d=Image.open(W+'optispaces/dashboard-overview.webp').convert('RGB');P=Image.new('RGB',(1440,900),'#ffffff');P.paste(d,(0,45));P.save(A+'full-o-d.png')
k=Image.open(W+'spintly-v3-1440.webp').convert('RGB').crop((199,240,410,688));k=k.resize((780,round(448*780/211)),Image.LANCZOS);P=Image.new('RGB',(780,1688),'#ffffff');P.paste(k.crop((0,0,780,1588)),(0,100));P.save(A+'full-o-m.png')
