from playwright.sync_api import sync_playwright
E=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]); c=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True); g=c.new_page(); g.on('pageerror',lambda e:E.append(str(e)[:400]))
    g.add_init_script("window.requestAnimationFrame=f=>0;"); g.goto('http://localhost:8811/fuenfer-labor.html'); g.wait_for_timeout(800); cdp=c.new_cdp_session(g)
    T=lambda t,pts: cdp.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[{'x':x,'y':y,'id':i} for i,x,y in pts]})
    for art in ('block','duell'):
        g.evaluate("a=>{ FSZENE.bild=()=>{}; __fl.E.art=a; __fl.begin(); if(a==='duell') __fl.neuerBall(1); for(let i=0;i<70;i++) __fl.schritt(1/60); }",art); q="()=>{ for(let i=0;i<6;i++) __fl.schritt(1/60); const g=__fl.Z.g; return [g.b.st,Math.round(g.ziel),Math.round(g.R[3].x),+(g.R[3].a).toFixed(2),document.getElementById('tasten').style.display]; }"
        T('touchStart',[(1,250,740)]); T('touchMove',[(1,260,700)]); print(art,g.evaluate(q)); T('touchMove',[(1,200,790)]); print(art,g.evaluate(q)); T('touchEnd',[])
    print(E); b.close()
