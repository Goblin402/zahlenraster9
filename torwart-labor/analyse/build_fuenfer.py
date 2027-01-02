"""Baut fuenfer-labor.html (eigene Seite, ohne TFoos-Datei)."""
import pathlib
d=pathlib.Path('/home/claude/tf'); f=d/'fuenf'; r=lambda p:p.read_text(encoding='utf-8')
uhr=r(d/'uhr.txt').strip()
js=['window.UHR='+uhr+'; window.AUDIO={state:{sfxOn:true,masterVol:1,sfxVol:1},save(){}};\nwindow.__FUENF='+r(f/'lib5.json').strip()+';\nwindow.__HALT='+r(d/'st/halt.json').strip()+';\nwindow.__TIPP='+r(d/'st/tipp.json').strip()+';',r(d/'puppe.js'),r(d/'klang.js'),r(f/'fkern.js'),r(f/'fszene.js'),r(f/'fspiel.js')]
h=r(f/'kopf.html')+'<script>'+r(d/'three.tmp.js')+'</script>\n'+''.join('<script>\n'+j+'\n</script>\n' for j in js)+'</body>\n</html>\n'
pathlib.Path('/home/claude/zahlenraster9/fuenfer-labor.html').write_text(h,encoding='utf-8'); print('ok fuenfer',len(h))
