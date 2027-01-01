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
- `tony/`: Messung aus Videos (Kamera, Stangen, Ball). `fuss.py`/`tipp.py` finden die Tipper (Fuss kurz vom Ball), `klang.py`/`tippton.py` holen das Geräusch aus der Tonspur (Ton läuft in den Clips ca. 45 ms nach).
- `daten.py` schreibt ein Spiel nach `tony/daten/<spiel>.json`, `mkbot.py` fasst alle Spiele zu `stuermer/tony.json` zusammen, `ttrain.py` trainiert sein Netz (`tonyhirn.json`), `build_lab.py` baut alles ein.
- Mehr Daten: neues Spiel messen, Datei in `tony/daten/` legen, `mkbot.py` laufen lassen, neu bauen.
- Trefferquote prüfen: `stuermer/tonysim.js`. Mit einem Netz, das Pascal nicht kannte, ca. 70 % gegen Pascals Abwehr; echter Tony 15 von 20.
- `klang.js`: echte Geräusche für gehalten (je 5 für Zweierreihe und Torwart), Pfosten und Tipper, ersetzt `AUDIO.save` in beiden Laboren. Ausgeschnitten mit `tony/haltton.py`.
- `puppe.js`: Colins eigene Puppe als 3D-Modell (ca. 7800 Dreiecke), benutzt von `scene3d.js`.
- `tony/klang2.py`: zweite, hellere Fassung der Geräusche; Nachklang und Hall rechnet `klang.js` live (`RAUM`).
- Ordner: `trhy_ordner` merkt selbst angelegte (auch leere) Ordner; neue Aufnahmen landen im offenen eigenen Ordner.
