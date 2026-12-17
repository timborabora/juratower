//! Native Seite von Juratower: Vault und PDFs einlesen, auf Änderungen achten,
//! mit Anki sprechen und Ninas Daten sicher im App-Ordner speichern.

use juratower_core::guard::{anki_action_ok, data_is_stale, ics_host_ok};
use juratower_core::{resolve_allowed, resolve_note, Note, Pdf};
use notify_debouncer_mini::{new_debouncer, notify::RecursiveMode, DebounceEventResult, DebouncedEventBatch, Debouncer};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager, State};

/// Höchstgröße der gespeicherten Daten (Noten, Lernzeiten …).
const MAX_DATA_BYTES: usize = 20 * 1024 * 1024;

#[derive(Default)]
struct Watcher(Mutex<Option<Debouncer<notify_debouncer_mini::notify::RecommendedWatcher>>>);

fn home(app: &AppHandle) -> Result<PathBuf, String> {
    app.path().home_dir().map_err(|e| e.to_string())
}

/// Erlaubt sind der Benutzerordner und USB-Sticks unter /Volumes.
fn allowed(app: &AppHandle, path: &str) -> Result<PathBuf, String> {
    resolve_allowed(path, &home(app)?, &[PathBuf::from("/Volumes")])
}

#[tauri::command]
async fn scan_vault(app: AppHandle, path: String) -> Result<Vec<Note>, String> {
    let root = allowed(&app, &path)?;
    tauri::async_runtime::spawn_blocking(move || juratower_core::scan_vault(&root))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn scan_pdfs(app: AppHandle, path: String) -> Result<Vec<Pdf>, String> {
    let root = allowed(&app, &path)?;
    tauri::async_runtime::spawn_blocking(move || juratower_core::scan_pdfs(&root))
        .await
        .map_err(|e| e.to_string())?
}

/// Fingerabdruck eines Ordners (nur Metadaten), damit das Fenster ohne Dateimeldung
/// des Systems erkennt, ob es neu einlesen muss. `kind` ist "md" oder "pdf".
#[tauri::command]
async fn dir_stamp(app: AppHandle, path: String, kind: String) -> Result<String, String> {
    let root = allowed(&app, &path)?;
    let exts: &'static [&'static str] = match kind.as_str() {
        "md" => &["md", "pdf"],
        "pdf" => &["pdf"],
        _ => return Err("unbekannte Art".into()),
    };
    tauri::async_runtime::spawn_blocking(move || juratower_core::dir_stamp(&root, exts))
        .await
        .map_err(|e| e.to_string())?
}

/// Lädt das Update (die Signatur prüft der Updater dabei) und installiert es so, dass ein im
/// Dock angeheftetes Juratower angeheftet bleibt: Unter macOS wird nur der Inhalt des
/// Bundles getauscht, nicht das Bundle selbst. Klappt das nicht (z. B. weil Admin-Rechte
/// nötig sind), übernimmt der normale Updater. Fortschritt kommt als `upd-progress`.
#[tauri::command]
async fn install_update(app: AppHandle) -> Result<(), String> {
    use tauri_plugin_updater::UpdaterExt;
    let update = app
        .updater()
        .map_err(|e| e.to_string())?
        .check()
        .await
        .map_err(|e| e.to_string())?
        .ok_or("Kein Update verfügbar")?;
    let handle = app.clone();
    let mut got = 0usize;
    let bytes = update
        .download(
            move |chunk, total| {
                got += chunk;
                let _ = handle.emit("upd-progress", (got, total));
            },
            || {},
        )
        .await
        .map_err(|e| e.to_string())?;
    #[cfg(target_os = "macos")]
    {
        let bundle = std::env::current_exe()
            .ok()
            .and_then(|p| p.canonicalize().ok())
            .and_then(|p| juratower_core::bundle::bundle_of(&p));
        if let Some(bundle) = bundle {
            match juratower_core::bundle::install_contents(&bundle, &bytes) {
                Ok(()) => return Ok(()),
                Err(e) => eprintln!("Update im Bundle nicht möglich, normaler Weg: {e}"),
            }
        }
    }
    update.install(bytes).map_err(|e| e.to_string())
}

