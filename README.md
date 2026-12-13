# Juratower

Eine Lern-Kanzlei als 3D-Hochhaus für das Jurastudium. Jedes Semester ist eine Etage,
die Rechtsgebiete sind Räume, und die Figuren arbeiten mit den eigenen Obsidian-Notizen.
Dazu kommen Anki, der Studienkalender, ein Trainingsraum für Schemata und Definitionen,
eine Fehlerakte, ein Lernzeit-Timer und ein Sekretariat für Klausuren, Noten und PDFs.

Die App liest den Vault und den PDF-Ordner nur. Eigene Daten (Noten, Fehlerakte,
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

## Anki verbinden

In Anki: Extras → Erweiterungen → Erweiterungen herunterladen, Code `2055492159`
(AnkiConnect), Anki neu starten und offen lassen. Dann in Juratower unter „Einrichtung“ → Anki
„Verbinden“. Die Stapel werden über ihren Namen den Räumen zugeordnet; das lässt sich dort ändern.

## Entwickeln

```
npm install
npm run dev        # App mit Live-Neuladen (auf einem Mac)
npm run build      # .app und .dmg für Apple Silicon
```

Aufbau:

- `core/`: Rust-Kern ohne Tauri. Liest den Vault, wertet Frontmatter, Links und Tags aus und
  erkennt Prüfungsschemata und Definitionen. Tests: `cd core && cargo test`.
  Probelauf auf einem Ordner: `cargo run --example scan -- ~/Pfad/zum/Vault`.
- `src-tauri/`: Tauri-2-App. Befehle `scan_vault`, `scan_pdfs`, `watch_vault` (meldet Änderungen
  als Ereignis `vault-changed`), `anki` (nur 127.0.0.1:8765), `load_data`/`save_data` (atomar,
  mit `daten.bak.json`). Rust liest nur im Benutzerordner und unter `/Volumes`.
- `src/index.html`: die Oberfläche mit der 3D-Kanzlei (Three.js, die Nachbearbeitungs-Effekte in `three-post.js` und die Schrift liegen lokal daneben).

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
