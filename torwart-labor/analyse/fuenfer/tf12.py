from playwright.sync_api import sync_playwright
from PIL import Image
import io
E=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--autoplay-policy=no-user-gesture-required"]); c=b.new_context(viewport={'width':390,'height':844},device_scale_factor=1,has_touch=True,is_mobile=True); g=c.new_page(); g.set_default_timeout(40000); g.on('pageerror',lambda e:E.append(str(e)[:400])); g.on('console',lambda m:E.append(m.text[:300]) if m.type=='error' else None)
    g.add_init_script("window.requestAnimationFrame=f=>0;"); g.goto('http://localhost:8811/fuenfer-labor.html'); g.wait_for_timeout(1000); S=[Image.open(io.BytesIO(g.screenshot()))]
    g.click('#bMehr'); g.evaluate("document.querySelector('#shMenu').scrollTop=520"); S.append(Image.open(io.BytesIO(g.screenshot()))); g.click('#bGo')
    V="(n)=>{ const B=FSZENE.bild; FSZENE.bild=()=>{}; for(let i=0;i<n;i++) __fl.schritt(1/60); FSZENE.bild=B; for(let i=0;i<4;i++) __fl.schritt(.002); return [__fl.Z.mode,__fl.Z.g.tz&&__fl.Z.g.tz.ph,Math.round(__fl.Z.g.b.x)]; }"
    print(g.evaluate(V,100)); 
    for _ in range(60):
        if g.evaluate("()=>{ if(__fl.Z.g.bereit()) return true; const B=FSZENE.bild; FSZENE.bild=()=>{}; __fl.schritt(1/60); FSZENE.bild=B; return false; }"): break
    g.evaluate("__fl.schritt(.001)"); S.append(Image.open(io.BytesIO(g.screenshot())))
    bx=g.evaluate("(()=>{const r=document.querySelector('#t_feld').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()"); g.touchscreen.tap(*bx); F=[]
    for i in range(18):
        r=g.evaluate("()=>{ __fl.schritt(1/60); const g=__fl.Z.g; return [g.b.st,g.tz&&g.tz.ph,Math.round(g.b.x),Math.round(g.b.y-525),document.getElementById('msg').textContent]; }"); print(r)
        if i in (0,3,5,7,8,9,11,16): F.append(Image.open(io.BytesIO(g.screenshot())))
    S.append(F[1]); o=Image.new('RGB',(1560,844)); [o.paste(x,(390*i,0)) for i,x in enumerate(S)]; o.save('ha.png')
    o=Image.new('RGB',(390*8,480)); [o.paste(x.crop((0,100,390,580)),(390*i,0)) for i,x in enumerate(F)]; o.resize((2340,360)).save('hb.png'); print(E); b.close()