/// Beobachtet den Vault und meldet geänderte Notizen als Ereignis `vault-changed`.
#[tauri::command]
fn watch_vault(app: AppHandle, state: State<'_, Watcher>, path: String) -> Result<(), String> {
    let root = allowed(&app, &path)?;
    let handle = app.clone();
    let mut debouncer = new_debouncer(Duration::from_millis(1200), move |res: DebounceEventResult| {
        let changed = match res {
            Ok(DebouncedEventBatch::Events(events)) => events.iter().any(|e| {
                let p = &e.path;
                let md = p.extension().map(|x| x.eq_ignore_ascii_case("md")).unwrap_or(false);
                let hidden = p.components().any(|c| c.as_os_str().to_string_lossy().starts_with('.'));
                md && !hidden
            }),
            // Das System hat Ereignisse verpasst: sicherheitshalber neu einlesen
            Ok(DebouncedEventBatch::Rescan) => true,
            _ => false,
        };
        if changed {
            let _ = handle.emit("vault-changed", ());
        }
    })
    .map_err(|e| e.to_string())?;
    debouncer.watcher().watch(&root, RecursiveMode::Recursive).map_err(|e| e.to_string())?;
    // Ein vorheriger Wächter wird dabei beendet
    *state.0.lock().map_err(|e| e.to_string())? = Some(debouncer);
    Ok(())
}

#[tauri::command]
fn list_volumes() -> Vec<String> {
    fs::read_dir("/Volumes")
        .map(|it| {
            it.flatten()
                .filter(|e| e.file_type().map(|t| t.is_dir()).unwrap_or(false))
                .map(|e| e.file_name().to_string_lossy().to_string())
                .filter(|n| n != "Macintosh HD" && !n.starts_with('.'))
                .map(|n| format!("/Volumes/{n}"))
                .collect()
        })
        .unwrap_or_default()
}

#[derive(serde::Serialize)]
struct NoteFile {
    content: String,
    mtime: u64,
}

/// Liest eine Notiz aus dem Vault (mit Frontmatter) für den Editor.
#[tauri::command]
async fn read_note(app: AppHandle, vault: String, path: String) -> Result<NoteFile, String> {
    let root = allowed(&app, &vault)?;
    let file = resolve_note(&root, &path)?;
    let (content, mtime) = juratower_core::read_note(&file)?;
    Ok(NoteFile { content, mtime })
}

/// Speichert eine bearbeitete Notiz im Vault. Obsidian übernimmt die Änderung von selbst.
#[tauri::command]
async fn write_note(app: AppHandle, vault: String, path: String, content: String, mtime: Option<u64>) -> Result<u64, String> {
    let root = allowed(&app, &vault)?;
    let file = resolve_note(&root, &path)?;
    tauri::async_runtime::spawn_blocking(move || juratower_core::write_note(&file, &content, mtime)).await.map_err(|e| e.to_string())?
}

