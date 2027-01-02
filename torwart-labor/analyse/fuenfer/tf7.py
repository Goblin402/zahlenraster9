from playwright.sync_api import sync_playwright
import json
E=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--autoplay-policy=no-user-gesture-required"]); c=b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,has_touch=True,is_mobile=True); g=c.new_page(); g.set_default_timeout(30000); g.on('pageerror',lambda e:E.append(str(e)[:400])); g.on('console',lambda m:E.append(m.text[:300]) if m.type=='error' else None)
    g.add_init_script("window.requestAnimationFrame=f=>0;")
    g.goto('http://localhost:8811/fuenfer-labor.html'); g.wait_for_timeout(1200)
    JS="""([art,lv,reg,seite,hilfe,fang,steuer=0])=>{ const {Z,E,schritt,begin,F}=__fl; Object.assign(E,{art,lv,regeln:reg,seite,hilfe,fang,steuer}); const bild=FSZENE.bild; FSZENE.bild=()=>{}; begin(); let n=0,t0=-1,log={},lm='',hw=0,K=null; const S=u=>u*u*(3-2*u), rn=(a,b)=>a+Math.random()*(b-a);
      while(document.body.classList.contains('run')&&n++<60*900){ const g=Z.g,b=g.b,t=g.t; if(Z.mode==='spiel'&&!steuer){ if(b.st==='reihe'){ if(!g.wunsch&&Math.random()<.012) document.getElementById(Math.random()<.5?'t_feld':'t_bande').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true})); } else if(b.st==='bot'&&t>hw){ hw=t+.1+Math.random()*.35; g.ziel=(Math.sign(b.x)||1)*[57,57,20,-10][(Math.random()*4)|0]; } } else if(Z.mode==='spiel'){ if(b.st==='reihe'){ if(!K){ const s=Math.abs(b.x)>200?-Math.sign(b.x):seite||-1, w=Math.random()<.5; K={s,t0:t+rn(.3,1.5),p:[[0,0,-7],[w?.08:.1,46,-7],[.12,46,-7],[.2,w?40:27,-40],[w?.34:.4,w?37:25,-40],[w?.4:.46,w?57:25,28],[1.2,0,-7],[9,0,-7]]}; g.ziel3=s*(w?122:45); }
            const u=t-K.t0, p=K.p; if(u>1.4) K=null; else if(u>0){ let j=0; while(j<p.length-2&&u>p[j+1][0]) j++; const q=S(Math.max(0,Math.min(1,(u-p[j][0])/(p[j+1][0]-p[j][0])))); g.ziel=K.s*(p[j][1]+(p[j+1][1]-p[j][1])*q); g.kipp=(p[j][2]+(p[j+1][2]-p[j][2])*q)/57.3; } }
          else { K=null; if(b.st==='bot'&&t>hw){ hw=t+.1+Math.random()*.35; g.ziel=(Math.sign(b.x)||1)*[57,57,20,-10][(Math.random()*4)|0]; g.kipp=rn(-.3,.3); } } } else K=null; schritt(1/60); if(!isFinite(b.x+b.y)) return {log:'NaN'}; const m=document.getElementById('msg').textContent; if(m!==lm){ lm=m; const k=m.replace(/-?\\d+ mm/,'x mm'); log[k]=(log[k]||0)+1; } }
      FSZENE.bild=bild; const r={n,ok:Z.R.ok,pkt:Z.R.punkte,b:Z.R.baelle.length,log,f:Z.R.folge.length}; if(n>=54000) r.STAU=JSON.stringify([Z.mode,Z.g.b,Z.g.t,Z.g.ber]); return r; }"""
    for a in (['pass',0,1,-1,1,50,0],['pass',1,1,1,1,50,0],['pass',2,1,-1,1,50,0],['duell',0,1,1,1,50,0],['duell',1,1,-1,1,50,0],['duell',2,1,1,1,50,0],['block',1,1,1,1,50,0],['pass',1,1,1,1,50,1],['duell',1,2,-1,1,50,1]):
        r=g.evaluate(JS,a); print(a,{k:v for k,v in r.items() if k!='log'}); print('   ',r['log'])
        g.wait_for_timeout(300); g.screenshot(path=f'fe_{a[0]}{a[1]}.png')
    print(g.evaluate("()=>new Promise(r=>{const q=indexedDB.open('fuenferlabor',1);q.onsuccess=()=>{const z=q.result.transaction('runden').objectStore('runden').count();z.onsuccess=()=>r(z.result)}})")); print('FEHLER',E); b.close()
