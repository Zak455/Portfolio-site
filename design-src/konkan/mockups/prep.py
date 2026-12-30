from PIL import Image,ImageDraw
import sys
W='REPO/src/assets/img/work/';C='../cap/';A='../art/'
def phone(src,out,scale=2,bar=0):
    m=Image.open(src).convert('RGB');m=m.resize((780,round(m.height*780/m.width)),Image.LANCZOS);P=Image.new('RGB',(780,m.height+bar),m.getpixel((4,4)));P.paste(m,(0,bar));P.save(A+out)
for n in 'vkz':
    Image.open(A+f'site-{n}-d.png').convert('RGB').save(A+f'full-{n}-d.png');phone(A+f'site-{n}-m.png',f'full-{n}-m.png')
for n,k in(('s','spintly'),('p','portfolio')):
    Image.open(C+k+'-d.png').convert('RGB').save(A+f'full-{n}-d.png');phone(C+k+'-m.png',f'full-{n}-m.png')
# dashboard: pad 16:9 to 16:10
d=Image.open(W+'optispaces/dashboard-overview.webp').convert('RGB');P=Image.new('RGB',(1440,900),'#ffffff');P.paste(d,(0,45));P.save(A+'full-o-d.png')
# phone: the OptiSpaces console, refitted to an iPhone screen with room for the home indicator
k=Image.open(W+'optispaces/mobile-app.webp').convert('RGB').crop((782,108,1006,585));P=Image.new('RGB',(224,453))
P.paste(k.crop((0,0,224,368)),(0,0));P.paste(k.crop((0,367,224,368)).resize((224,23)),(0,368));t=k.crop((0,434,224,472));bg=t.getpixel((8,6))
for x in(0,204):t.paste(bg,(x,14,x+20,38))
P.paste(bg,(0,391,224,453));P.paste(t,(0,391))
P.resize((780,round(453*780/224)),Image.LANCZOS).save(A+'full-o-m.png')