/// Fragt die Notion-API ab (nur lesende Endpunkte, nur api.notion.com).
#[tauri::command]
async fn notion(token: Option<String>, method: String, path: String, body: Option<serde_json::Value>) -> Result<serde_json::Value, String> {
    let ok_path = {
        let p = path.split('?').next().unwrap_or("");
        let id = |x: &str| x.len() >= 32 && x.len() <= 36 && x.chars().all(|c| c.is_ascii_hexdigit() || c == '-');
        let parts: Vec<&str> = p.trim_start_matches("/v1/").split('/').collect();
        p.starts_with("/v1/")
            && match parts.as_slice() {
                ["search"] => method == "POST",
                ["blocks", b, "children"] => id(b) && method == "GET",
                ["pages", pg] => id(pg) && method == "GET",
                ["databases", d, "query"] => id(d) && method == "POST",
                _ => false,
            }
            && path.chars().all(|c| c.is_ascii_alphanumeric() || "/-_?=&".contains(c))
    };
    if !ok_path {
        return Err("Diese Notion-Abfrage ist nicht erlaubt.".into());
    }
    // Ohne mitgegebenen Schlüssel gilt der aus dem Schlüsselbund
    let token = match token.filter(|t| !t.trim().is_empty()) {
        Some(t) => t,
        None => secret_read("notion".into()).await?.ok_or("Kein Notion-Schlüssel gespeichert.")?,
    };
    let token = token.trim();
    if token.is_empty() || token.len() > 200 || !token.chars().all(|c| c.is_ascii_alphanumeric() || c == '_') {
        return Err("Der Notion-Schlüssel sieht ungültig aus.".into());
    }
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(25))
        .connect_timeout(Duration::from_secs(8))
        .user_agent("Juratower")
        .build()
        .map_err(|e| e.to_string())?;
    let url = format!("https://api.notion.com{path}");
    let req = if method == "POST" { client.post(&url).json(&body.unwrap_or_else(|| serde_json::json!({}))) } else { client.get(&url) };
    let res = req
        .bearer_auth(token)
        .header("Notion-Version", "2022-06-28")
        .send()
        .await
        .map_err(|_| "Notion ist nicht erreichbar.".to_string())?;
    let status = res.status();
    let v: serde_json::Value = res.json().await.map_err(|_| "Notion hat keine gültige Antwort geschickt.".to_string())?;
    if status.as_u16() == 429 {
        return Err("RATE".into());
    }
    if !status.is_success() {
        let msg = v.get("message").and_then(|m| m.as_str()).unwrap_or("Fehler");
        return Err(if status.as_u16() == 401 { "Der Notion-Schlüssel stimmt nicht.".into() } else { format!("Notion: {msg}") });
    }
    Ok(v)
}

/// Liest ein PDF (nur aus erlaubten Ordnern) für den eingebauten Leser.
#[tauri::command]
async fn read_pdf(app: AppHandle, path: String) -> Result<tauri::ipc::Response, String> {
    let file = allowed(&app, &path)?;
    let is_pdf = file.extension().and_then(|e| e.to_str()).map(|e| e.eq_ignore_ascii_case("pdf")).unwrap_or(false);
    if !is_pdf || !file.is_file() {
        return Err("Das ist keine PDF-Datei.".into());
    }
    let len = fs::metadata(&file).map_err(|e| e.to_string())?.len();
    if len > 300 * 1024 * 1024 {
        return Err("Die PDF ist zu groß für den Leser.".into());
    }
    let bytes = tauri::async_runtime::spawn_blocking(move || fs::read(&file)).await.map_err(|e| e.to_string())?.map_err(|e| e.to_string())?;
    Ok(tauri::ipc::Response::new(bytes))
}

