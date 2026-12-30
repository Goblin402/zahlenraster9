import sys, json, time
from playwright.sync_api import sync_playwright
bots = sys.argv[1].split(',') if len(sys.argv)>1 else ['gierig']
minutes = float(sys.argv[2]) if len(sys.argv)>2 else 20
diff = int(sys.argv[3]) if len(sys.argv)>3 else 1
probes = (sys.argv[4]=='1') if len(sys.argv)>4 else False
sim = open('/home/claude/tf/sim.js').read()
with sync_playwright() as p:
    b=p.chromium.launch(args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    for i,bot in enumerate(bots):
        pg=b.new_page(viewport={"width":390,"height":844})
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)[:300]))
        pg.goto("http://localhost:8811/torwart-labor.html"); pg.wait_for_timeout(1500)
        pg.evaluate(sim)
        t0=time.time()
        js=pg.evaluate("(o)=>__sim({bot:__bots[o.bot],minutes:o.m,diff:o.d,seed:o.seed,probes:o.pr,yieldEvery:3600})",
                       {"bot":bot,"m":minutes,"d":diff,"seed":1000+i*77,"pr":probes})
        tag=f"{bot}_{int(minutes)}m_d{diff}{'_k' if probes else ''}"
        open(f"sims/{tag}.json","w").write(js)
        o=json.loads(js)
        print(tag, "sek", round(time.time()-t0,1), "frames", len(o['frames']['t']), "events", len(o['events']), o['summary'], "errors", errs[:3], flush=True)
        pg.close()
    b.close()
