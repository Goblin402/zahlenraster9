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

## Finale Spredeman – Wohlgemuth (ganze Bildschirmaufnahme)
- `finale/`: ganze Aufnahme statt Einzelclips. `tr.py` (Streifen je Stange) → `trk.py` (Puppen) → `fuss.py` (Ball, Fuß) → `such.py`/`sch.py` (Ballbesitze, Schüsse) → `fix.py` (Zweierreihe um eine Puppe versetzt: reparieren) → `ausgabe.py` (Rhythmen) / `daten2.py` (Tony-Schüsse). `wdh.py` erkennt Wiederholungen (laufen mit 2/3 Tempo).
- Die Kamera steht wie im Viertelfinale; Abbildung über SIFT, Restfehler 0,2 Pixel.
- Tony-Bot: 37 Schüsse aus zwei Spielen, Netz unverändert (ein Neutraining mit den neuen Rhythmen war nicht besser). Mitte wird jetzt öfter geschossen.
- Nico als Schütze (`finale/nicobot.py` → `stuermer/nico.json`): Fuß `s` und Ball `b` getrennt (Ball rollt 0,43-mal so weit), `dr` = Abdrift bis zum Tor. Stufe 4 in `stbrain.js`, Gedächtnis `tstr_hirnN`. Test: `LV=4 NET=tonyhirn.json node ts3.js "" TonyTW`.
- Kurze Rhythmen: `RHY.kette()` in `rhyshare.js` hängt beim Spielen passende echte Stücke an (gleicher Ordner, sonst Auswahl, sonst irgendeiner), immer 15 s. Im Export steht die Kette im Ereignis `rhythm` unter `teile` (`ab` = ms im Versuch, `von` = ms im Original).
- `finale/anpass.js`: Simulation zur Frage, ob sich Profi-Rhythmen an den Schützen anpassen können, indem aus mehreren echten Ketten die beste gewählt wird (noch nicht eingebaut).
- Nicos Tipper (`nico-2`): Der Ball rollt frei 5–7 cm zur Seite, der Fuß setzt neu auf. `Z.T` = Tipper und sofort zurück Richtung Mitte, `V` = Tipper, zurück, weiterpendeln. Früher übersehen, weil nur nach „Fuß fährt, Ball steht“ gesucht wurde.
- Schussbild in `scene3d.js`: kurze Schüsse sind nur ein Kurbler (Fuß bleibt am Ball), erst bei weiten Wegen überholt der Fuß den Ball. Werte aus `finale/mitte.py`.
- `adapt.js`: „Passt sich an“ im Rhythmus-Duell. Ab dem 4. Schuss 20 echte Ketten (von vorne oder mittendrin), gewählt wird unter den drei besten gegen die letzten 12 Schüsse; was nach einem Schuss wie dem letzten kam, zählt dreifach (erkennt Seitenwechsel). Export: `rhythm.adapt` (`w` = erwartete Torquote, `von` = Einstieg in ms). Test: `finale/anpass2.js`, im Spiel Dauer-rechts nach 3 s 68 → 42 %.

## Fünfer-Labor (2.1.2027)
- `fuenfer-labor.html`, eigene Seite ohne TFoos-Datei, gebaut mit `build_fuenfer.py`. Quellen in `fuenfer/`: `fkern.js` (Physik, Regeln, Bots, läuft in Node), `fszene.js` (3D), `fspiel.js` (Ablauf, Steuerung, Auswertung), `kopf.html`.
- Daten: `tr5.py` → `trk5.py` (beide Fünferreihen aus der Finalaufnahme) → `pass5b.py` (Pässe) → `bes5.py` (Ballbesitze) → `lib5.py` → `pack5.py` → `lib5.json` (120 Besitze, 423 s, 37 klare Pässe, 31 kamen vorbei). Passseite immer gespiegelt auf +.
- Verteidiger sucht laufend das echte Stück, das zu Ballort und Reihe passt (`Abwehr`), und gewichtet deine Gewohnheiten (`Merk`). Passgeber (`Passer`) hängt echte Stücke aneinander und endet mit einem echten Anlauf.
- Seit 2.0 (2.1.2027): Fuß ist ein räumlicher Körper (`nah`, `fuesse`), Joystick links schiebt und kippt die ganze Fünferreihe, rechts die Dreierreihe. Härte = Fußtempo mal Druckpunkt (Tiefe hinter der Stange), Richtung = Reibung mit der seitlich gezogenen Stange (Brush). Klemmen vorn und hinten möglich. Eigenes Passsystem ist der normale Brush; Tonys System ist in Deutschland unüblich und bleibt nur beim Bot Tony.
- Test: `node sim3.js 150` (künstlicher Daumen), `node tk.js` (Klemmen, Härtetabelle, Chaos), `tf7.py` (ganze Runden), `tf11.py` (echte Touch-Eingaben mit Bildern). Export `tfoos-fuenfer/1`.
- **Ballbesitz-Uhr:** steht nur in `uhr.txt` (15). Für die neue Regel 12 eintragen und `baue.sh` laufen lassen, gilt dann für alle drei Labore.
- Gummifuge: `FUGE` in `puppe.js`, 4,3 mm, nur Optik.
- Seit 3.0 (2.1.2027, Joystick war Colin zu schwer): Standard sind zwei Tasten „Bande“ und „Feld“. `tanz` in `fkern.js` hält den Ball selbst in Bewegung und führt den Pass im ersten passenden Moment aus. Bahn, Stangenweg und Tempo sind an Nicos Brush-Pässen im Finale abgelesen (Vorbereitung ohne sein schnelles Drumherum). Joystick bleibt als Einstellung. Test: `node sim4.js 300`, `tf12.py`, `tf13.py`.
