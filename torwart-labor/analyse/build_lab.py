"""Baut torwart-labor.html aus der aktuellen TFoos-Datei + lab.js."""
import re, sys, pathlib
src = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '/home/claude/tf/index.html').read_text(encoding='utf-8')
lab = pathlib.Path(sys.argv[3] if len(sys.argv) > 3 else '/home/claude/tf/lab.js').read_text(encoding='utf-8')
out_path = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else '/home/claude/zahlenraster9/torwart-labor.html')
if TITLE_LAB := (len(sys.argv) <= 3):
    d = pathlib.Path('/home/claude/tf')
    lab = (d / 'robot.js').read_text(encoding='utf-8') + '\nwindow.__ROBOT=' + ((d / 'robot.json').read_text().strip() if (d / 'robot.json').exists() else 'null') + ';\n' + (d / 'brain.js').read_text(encoding='utf-8') + '\n' + (d / 'adapt.js').read_text(encoding='utf-8') + '\nwindow.__PRIOR=' + (d / 'prior.json').read_text().strip() + ';\n' + lab
if len(sys.argv) > 3 and sys.argv[3].endswith('stuermer.js'):
    d = pathlib.Path('/home/claude/tf')
    lab = (d / 'stbrain.js').read_text(encoding='utf-8') + '\nwindow.__STUERMER=' + (d / 'st/stuermer.json').read_text().strip() + ';\nwindow.__TONY=' + (d / 'st/tony.json').read_text(encoding='utf-8').strip() + ';\nwindow.__NICO=' + (d / 'st/nico.json').read_text(encoding='utf-8').strip() + ';\nwindow.__TONYHIRN=' + (d / 'st/tonyhirn.json').read_text().strip() + ';\nwindow.__TIPP=' + (d / 'st/tipp.json').read_text().strip() + ';\n' + lab
TITLE = sys.argv[4] if len(sys.argv) > 4 else 'Stürmer-Labor'

def rep(s, old, new, count=1):
    assert old in s, 'nicht gefunden: ' + old[:80]
    return s.replace(old, new, count)

s = src
# 1) kein Firebase / kein Netz: SDK-Versionen leer -> App laeuft wie offline
s = re.sub(r"const VERS=\[[^\]]*\];", "const VERS=[]; /* Torwart-Labor: ohne Firebase */", s, count=1)
assert "const VERS=[];" in s
# 2) kein Service Worker der TFoos-App registrieren
s = rep(s, "if('serviceWorker' in navigator){\n  window.addEventListener('load',()=>{\n    navigator.serviceWorker.register('sw.js')",
        "if(false && 'serviceWorker' in navigator){\n  window.addEventListener('load',()=>{\n    navigator.serviceWorker.register('sw.js')")
# 3) keine Tour beim ersten Oeffnen
s = rep(s, "try{ if(!lsGet('tfoosOnbSeen')) setTimeout(start,500); }catch(_){}", "/* Torwart-Labor: keine Tour */")
# 4) Torjubel-Sound liegt im Unterordner, Musik bleibt aus
import os
has_goal = os.path.exists('/home/claude/zahlenraster9/torwart-labor/goal.mp3')
s = rep(s, "load('assets/goal.mp3')", "load('torwart-labor/goal.mp3')" if has_goal else "Promise.resolve(null)")
s = rep(s, "load('assets/menu.mp3')", "Promise.resolve(null)")
s = rep(s, "load('assets/waltz.mp3')", "Promise.resolve(null)")
s = rep(s, "load('assets/hiding.mp3')", "Promise.resolve(null)")
# 5) Icons / Manifest / Titel
s = s.replace('href="assets/icon-180.png"', 'href="apple-touch-icon.png"').replace('href="assets/icon-192.png"', 'href="icon-192.png"')
s = s.replace('<link rel="manifest" href="manifest.webmanifest">', '')
s = re.sub(r"<title>[^<]*</title>", "<title>" + TITLE + "</title>", s, count=1)
sys.path.insert(0, '/home/claude/tf')
from realdims import real
s = real(s)
# 6) Labor-Skript ans Ende
idx = s.rfind('</body>')
klang = '' if 'editor.js' in str(sys.argv) else 'window.__HALT=' + pathlib.Path('/home/claude/tf/st/halt.json').read_text().strip() + ';\n' + pathlib.Path('/home/claude/tf/klang.js').read_text(encoding='utf-8') + '\n'
lab = 'window.UHR=' + pathlib.Path('/home/claude/tf/uhr.txt').read_text().strip() + ';   /* Ballbesitz-Uhr in s, gilt fuer alle Labore: uhr.txt */\n' + pathlib.Path('/home/claude/tf/rhyshare.js').read_text(encoding='utf-8') + '\n' + klang + lab
s = s[:idx] + '<script>\n' + pathlib.Path('/home/claude/tf/puppe.js').read_text(encoding='utf-8') + '\n' + pathlib.Path('/home/claude/tf/scene3d.js').read_text(encoding='utf-8') + '\n</script>\n<script>\n' + lab + '\n</script>\n' + s[idx:]
out_path.write_text(s, encoding='utf-8')
print('ok', out_path, len(s))
