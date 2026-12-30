import sys, json, time
from playwright.sync_api import sync_playwright
bots = sys.argv[1].split(',') if len(sys.argv)>1 else ['gierig']
minutes = float(sys.argv[2]) if len(sys.argv)>2 else 20
diff = int(sys.argv[3]) if len(sys.argv)>3 else 1
real=len(sys.argv)>8 and sys.argv[8]=='1'; learn = len(sys.argv)>5 and sys.argv[5]=='1'; robot = len(sys.argv)>5 and sys.argv[5]=='2'; sp=float(sys.argv[6]) if len(sys.argv)>6 else .5; seed0=int(sys.argv[7]) if len(sys.argv)>7 else 1000
probes = (sys.argv[4]=='1') if len(sys.argv)>4 else False
sim = open('/home/claude/tf/sim.js').read()+open('/home/claude/tf/colinbot.js').read()+'\nwindow.__bots.dc=__mkColin('+open('/home/claude/tf/'+(sys.argv[9] if len(sys.argv)>9 else 'colin.json')).read()+');0'
import os
if os.path.exists('/home/claude/tf/colin2all.js'): sim=sim.rstrip().removesuffix(';0')+';\n'+open('/home/claude/tf/colin2all.js').read()
with sync_playwright() as p:
    b=p.chromium.launch(args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    for i,bot in enumerate(bots):
        pg=b.new_page(viewport={"width":390,"height":844})
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)[:300]))
        pg.goto("http://localhost:8811/torwart-labor.html"); pg.wait_for_timeout(1500)
        pg.evaluate(sim)
        t0=time.time()
        js=pg.evaluate("(o)=>__sim({bot:__bots[o.bot],minutes:o.m,diff:o.d,seed:o.seed,probes:o.pr,learn:o.learn,robot:o.robot,real:o.real,sp:o.sp,yieldEvery:3600})",
                       {"bot":bot,"m":minutes,"d":diff,"seed":seed0+i*77,"pr":probes,"learn":learn,"robot":robot,"real":real,"sp":sp})
        tag=f"{bot}_{int(minutes)}m_d{diff}{'_k' if probes else ''}{'_L' if learn else '_R' if robot else ''}{'_E' if real else ''}{'_s'+str(sp) if sp!=.5 else ''}{'_'+str(seed0) if seed0!=1000 else ''}"
        open(f"sims/{tag}.json","w").write(js)
        o=json.loads(js)
        print(tag, "sek", round(time.time()-t0,1), "frames", len(o['frames']['t']), "events", len(o['events']), o['summary'], "errors", errs[:3], flush=True)
        pg.close()
    b.close()
