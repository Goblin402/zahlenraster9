# Torwart-Labor – Quellen und Auswertung

- `lab.js` / `editor.js`: Zusatzskripte, die `build_lab.py` an die unveränderte TFoos-Datei (1.1, Build 4) hängt → `torwart-labor.html`, `rhythmus-editor.html`.
- `labana.py`: lädt Exporte (`tfoos-lab/1`), rekonstruiert Puppen/Lücken, bildgenaue Nachbildung der Spielphysik (Orakel).
- `labstats.py`: Analysen (Bild-Alter/Reaktionszeit, Auswahlmodell, Timing, Seiten, Vorhersagbarkeit, Paradegründe, Wechsel/Reinfahrer, Regeln, Köder, Verlauf).
- `report.py`: `python3 report.py export1.json[,export2.json] bericht.html` → Stürmer-Bericht.
- `sim.js` / `runsim.py`: Bot-Sessions in beschleunigter Zeit zur Prüfung der Auswertung.

## Namen seit 1.1.2027
- `torwart-labor.html` heißt in der App **Stürmer-Labor** (man schießt), `stuermer-labor.html` heißt **Torwart-Labor** (man hält). Dateinamen bleiben, damit geteilte Links weiter gehen. Exporte am `schema` erkennen, nicht am Dateinamen.
- Rhythmen haben einen Ordner (`grp`, leer = eigene). Im TRH1-Code steht er vor dem Namen, getrennt durch U+001F.

## Tony als Gegner
- `tony/`: Messung aus Videos (Kamera, Stangen, Ball). `daten.py` schreibt ein Spiel nach `tony/daten/<spiel>.json`, `mkbot.py` fasst alle Spiele zu `stuermer/tony.json` zusammen, `build_lab.py` baut sie ein.
- Mehr Daten: neues Spiel messen, Datei in `tony/daten/` legen, `mkbot.py` laufen lassen, neu bauen. `stuermer/tonysim.js` prüft Trefferquoten (Pascal: Bot ca. 63 %, echter Tony 15/20).
