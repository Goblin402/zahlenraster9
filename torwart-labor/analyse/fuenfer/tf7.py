from playwright.sync_api import sync_playwright
import json
E=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--autoplay-policy=no-user-gesture-required"]); c=b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,has_touch=True,is_mobile=True); g=c.new_page(); g.set_default_timeout(30000); g.on('pageerror',lambda e:E.append(str(e)[:400])); g.on('console',lambda m:E.append(m.text[:300]) if m.type=='error' else None)
    g.add_init_script("window.requestAnimationFrame=f=>0;")
    g.goto('http://localhost:8811/fuenfer-labor.html'); g.wait_for_timeout(1200)
    JS="""([art,lv,reg,seite])=>{ const {Z,E,schritt,begin,F}=__fl; E.art=art; E.lv=lv; E.regeln=reg; E.seite=seite; const bild=FSZENE.bild; FSZENE.bild=()=>{}; begin(); let n=0,ph=0,t0=0,tp=0,w=1,log={},lm='',hw=0,zz=0; const t=()=>Z.g.t;
      while(document.body.classList.contains('run')&&n++<60*600){ const g=Z.g,b=g.b,s=Math.sign(b.x)||1; if(Z.mode==='spiel'){ if(b.st==='reihe'){ if(ph===0){ t0=t()+.3+Math.random()*1.5; ph=1; w=Math.random()<.5; zz=g.ziel; } if(ph===1&&t()>t0){ ph=2; tp=t(); zz=g.ziel; } if(ph===2){ const u=t()-tp; g.ziel=Math.max(-57,Math.min(57,zz+s*(w?42*Math.min(1,u/.055):34*Math.min(1,u/.12)))); if(u>.05&&Math.abs(b.x)>(w?235:205)) g.kick(); if(u>.9) ph=3; } if(ph===3){ const k=[-2,-1,0,1,2].map(k=>k*121.5); g.ziel=Math.max(-57,Math.min(57,b.x-s*(Math.abs(b.x)>190?243-20:91.5))); if(t()-tp>1.8) ph=0; } } else { ph=0; if(b.st==='bot'&&t()>hw){ hw=t()+.1+Math.random()*.35; g.ziel=s*[57,57,20,-10][(Math.random()*4)|0]; } } } else ph=0; schritt(1/60); const m=document.getElementById('msg').textContent; if(m!==lm){ lm=m; const k=m.replace(/-?\\d+ mm/,'x mm'); log[k]=(log[k]||0)+1; } }
      FSZENE.bild=bild; return {n,ok:Z.R.ok,pkt:Z.R.punkte,b:Z.R.baelle.length,log,f:Z.R.folge.length,kb:JSON.stringify(Z.R).length,merk:localStorage['tfl_merk'+lv]&&localStorage['tfl_merk'+lv].length}; }"""
    for a in (['pass',0,1,-1],['pass',1,2,1],['pass',2,1,0],['block',0,1,-1],['block',1,1,-1],['block',2,1,-1],['duell',0,1,0],['duell',1,2,-1],['duell',2,0,1],['duell',2,1,1]):
        r=g.evaluate(JS,a); print(a,{k:v for k,v in r.items() if k!='log'}); print('   ',r['log'])
        g.wait_for_timeout(300); g.screenshot(path=f'fe_{a[0]}{a[1]}.png')
    print(g.evaluate("()=>new Promise(r=>{const q=indexedDB.open('fuenferlabor',1);q.onsuccess=()=>{const z=q.result.transaction('runden').objectStore('runden').count();z.onsuccess=()=>r(z.result)}})")); print('FEHLER',E); b.close()