/// Lädt ein Kalender-Abo (iCloud, Google …) als ICS-Text, nur lesend.
#[tauri::command]
async fn fetch_ics(url: Option<String>, cal: Option<String>) -> Result<String, String> {
    // Adresse direkt (beim Hinzufügen) oder aus dem Schlüsselbund (gespeicherte Abos)
    let url = match (url.filter(|u| !u.trim().is_empty()), cal) {
        (Some(u), _) => u,
        (None, Some(id)) => secret_read(format!("cal.{id}")).await?.ok_or("Die Adresse dieses Kalenders fehlt im Schlüsselbund.")?,
        _ => return Err("Keine Kalender-Adresse angegeben.".into()),
    };
    // Nur Kalender-Abos über HTTPS (webcal:// ist dasselbe), keine lokalen Adressen
    let url = url.trim();
    let url = if let Some(rest) = url.strip_prefix("webcal://") { format!("https://{rest}") } else { url.to_string() };
    let parsed = reqwest::Url::parse(&url).map_err(|_| "Die Adresse ist ungültig.".to_string())?;
    if parsed.scheme() != "https" {
        return Err("Nur https- oder webcal-Adressen sind erlaubt.".into());
    }
    if !ics_host_ok(parsed.host_str().unwrap_or("")) {
        return Err("Diese Adresse ist nicht erlaubt.".into());
    }
    // Weiterleitungen nur auf https und erlaubte Hosts, höchstens fünf
    let redirects = reqwest::redirect::Policy::custom(|attempt| {
        let ok = attempt.url().scheme() == "https" && ics_host_ok(attempt.url().host_str().unwrap_or(""));
        if !ok {
            attempt.error("Der Kalender leitet auf eine nicht erlaubte Adresse weiter.")
        } else if attempt.previous().len() > 5 {
            attempt.error("Zu viele Weiterleitungen.")
        } else {
            attempt.follow()
        }
    });
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(20))
        .connect_timeout(Duration::from_secs(8))
        .redirect(redirects)
        .user_agent("Juratower")
        .build()
        .map_err(|e| e.to_string())?;
    // Kein Zwischenspeicher unterwegs: immer den aktuellen Stand holen
    let res = client
        .get(parsed)
        .header(reqwest::header::CACHE_CONTROL, "no-cache")
        .header(reqwest::header::PRAGMA, "no-cache")
        .send()
        .await.map_err(|_| "Der Kalender ist nicht erreichbar.".to_string())?;
    if !res.status().is_success() {
        return Err(format!("Der Kalender antwortet mit Fehler {}.", res.status().as_u16()));
    }
    const MAX: usize = 8 * 1024 * 1024;
    if res.content_length().unwrap_or(0) as usize > MAX {
        return Err("Der Kalender ist zu groß.".into());
    }
    let bytes = res.bytes().await.map_err(|e| e.to_string())?;
    if bytes.len() > MAX {
        return Err("Der Kalender ist zu groß.".into());
    }
    let text = String::from_utf8_lossy(&bytes).into_owned();
    if !text.contains("BEGIN:VCALENDAR") {
        return Err("Unter dieser Adresse liegt kein Kalender.".into());
    }
    Ok(text)
}

/// Leitet eine Anfrage an AnkiConnect weiter (nur an 127.0.0.1:8765, nur erlaubte Aktionen).
#[tauri::command]
async fn anki(action: String, params: Option<serde_json::Value>) -> Result<serde_json::Value, String> {
    if !anki_action_ok(&action) {
        return Err(format!("Die Anki-Aktion „{action}“ ist nicht erlaubt."));
    }
    let body = serde_json::json!({ "action": action, "version": 6, "params": params.unwrap_or_else(|| serde_json::json!({})) });
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(6))
        .connect_timeout(Duration::from_secs(3))
        .build()
        .map_err(|e| e.to_string())?;
    let res = client
        .post("http://127.0.0.1:8765")
        .json(&body)
        .send()
        .await
        .map_err(|_| "Anki antwortet nicht. Ist Anki geöffnet und AnkiConnect installiert?".to_string())?;
    let v: serde_json::Value = res.json().await.map_err(|e| format!("Unerwartete Antwort von Anki: {e}"))?;
    match v.get("error") {
        Some(e) if !e.is_null() => Err(e.as_str().unwrap_or("Anki meldet einen Fehler").to_string()),
        _ => Ok(v.get("result").cloned().unwrap_or(serde_json::Value::Null)),
    }
}

/// Geheimnisse (Notion-Schlüssel, Kalender-Adressen) liegen im macOS-Schlüsselbund, nicht in daten.json.
const KEYCHAIN_SERVICE: &str = "de.timborabora.juratower";

