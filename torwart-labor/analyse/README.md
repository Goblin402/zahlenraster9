# Torwart-Labor – Quellen und Auswertung

- `lab.js` / `editor.js`: Zusatzskripte, die `build_lab.py` an die unveränderte TFoos-Datei (1.1, Build 4) hängt → `torwart-labor.html`, `rhythmus-editor.html`.
- `labana.py`: lädt Exporte (`tfoos-lab/1`), rekonstruiert Puppen/Lücken, bildgenaue Nachbildung der Spielphysik (Orakel).
- `labstats.py`: Analysen (Bild-Alter/Reaktionszeit, Auswahlmodell, Timing, Seiten, Vorhersagbarkeit, Paradegründe, Wechsel/Reinfahrer, Regeln, Köder, Verlauf).
- `report.py`: `python3 report.py export1.json[,export2.json] bericht.html` → Stürmer-Bericht.
- `sim.js` / `runsim.py`: Bot-Sessions in beschleunigter Zeit zur Prüfung der Auswertung.
