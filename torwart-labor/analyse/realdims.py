"""Echte Masse (Leonhart Leo Pro) fuer Labor und Rhythmus-Editor. 220 Einheiten = 205 mm Torbreite.
Ball 35 mm, Fuss 22 mm, Abstand der Zweierreihen-Puppen 232 mm. Keine Pfosten-Lotterie, keine Lese-Parade, keine Spruenge."""
MM = 220 / 205
def real(s):
    def r(o, n):
        nonlocal s
        assert s.count(o) == 1, (s.count(o), o[:90]); s = s.replace(o, n)
    r("const BALLR=15,", f"const REAL=true, UMM=220/205, BALLR=17.5*UMM,")
    r("const S=goalW, goalieHalf=30*1.35497, defHalf=30*1.35497,", "const S=232*UMM, FOOT=11*UMM, goalieHalf=FOOT+BALLR, defHalf=FOOT+BALLR,\n"
      "  AIML=GL+BALLR, AIMR=GR-BALLR,          /* Ballmitte: weiter aussen passt der Ball nicht mehr am Pfosten vorbei */\n"
      "  COVER=BALLR+goalieHalf-1.5,            /* So weit vom Pfosten reicht: der Ball passt gerade nicht mehr durch (ca. 1,4 mm Reserve) */\n"
      "  GMIN=GL+COVER, GMAX=GR-COVER, VPEAK=2000*UMM,   /* Stange hoechstens 2 m/s */\n"
      "  GKMIN=CX-91.5*UMM, GKMAX=CX+91.5*UMM,  /* Torwart-Puffer: Anschlag, wenn der Fuss am Pfosten steht */\n"
      "  RDMIN=CX-301*UMM, RDMAX=CX+69*UMM,     /* Zweierreihe: Puffer der aeusseren Puppe an der Wand (linke Puppe) */")
    # Bild = Rechnung
    r("BALL_WR=BALLR*SC*0.68", "BALL_WR=BALLR*SC")
    r("po=(BALLR/2)*SC, gw=goalW*SC+2*po", "po=0.009, gw=goalW*SC+2*po")
    r("g.scale.set(1.35*(wide||1),1.35,1.35)", "g.scale.set(1.35,1.35,1.35)")
    r("new THREE.CylinderGeometry(0.015,0.026,0.150,16),mat); body.position.y=0.095; g.add(body);", "new THREE.CylinderGeometry(0.034,0.022,0.135,18),mat); body.position.y=0.100; body.scale.z=0.75; g.add(body);")
    r("new THREE.SphereGeometry(0.021,14,10),mat); head.position.y=0.190;", "new THREE.SphereGeometry(0.029,16,12),mat); head.position.y=0.195;")
    r("new THREE.SphereGeometry(0.022,14,8,0,Math.PI*2,0,Math.PI/2),dmat); cap.position.y=0.195;", "new THREE.SphereGeometry(0.030,16,8,0,Math.PI*2,0,Math.PI/2),dmat); cap.position.y=0.200;")
    r("new THREE.BoxGeometry(0.026,0.022,0.032),dmat); foot.position.y=0.011;", "new THREE.BoxGeometry(2*FOOT*SC/1.35,0.040,0.030),dmat); foot.position.y=0.020;")
    # Schuss: nur leichte Streuung, kein erzwungener Pfosten
    a = s.index("  const edge=0.06*goalW; let side=0;"); b = s.index("/* Wer stur auf dieselbe Luecke", a); s = s[:a] + "}\n" + s[b:]
    r("const p=Math.min(cap,(n-1)*(outer?0.10:0.075));\n  return Math.random()<p;", "return false;   /* echte Physik: gehalten wird nur, was die Puppe beruehrt */")
    r("if(ball.forcePost){ postHit(ball.forcePost<0?'L':'R',now); } else if(ball.x<GL||ball.x>GR){ postHit(ball.x<GL?'L':'R',now); }",
      "if((ball.x<AIML-.01||ball.x>AIMR+.01) && Math.abs(effGoalie()-clamp(ball.x,AIML,AIMR))>=goalieHalf){ postHit(ball.x<CX?'L':'R',now); }")
    # Spalt zwischen Fuss und Pfosten: wo der Ball nicht durchpasst, ist er gehalten (Ballmitte zaehlt hoechstens bis zur Pfostengrenze)
    r("if(Math.abs(effGoalie()-ball.x)<goalieHalf || _rs){", "if(Math.abs(effGoalie()-clamp(ball.x,AIML,AIMR))<goalieHalf || _rs){")
    a = s.index("function postHit(side,now){"); b = s.index("function resetBall(now){", a)
    s = s[:a] + """function postHit(side,now){ ball.posted=1;
  /* Ball trifft die Pfostenkante. Streift er sie nur (Mitte > 0,61 Radien innen), rutscht er rein, sonst prallt er raus. */
  const d=(side==='L')?ball.x-GL:GR-ball.x;
  if(d<=0.612*BALLR){ ball.result='save'; saves++; streak=0; recordShot('save');
    if(typeof AUDIO!=='undefined')AUDIO.save(); HAPTIC.fail(); chRes('save'); score(); ball.phase='done'; ball.doneAt=now; ball.y=yGoalie+BALLR; return; }
  ball.y=yGoalie; ball.bpath=[ {x:ball.x+((side==='L')?14:-14), y:yGoalie-28} ]; ball.bi=0; ball.phase='bounce'; }
""" + s[b:]
    # Verteidigung: faehrt nur so weit an den Pfosten wie noetig, menschlich ungenau (+-5 mm)
    r("rdTo=(Math.random()<0.24)?((Math.random()<0.5)?GL:GR):(GL+Math.random()*goalW);", "rdTo=(Math.random()<0.24)?((Math.random()<0.5?GMIN:GMAX)+(Math.random()+Math.random()-1)*10*UMM):(GMIN+Math.random()*(GMAX-GMIN));")
    r("const atCorner=(goalieX<GL+4||goalieX>GR-4);", "const atCorner=(goalieX<GMIN+11||goalieX>GMAX-11);")
    r("const Gt=GL+Math.random()*goalW; rrTo=(Math.random()<0.5)?Gt:Gt-S;\n        rrDur=Math.max(0.32,", "const Gt=GMIN+Math.random()*(GMAX-GMIN)+(Math.random()+Math.random()-1)*10*UMM; rrTo=(Math.random()<0.5)?Gt:Gt-S;\n        rrDur=Math.max(0.32, 2*Math.abs(rrTo-rrFrom)/VPEAK,")
    r("const tempoPx=()=>pxl(tempoLvl,90,233), sidePx=()=>", "let tempoPx=()=>pxl(tempoLvl,90,233), sidePx=()=>")   # Balltempo umschaltbar
    # keine Spruenge
    r("rrT=0; rrDur=0.45; rodHold=0; }\n      const dir=(adx>=goalieX)?1:-1; rodX+=dir*(stackMin-Math.abs(adx-goalieX));   // sanfte Trennung, alle Modi\n      stackTime=0.15;",
      "rrT=0; rrDur=Math.max(0.45,2*Math.abs(rrTo-rrFrom)/VPEAK); rodHold=0; }\n      stackTime=-0.45;")
    r("goalieX=moveTo(goalieX,shotGapX,tempoPx()*2.4,dt);", "goalieX=moveTo(goalieX,clamp(shotGapX,GMIN,GMAX),tempoPx()*0.9,dt);")
    r("rodX=moveTo(rodX,defReactRodTarget,tempoPx()*1.8,dt);", "rodX=moveTo(rodX,defReactRodTarget,tempoPx()*0.8,dt);")
    r("function resetBall(now){", """function resetBall(now){
  /* naechste Fahrt beginnt dort, wo die Stangen gerade stehen */
  rdFrom=rdTo=goalieX; rdT=0; rdDur=.01; rdHold=0; rrFrom=rrTo=rodX; rrT=0; rrDur=.01; rodHold=0; stackTime=0;
  """)
    # Puffer als echter Anschlag
    n = s.count("GL-S, GR);"); assert n >= 1; s = s.replace("GL-S, GR);", "RDMIN, RDMAX);")
    r("rrTo=(Math.random()<0.5)?g-S:g; rrT=0;", "rrTo=clamp((Math.random()<0.5)?g-S:g,RDMIN,RDMAX); rrT=0;")
    return s