fn secret_entry(name: &str) -> Result<keyring::Entry, String> {
    let ok = name == "notion"
        || name
            .strip_prefix("cal.")
            .is_some_and(|id| !id.is_empty() && id.len() <= 40 && id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_'));
    if !ok {
        return Err("Unbekannter Eintrag im Schlüsselbund.".into());
    }
    keyring::Entry::new(KEYCHAIN_SERVICE, name).map_err(|e| e.to_string())
}

async fn secret_read(name: String) -> Result<Option<String>, String> {
    tauri::async_runtime::spawn_blocking(move || match secret_entry(&name)?.get_password() {
        Ok(v) => Ok(Some(v)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(e) => Err(format!("Schlüsselbund: {e}")),
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Legt ein Geheimnis im Schlüsselbund ab und liest es zur Kontrolle zurück. Erst wenn das klappt,
/// entfernt die Oberfläche es aus ihren eigenen Daten.
#[tauri::command]
async fn secret_set(name: String, value: String) -> Result<(), String> {
    if value.is_empty() || value.len() > 4096 {
        return Err("Ungültiger Wert.".into());
    }
    let n = name.clone();
    let v = value.clone();
    tauri::async_runtime::spawn_blocking(move || secret_entry(&n)?.set_password(&v).map_err(|e| format!("Schlüsselbund: {e}")))
        .await
        .map_err(|e| e.to_string())??;
    match secret_read(name).await? {
        Some(back) if back == value => Ok(()),
        _ => Err("Schlüsselbund: Der Eintrag ließ sich nicht zurücklesen.".into()),
    }
}

#[tauri::command]
async fn secret_delete(name: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || match secret_entry(&name)?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(format!("Schlüsselbund: {e}")),
    })
    .await
    .map_err(|e| e.to_string())?
}

fn data_file(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join("daten.json"))
}

#[tauri::command]
fn load_data(app: AppHandle) -> Result<Option<String>, String> {
    read_data(&app)
}

fn read_data(app: &AppHandle) -> Result<Option<String>, String> {
    let f = data_file(app)?;
    for p in [f.clone(), f.with_extension("bak.json")] {
        if let Ok(s) = fs::read_to_string(&p) {
            if serde_json::from_str::<serde_json::Value>(&s).is_ok() {
                return Ok(Some(s));
            }
        }
    }
    Ok(None)
}

/// Schreibt atomar: erst in eine temporäre Datei, dann umbenennen. Die vorige
/// Fassung bleibt als `daten.bak.json` erhalten.
#[tauri::command]
fn save_data(app: AppHandle, json: String) -> Result<(), String> {
    if json.len() > MAX_DATA_BYTES {
        return Err("Daten sind zu groß".into());
    }
    serde_json::from_str::<serde_json::Value>(&json).map_err(|e| format!("Ungültige Daten: {e}"))?;
    let f = data_file(&app)?;
    // Ein Fenster mit altem Stand darf keinen neueren überschreiben
    if let Ok(existing) = fs::read_to_string(&f) {
        if data_is_stale(&existing, &json) {
            return Err("STALE".into());
        }
    }
    write_atomic(&f, &json)
}

fn write_atomic(f: &Path, json: &str) -> Result<(), String> {
    let tmp = f.with_extension("tmp");
    fs::write(&tmp, json).map_err(|e| e.to_string())?;
    if f.exists() {
        let _ = fs::copy(f, f.with_extension("bak.json"));
    }
    fs::rename(&tmp, f).map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .manage(Watcher::default())
        .setup(|app| {
            // Das Fenster entsteht hier statt aus tauri.conf.json, damit der Inhalt von daten.json schon
            // vor dem ersten Skript als window.__JT_DATA__ bereitliegt (der Speicher der Oberfläche).
            let data = read_data(app.handle()).unwrap_or(None);
            let script = format!("window.__JT_DATA__={};", serde_json::to_string(&data)?);
            let cfg = app
                .config()
                .app
                .windows
                .iter()
                .find(|w| w.label == "main")
                .cloned()
                .ok_or("Fenster „main“ fehlt in tauri.conf.json")?;
            tauri::WebviewWindowBuilder::from_config(app.handle(), &cfg)?
                .initialization_script(&script)
                .build()?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            scan_vault, scan_pdfs, dir_stamp, install_update, watch_vault, list_volumes, anki, fetch_ics, read_pdf, read_note, write_note, notion, load_data, save_data,
            secret_set, secret_delete
        ])
        .run(tauri::generate_context!())
        .expect("Juratower konnte nicht gestartet werden");
}
