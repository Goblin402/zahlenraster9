from playwright.sync_api import sync_playwright
from PIL import Image
import io,sys
E=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--autoplay-policy=no-user-gesture-required"]); c=b.new_context(viewport={'width':390,'height':844},device_scale_factor=1,has_touch=True,is_mobile=True); g=c.new_page(); g.set_default_timeout(40000); g.on('pageerror',lambda e:E.append(str(e)[:400])); g.on('console',lambda m:E.append(m.text[:300]) if m.type=='error' else None)
    g.add_init_script("window.requestAnimationFrame=f=>0;")
    g.goto('http://localhost:8811/fuenfer-labor.html'); g.wait_for_timeout(1200); g.screenshot(path='ga1.png'); g.click('#bMehr'); g.wait_for_timeout(200); g.evaluate("document.querySelector('#shMenu').scrollTop=620"); g.screenshot(path='ga2.png'); g.click('#bGo')
    g.evaluate("()=>{ const B=FSZENE.bild; FSZENE.bild=()=>{}; for(let i=0;i<64;i++) __fl.schritt(1/60); FSZENE.bild=B; for(let i=0;i<4;i++) __fl.schritt(.001); }"); g.screenshot(path='ga3.png'); cdp=c.new_cdp_session(g)
    T=lambda t,pts: cdp.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[{'x':x,'y':y,'id':i} for i,x,y in pts]})
    T('touchStart',[(1,90,700)]); T('touchStart',[(1,90,700),(2,320,700)]); T('touchMove',[(1,90,700),(2,320,672)]); fr=[]; S=lambda u:u*u*(3-2*u)
    K=[(0,0,0),(.1,-55,0),(.2,-55,-30),(.39,-28,-30),(.45,-28,40),(2,-28,40)]
    for i in range(30):
        t=i/60; j=0
        while j<len(K)-2 and t>K[j+1][0]: j+=1
        u=S(max(0,min(1,(t-K[j][0])/(K[j+1][0]-K[j][0])))); y=K[j][1]+(K[j+1][1]-K[j][1])*u; x=K[j][2]+(K[j+1][2]-K[j][2])*u
        T('touchMove',[(1,90+x,700+y),(2,320,672)]); r=g.evaluate("()=>{ __fl.schritt(1/60); const g=__fl.Z.g; return [g.b.st,Math.round(g.b.x),Math.round(g.b.y-525),Math.round(g.b.vx),Math.round(g.b.vy),Math.round(g.R[3].x),Math.round(g.R[3].a*57),Math.round(g.R[5].x),document.getElementById('msg').textContent]; }")
        if i%2==0: print(round(t,2),r)
        if i in (0,8,16,20,22,23,24): fr.append(Image.open(io.BytesIO(g.screenshot())).crop((0,90,390,844)))
    o=Image.new('RGB',(390*7,754)); [o.paste(x,(390*(i%7),754*(i//7))) for i,x in enumerate(fr[:21])]; o.resize((2340,646)).save('fb.png')
    I=[Image.open(f'ga{i}.png') for i in(1,2,3)]; o=Image.new('RGB',(1170,844)); [o.paste(x,(390*i,0)) for i,x in enumerate(I)]; o.save('ga.png'); print(E); b.close()
