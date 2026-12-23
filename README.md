# Juratower

Eine Lern-Kanzlei als 3D-Hochhaus für das Jurastudium. Jedes Semester ist eine Etage,
die Rechtsgebiete sind Räume, und die Figuren arbeiten mit den eigenen Obsidian-Notizen.
Dazu kommen Anki, der Studienkalender,
eine Fehlerakte, ein Lernzeit-Timer und ein Sekretariat für Klausuren, Noten und PDFs.

Die App liest den Vault und den PDF-Ordner. Schreiben tut sie nur in Notizen, die du in der App bearbeitest und speicherst. Eigene Daten (Noten, Fehlerakte,
Lernzeiten) liegen in `~/Library/Application Support/de.timborabora.juratower/daten.json`.

## Installieren (Mac mit Apple Silicon)

1. Unter [Releases](https://github.com/timborabora/juratower/releases/latest) die Datei
   `Juratower_<version>_aarch64.dmg` laden, öffnen und Juratower in „Programme“ ziehen.
2. Beim ersten Start blockiert macOS die App, weil sie nicht bei Apple registriert ist.
   Systemeinstellungen → Datenschutz & Sicherheit → ganz unten „Dennoch öffnen“, mit dem
   Passwort bestätigen. Das ist nur einmal nötig.
3. Meldet macOS stattdessen „Juratower ist beschädigt“, im Terminal ausführen:
   ```
   xattr -dr com.apple.quarantine /Applications/Juratower.app
   ```
4. In der App unten „Einrichtung“ öffnen, Vault- und PDF-Ordner wählen, „Speichern und einlesen“.

Updates meldet die App selbst oben rechts. Ein Klick lädt, installiert und startet neu.

## Feste Signatur (einmalig)

Damit macOS erteilte Zugriffe (etwa auf „Dokumente“) über Updates hinweg behält, signiert der
Build mit einem eigenen Zertifikat „Juratower Signatur“. Dafür braucht das Repo zwei Secrets:
`MACOS_CERT_P12` (das Zertifikat als Base64) und `MACOS_CERT_PASSWORD`. Fehlen sie, wird wie
früher ad hoc signiert.

## Akten, Notion und Bearbeiten

- **Akten** sind Notizen im Vault-Ordner `Vorlesungen`, Seiten aus Notion und PDFs im Vault-Ordner
  `PDF_Skripte`. Andere Notizen bleiben für die Suche da, liegen aber nicht
  auf den Tischen. Die Ordnernamen lassen sich unter Einstellungen → Vorlesungen ändern.
- **Zuordnung:** Unter Einstellungen → Vorlesungen bekommt jede Vorlesung (Unterordner von
  `Vorlesungen`, Notion-Oberseite oder Skript) ein Semester und eine Person. „Automatisch“ nutzt
  Ordnernamen und Inhalt.
- **Notion:** Einstellungen → Daten → Notion-Schlüssel einer internen Integration eintragen und die
  Vorlesungsseite in Notion mit der Integration verbinden. Die App liest nur und gleicht alle 30 Minuten ab.
  Der Schlüssel liegt im macOS-Schlüsselbund, nicht in `daten.json`. Dasselbe gilt für die Adressen der Kalender-Abos.
- **Bearbeiten:** Im Leser „Bearbeiten“ zeigt den Markdown-Text wie im Obsidian-Quellmodus mit
  Vorschau daneben. „Speichern“ (⌘S) schreibt direkt in die .md-Datei, Obsidian übernimmt das von
  selbst. Hat sich die Datei inzwischen in Obsidian geändert, fragt die App nach, statt zu überschreiben.

## Personen

Unter Einstellungen → Personen lassen sich pro Rechtsgebiet bis zu acht Personen anlegen, umbenennen
und entfernen. Fach und Stichwörter bestimmen, welche Vorlesungen, Skripte und Termine bei wem landen.
In jedem Raum stehen acht Schreibtische in zwei Reihen, dazwischen liegt der Teppich mit dem Namen des Rechtsgebiets
und dem Lernstand in Prozent. Über den Personen steht nur der Nachname.
Pro Person lässt sich festlegen, in welchen Semestern es die Vorlesung gab und welche Ordner dazugehören. Beim Bearbeiten wählst du außerdem, ob die Person als Mann oder Frau im Raum sitzt; ohne Auswahl entscheidet der Vorname.

Ein Klick auf eine Person öffnet ihr Panel. Ganz oben stehen die Aktionen: In Anki lernen, Abfragen lassen
und Lernzeit starten. Läuft die Lernzeit, lässt sie sich dort stoppen und gleich notieren,
woran gearbeitet wurde. Darunter stehen der Lernstand und alles, was diese Woche zum Thema notiert wurde.
Oben mittig zeigt ein Chip die laufende Lernzeit mit Sekunden und dem Fach, dazu Pause/Weiter und Beenden.
Pausen zählen nicht und überstehen einen Neustart; jeder Abschnitt wird als eigene Sitzung gespeichert.

„In Anki lernen“ zählt die Karten beim Klick frisch und öffnet den Stapel, in dem wirklich Karten fällig sind.
Liegen sie in mehreren Unterstapeln eines Themas, öffnet sich der gemeinsame Oberstapel.

## Anki-Abfrage in der App

Fragt der Kanzleichef Anki-Karten ab, läuft das über Ankis eigenen Lernbildschirm: Anki wählt die Karte,
„Aufdecken“ und die Bewertung gehen an Anki, als hätte Nina dort geklickt. So zählen die Wiederholungen
auch für Add-ons, die auf Ankis Lernbildschirm hören. Kommt eine Bewertung nicht an, sagt die App es sofort.
Nach der Runde gleicht die App mit AnkiWeb ab.

## Lernstand

Der Lernstand einer Akte ist neu, gelesen, gelernt oder sitzt. Er kommt aus `status:` in der Notiz und
aus dem, was in der App passiert: 30 Sekunden lesen macht aus „neu“ „gelesen“, „Saß“ beim Abfragen hebt eine Stufe,
„Saß nicht“ nimmt „sitzt“ zurück. Im Reader lässt er sich oben direkt setzen. Die Notiz selbst bleibt dabei unverändert.
Hat ein Thema Anki-Stapel, zählen deren Karten genauso viel wie die Akten: reife Karten (Abstand ab 21 Tagen) ganz,
schon gesehene halb.

## Belohnungen

- **Lernserie:** Jeder Tag mit Anki-Wiederholungen, Abfrage, Lernzeit oder einer bearbeiteten Notiz zählt.
  Die Startseite zeigt die Serie und die letzten sieben Tage; ab sieben Tagen stehen Blumen am Empfang.

## Updates und das Dock

Der Updater von Tauri tauscht das ganze `Juratower.app` aus. Das Dock merkt sich ein
angeheftetes Programm aber über dieses Verzeichnis und zeigte danach ein zweites Symbol.
Juratower installiert Updates deshalb selbst (`install_update` in `src-tauri`,
`juratower_core::bundle`): Die Signatur prüft weiter der Updater beim Laden, danach wird nur
`Juratower.app/Contents` getauscht, das Bundle selbst bleibt. Gehen dabei Rechte nicht
(Admin nötig), übernimmt der normale Updater.

## Testversion

Actions → „Testbuild“ → „Run workflow“ baut aus einem Branch (Standard `react`) eine
„Juratower Test“-App als .dmg zum Herunterladen. Sie hat eigene Daten, steht neben dem
normalen Juratower und bekommt keine Updates.

## Fallplan im Gericht

Im Gericht liegt links der Fallplan: die Übungsfälle für heute, darunter was von früheren Tagen noch offen ist
und die nächsten Tage. Jeder Fall zeigt Kurzfassung, Schwerpunkte, Hinweis und passende Buchfälle, dazu
„Fall öffnen“, „Lösung zeigen“ (nur mit eigenem Link zur Lösung; beide öffnen den Browser) und „Erledigt“. Ein erledigter Fall zählt als Lerntag.

**Monat einlesen:** Unten im Gericht „Fallheft einlesen (PDF)“ wählen. Die App liest das Heft selbst aus, ohne
Internet: Tagesüberschriften wie „17. Dezember“, darunter je Fall eine Zeile mit Kürzel, Rechtsgebiet und Titel
(„S1 STRAFRECHT Ein zauderndes Trio“), dann Quelle, „Worum es geht:“, „Schwerpunkte:“, „Hinweis:“, „Aus deinen
Büchern:“ und der Link. Ein eigener Lösungslink geht mit einer Zeile „Lösung: https://…“. Vor dem Speichern
zeigt eine Vorschau alle Fälle; Datum, Titel und Links lassen sich dort ändern, einzelne Fälle abwählen. Ein neues
Heft ersetzt die Fälle desselben Monats, „Erledigt“ bleibt bei gleichen Fällen erhalten. Gespeichert wird in
`daten.json`, das PDF selbst behält die App nicht.

Das Banner am Gericht zeigt, wie viele Fälle heute und von früher offen sind. Ohne Fallplan zählt es wie bisher
die Fehlerakte, die als zweiter Reiter im Gericht bleibt.

## Das Viertel

Rund um den Turm liegen acht Felder, jedes ringsum von Straße umgeben. Straßen, Felder, Laternen, Bäume,
Fahrzeuge und die Stockwerke unter der Kanzlei kommen aus `web/public/legacy/modelle/viertel.glb`
(Blender-Projekt `Umgebung/Juratower_Umgebung.blend`, Export mit `export_umgebung_app.py`).
`district.js` setzt das Modell ein, `verkehr.js` lässt die Fahrzeuge fahren: rechts, mit Abstand und immer nur
ein Fahrzeug je Kreuzung. Ganz sieht man das Viertel beim Herauszoomen.

Auf vier Feldern stehen Gebäude, die Ninas Daten zeigen (`gebaeude.js`, Modelle aus den Blender-Projekten `Gebaeude_*`,
Export mit `export_gebaeude_app.py`):

| Gebäude | zeigt | Klick |
| --- | --- | --- |
| Gericht | Banner mit der Zahl der Einträge in der Fehlerakte | Gerichtsakte mit den offenen Fällen, Verhandlung Fall für Fall |
| Bibliothek | ein Regal je Quelle (Obsidian, Anki, Notion, PDFs, Kalender), in vier Schritten gefüllt, ohne Inhalt leer | Dateiliste mit Suche und Filtern nach Dateityp und Rechtsgebiet; ein Klick öffnet die Datei rechts |
| Statistik Tower | vorn wechseln alle 6 Sekunden Tage bis zur Klausur, Lernzeit der Woche, Lernserie und Semesterfortschritt; links steht immer das gewählte Semester (z. B. „4. Semester“) | kein Klick, die Bildschirme zeigen alles |
| Park | fünf Stufen nach der Lernzeit der letzten sieben Tage | Ring bis zur nächsten Stufe, was dafür fehlt, und ein Countdown, wann der Park ohne Lernen eine Stufe fällt (höchstens eine pro Tag) |

Der Klick ersetzt die Karten links durch das Panel des Gebäudes (`panele.js`), die Kamera fährt hin. Zurück geht es mit
dem Pfeil, mit Escape oder einem Klick ins Leere.

Parkstufen: ab 1 h Stufe 2, ab 4 h Stufe 3, ab 8 h Stufe 4, ab 14 h Stufe 5. Wer ohne Stoppuhr lernt, erreicht über
die Lerntage (1, 3 und 5 Tage) Stufe 2 bis 4. Zurück geht es höchstens eine Stufe pro Tag.

## Figuren

Mann und Frau sind Modelle mit Skelett (`figur_mann.glb`, `figur_frau.glb`, Blender-Projekt `Charaktere`, Export mit
`export_figuren_app.py`). `figuren.js` färbt Haut, Haare und Anzug je Figur ein; der Anzug hat die Farbe des Rechtsgebiets.
Ob Mann oder Frau, ergibt sich aus Anrede oder Vornamen. Wer Akten hat, tippt, vor einer Klausur schneller; sonst wird gewartet.

## Heute

Die Karte „Heute“ (React, `web/src/features/today`) zeigt nur, was heute im Kalender steht: bis zu sechs
Termine zum Lernen, zu einem Rechtsgebiet oder zu einer Vorlesung, in zeitlicher Reihenfolge. Abgehakt wird
von Hand. „Noch … h“ zählt nur die Zeit, die bei offenen Terminen noch vor einem liegt.

Die fünf wackeligsten Akten (`weakTopics` in office.js) ergeben sich aus langer Pause, Lernstand und naher
Klausur. Der Kanzleichef fragt sie auf Wunsch gesammelt ab.

## Tastatur

⌘K springt in die Suche, 1 bis 3 wechseln die Ansicht. Beim Abfragen deckt die Leertaste auf, 1 bis 3 bewerten.

## Kamera und Umgebung

Die Kamera schaut im 45°-Winkel von oben auf den Turm. Es gibt keinen Himmel: Die Stadt
liegt auf einer Insel im Wasser, links und rechts führt je eine Brücke hinaus. Das Wasser ist ein Shader
in `scene.js`. Tageszeit und Jahreszeit ändern Licht und Farben, im Winter schneit es leicht über der
ganzen Umgebung. Verschieben lässt sich die Ansicht über die ganze Insel; das Ende der Brücken bleibt
dabei immer außerhalb des Bildes (`clampTarget` in `office.js`).

## Neue Notizen aus Obsidian

Die Kanzlei hört auf Änderungen im Vault und liest neue oder geänderte Notizen von selbst ein. Weil macOS bei iCloud-Ordnern, USB-Sticks oder nach dem Ruhezustand nicht jede Änderung meldet, schaut sie zusätzlich nach, sobald du ins Fenster zurückwechselst, und sonst jede Minute. Dafür liest sie nur Anzahl, Größe und Änderungszeit der Dateien, keine Inhalte. Eingelesen wird nur, wenn sich wirklich etwas geändert hat. Das gilt auch für den PDF-Ordner.

## Bedienung

Beim ersten Start fragt die App nach Name, Kanzlei, erstem Semester und den Ordnern.
Tastenkürzel: `1` `2` `3` für Kanzlei, Kalender und Einstellungen, `←` `→` für die Etagen,
`+` `−` zum Zoomen, `Esc` zum Schließen. Die Tageszeit in der Szene folgt der Uhr, im
Winter fällt Schnee um den Turm; beides lässt sich in den Einstellungen festlegen.

Kalender: Unter Einstellungen → Daten lassen sich mehrere Kalender-Abos gleichzeitig verbinden,
zum Beispiel iCloud und Google, über ihre geheime ICS-Adresse. Die App liest sie nur. Termine
aus Abos lassen sich ausblenden, selbst eingetragene Klausuren löschen.

## Anki verbinden

In Anki: Extras → Erweiterungen → Erweiterungen herunterladen, Code `2055492159`
(AnkiConnect), Anki neu starten und offen lassen. Dann in Juratower unter „Einrichtung“ → Anki
„Verbinden“. Die Stapel werden über ihren Namen den Räumen zugeordnet; das lässt sich dort ändern.

## App-Symbol

Drei abgerundete Etagen in den Farben der Rechtsgebiete (unten Öffentliches Recht, Mitte
Strafrecht, oben Zivilrecht), kräftig und 90 % deckend, mit einem § aus Geist auf der obersten Etage.
Die Vorlage liegt in `design/icon.svg`, erzeugt von `design/icon_generator.py`. Neue Größen:
`npx tauri icon design/icon.png` (vorher das SVG als 1024-px-PNG exportieren).

## Entwickeln

```
npm install
npm run app        # App mit Live-Neuladen (auf einem Mac)
npm run app:build  # .app und .dmg für Apple Silicon
npm run dev        # nur die Oberfläche im Browser (ohne Mac-Funktionen)
npm run build      # Typen prüfen und Oberfläche nach dist/ bauen
```

### Umzug auf React

Die Oberfläche zieht Stück für Stück auf React, TypeScript, Tailwind und shadcn/ui um. Die
3D-Kanzlei bleibt Three.js. Bis alles umgezogen ist, laufen alter und neuer Teil nebeneinander:

- `web/index.html` enthält noch das bisherige Markup. React hängt seine Komponenten per Portal
  an die passenden Stellen (`web/src/App.tsx`).
- Der bisherige Code liegt unverändert in `web/public/legacy/` und läuft weiter als normale
  Skripte. Sein Stil liegt in der untersten CSS-Ebene, damit Tailwind ihn überschreiben kann.
- Alter und neuer Teil reden über `window.jt` (Funktionen der React-Seite) und Ereignisse mit
  dem Präfix `jt:` (`web/src/legacy.ts`).
- Komponenten kommen per `npx shadcn@latest add …` aus shadcn/ui oder aus Animate UI
  (`@animate-ui/…`, eingetragen in `components.json`) und werden auf die Farben der App
  angepasst. Die shadcn-Farben zeigen auf die Variablen der App, so folgen sie der Akzentfarbe.

Schon in React: die Update-Anzeige oben rechts, der Startbildschirm, die Zeitleiste der Semester und das Dock (`web/src/features/`). Zeitleiste und Dock nutzen die Tabs und Tooltips von Animate UI (`web/src/components/animate-ui/`) mit Motion; der bestehende Code meldet Etage und Ansicht über `jt:timeline` und `jt:view` und nimmt Wechsel über `window.legacy` an.

### Startbildschirm

Beim Start fallen die drei Etagen des Logos nacheinander ein, darunter laufen die echten
Ladeschritte (Akten, Skripte, Anki), unten steht ein Zitat. Der bestehende Code meldet die
Schritte über `jt:boot`. Der Bildschirm bleibt mindestens 3 Sekunden und höchstens 12.
Die Zitate in `web/src/features/splash/quotes.ts` haben alle eine geprüfte Quelle oder sind
bekannte Rechtsgrundsätze. Das Logo erzeugt `design/icon_generator.py splash`.

Aufbau:

- `core/`: Rust-Kern ohne Tauri. Liest den Vault, wertet Frontmatter, Links und Tags aus.
  Tests: `cd core && cargo test`.
  Probelauf auf einem Ordner: `cargo run --example scan -- ~/Pfad/zum/Vault`.
- `src-tauri/`: Tauri-2-App. Befehle `scan_vault`, `scan_pdfs`, `watch_vault` (meldet Änderungen
  als Ereignis `vault-changed`), `anki` (nur 127.0.0.1:8765), `load_data`/`save_data` (atomar,
  mit `daten.bak.json`). Rust liest nur im Benutzerordner und unter `/Volumes`.
  An Anki gehen nur die Aktionen, die die App braucht (`core/src/guard.rs`). Kalender-Abos und ihre
  Weiterleitungen laden nur von https-Adressen im Internet, nie von localhost oder IP-Adressen.
  Eine Content-Security-Policy (`tauri.conf.json`) erlaubt Skripte nur aus der App selbst.
- **Speicher:** `daten.json` ist der eigentliche Speicher. Beim Start legt Rust den Inhalt als
  `window.__JT_DATA__` bereit, bevor das erste Skript läuft. `store` in `base.js` hält ihn im Arbeitsspeicher
  und schreibt Änderungen höchstens etwa einmal pro Sekunde zurück, mit einem Zähler `kanzlei.__rev`, damit ein
  Fenster mit altem Stand nichts Neueres überschreibt. Der localStorage bekommt nur eine Kopie für ältere
  Versionen. Beim ersten Start nach dem Umbau (ohne `kanzlei.__speicher` in `daten.json`) zieht der Stand aus
  dem localStorage von selbst um. Notion-Schlüssel und Kalender-Adressen wandern dabei in den Schlüsselbund
  (Dienst `de.timborabora.juratower`) und verschwinden erst danach aus den Daten.
- `web/public/legacy/style.css`: die bisherige Gestaltung.
- `web/public/legacy/js/`: die Oberfläche in Teilen, in Ladereihenfolge: `base.js` (Grundlagen, Semester, Beispieldaten, Kalenderimport), `scene.js` (3D-Kanzlei, Himmel, Jahreszeiten), `office.js` (Lernstand, Zeitstrahl, Etagenwechsel, Kamera), `people.js` (Personen, Sekretariat, Dr. Brandt), `app.js` (Mac-App, Updates, Anki, Training), `settings.js` (Einstellungen, Bildschleife), `start.js` (Ersteinrichtung, Tastenkürzel, Start). Es sind normale Skripte, sie teilen sich einen gemeinsamen Gültigkeitsbereich. Die Updates liegen inzwischen in React.
- `src/pdfjs/`: pdf.js 4.10 (Apache-2.0) für den eingebauten PDF-Leser, lokal und ohne Skriptausführung in PDFs.
- Three.js, die Nachbearbeitungs-Effekte (`three-post.js`) und die Schrift liegen lokal daneben, die App lädt nichts aus dem Netz.

## Neue Version veröffentlichen

1. Version in `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml` und `package.json` erhöhen.
2. Committen und einen Tag setzen: `git tag v0.2.0 && git push origin main --tags`.
3. GitHub Actions baut die App und legt das Release samt `latest.json` an. Installierte Apps
   finden das Update beim nächsten Start.

Für die Update-Signatur braucht das Repository das Secret `TAURI_SIGNING_PRIVATE_KEY`
(Settings → Secrets and variables → Actions). Den privaten Schlüssel gut aufheben: geht er
verloren, können installierte Apps keine Updates mehr annehmen.

## Prüfungen

`.github/workflows/checks.yml` kompiliert bei jedem Push und prüft täglich npm- und
Rust-Abhängigkeiten auf bekannte Sicherheitslücken sowie die Größe der Oberfläche.
