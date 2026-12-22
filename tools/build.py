"""One page, kept at every address it has ever had. Edit site/index.html, then run this: python3 -I tools/build.py"""
import os,re,hashlib
R=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'site'); R=R if os.path.isdir(R) else os.path.dirname(R)
s=open(os.path.join(R,'index.html')).read()
# each file's address carries its own fingerprint, so a browser never mixes an old file with a new page
s=re.sub(r'(src|href)="(/(?:js|css)/[\w.-]+)(?:\?v=\w+)?"',lambda m:'%s="%s?v=%s"'%(m[1],m[2],hashlib.md5(open(R+m[2],'rb').read()).hexdigest()[:8]),s); open(os.path.join(R,'index.html'),'w').write(s)
HID='<meta name="robots" content="noindex">\n'
for p,hide in (('worlds-preview/chapters.html',0),('worlds-preview/index.html',1),('demo-reel/index.html',0),('mirror-preview/index.html',1),('mirror-preview/demo-reel/index.html',1)):
    f=os.path.join(R,p); os.makedirs(os.path.dirname(f),exist_ok=True); open(f,'w').write((s.replace('<title>Seenik Dome Immersion</title>','<title>The Mirror · Demo Reel · Seenik</title>',1) if 'demo-reel' in p else s).replace('<base href="/">',(HID if hide else '')+'<base href="/">',1)); print(p)
