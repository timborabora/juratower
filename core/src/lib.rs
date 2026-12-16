//! Kern von Juratower: liest Notizen aus einem Obsidian-Vault, wertet Frontmatter,
//! Links und Tags aus und erkennt Prüfungsschemata und Definitionen.
//! Das Modul kennt kein Tauri und lässt sich auf jedem System testen.

pub mod bundle;

use regex::Regex;
use serde::Serialize;
use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::OnceLock;
use walkdir::WalkDir;

/// Höchstzahl an Dateien pro Durchlauf, damit ein falsch gewählter Ordner
/// (etwa der ganze Benutzerordner) die App nicht lahmlegt.
pub const MAX_FILES: usize = 4000;
/// Maximale Ordnertiefe beim Einlesen.
pub const MAX_DEPTH: usize = 8;
/// Größere Notizen werden übersprungen (2 MB).
pub const MAX_NOTE_BYTES: u64 = 2 * 1024 * 1024;

#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct Schema {
    pub key: String,
    pub items: Vec<String>,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct Definition {
    pub term: String,
    pub def: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Note {
    pub title: String,
    /// Pfad relativ zum Vault, immer mit `/` getrennt.
    pub path: String,
    /// Text ohne Frontmatter.
    pub body: String,
    pub links: Vec<String>,
    pub tags: Vec<String>,
    /// `neu`, `gelesen`, `gelernt` oder `sitzt`.
    pub status: String,
    /// Letzte Wiederholung als `JJJJ-MM-TT`.
    pub rep: Option<String>,
    pub fm_sem: Option<u32>,
    pub schemas: Vec<Schema>,
    pub defs: Vec<Definition>,
}

#[derive(Debug, Clone, Serialize)]
pub struct Pdf {
    pub name: String,
    pub rel: String,
    pub full: String,
    pub size: u64,
}

fn re(cell: &'static OnceLock<Regex>, pat: &str) -> &'static Regex {
    cell.get_or_init(|| Regex::new(pat).expect("ungültiger regulärer Ausdruck"))
}

/// Entfernt Wiki-Link-Klammern und Markdown-Hervorhebungen.
pub fn clean(s: &str) -> String {
    static LINK: OnceLock<Regex> = OnceLock::new();
    let l = re(&LINK, r"\[\[([^\]|]+)(?:\|([^\]]*))?\]\]");
    let s = l.replace_all(s, |c: &regex::Captures| {
        c.get(2).or(c.get(1)).map(|m| m.as_str().to_string()).unwrap_or_default()
    });
    s.chars().filter(|c| !matches!(c, '*' | '_' | '`')).collect::<String>().trim().to_string()
}

/// Trennt das YAML-Frontmatter ab. Gibt die Schlüssel-Wert-Paare, die Tag-Liste
/// aus dem Frontmatter und den restlichen Text zurück.
pub fn split_frontmatter(text: &str) -> (Vec<(String, String)>, Vec<String>, String) {
    let text = text.strip_prefix('\u{feff}').unwrap_or(text);
    let norm = text.replace("\r\n", "\n");
    if !norm.starts_with("---") {
        return (vec![], vec![], norm);
    }
    let after = match norm.find('\n') {
        Some(i) => &norm[i + 1..],
        None => return (vec![], vec![], norm),
    };
    let end = after.find("\n---").map(|i| (i, i + 4)).or_else(|| after.starts_with("---").then_some((0, 3)));
    let Some((fm_end, close_end)) = end else { return (vec![], vec![], norm) };
    let fm = &after[..fm_end];
    let mut rest = &after[close_end..];
    // Rest der Schlusszeile und genau einen Zeilenumbruch überspringen
    if let Some(i) = rest.find('\n') {
        if rest[..i].trim().is_empty() {
            rest = &rest[i + 1..];
        }
    } else if rest.trim().is_empty() {
        rest = "";
    }
    let mut pairs = vec![];
    let mut tags = vec![];
    let mut in_tags = false;
    for line in fm.lines() {
        if let Some(item) = line.trim_start().strip_prefix("- ") {
            if in_tags {
                let t = item.trim().trim_matches(|c| c == '"' || c == '\'').trim_start_matches('#');
                if !t.is_empty() {
                    tags.push(t.to_string());
                }
            }
            continue;
        }
        in_tags = false;
        if let Some((k, v)) = line.split_once(':') {
            let k = k.trim().to_lowercase();
            if k.is_empty() || k.contains(' ') {
                continue;
            }
            let v = v.trim().trim_matches(|c| c == '"' || c == '\'').to_string();
            if k == "tags" || k == "tag" {
                if v.is_empty() {
                    in_tags = true;
                } else {
                    for t in v.trim_matches(|c| c == '[' || c == ']').split(',') {
                        let t = t.trim().trim_matches(|c| c == '"' || c == '\'').trim_start_matches('#');
                        if !t.is_empty() {
                            tags.push(t.to_string());
                        }
                    }
                }
            }
            pairs.push((k, v));
        }
    }
    (pairs, tags, rest.to_string())
}

pub fn normalize_status(s: &str) -> String {
    let s = s.trim().to_lowercase();
    match s.as_str() {
        "neu" | "gelesen" | "gelernt" | "sitzt" => s,
        _ if s.contains("sitz") || s.contains("fertig") || s.contains("kann") => "sitzt".into(),
        _ if s.contains("lern") => "gelernt".into(),
        _ if s.contains("les") => "gelesen".into(),
        _ => "neu".into(),
    }
}

pub fn extract_links(body: &str) -> Vec<String> {
    static L: OnceLock<Regex> = OnceLock::new();
    re(&L, r"\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]")
        .captures_iter(body)
        .map(|c| c[1].trim().to_string())
        .collect()
}

pub fn extract_tags(body: &str) -> Vec<String> {
    static T: OnceLock<Regex> = OnceLock::new();
    let mut seen = HashSet::new();
    re(&T, r"(?m)(?:^|\s)#([\p{L}\d_/-]+)")
        .captures_iter(body)
        .map(|c| c[1].to_string())
        .filter(|t| seen.insert(t.clone()))
        .collect()
}

/// Nummerierte Listen (ab drei Punkten) und Aufzählungen unter einer Überschrift
/// werden als Prüfungsschema erkannt. Eingerückte Unterpunkte zählen nicht mit.
pub fn extract_schemas(title: &str, body: &str) -> Vec<Schema> {
    static HEAD: OnceLock<Regex> = OnceLock::new();
    static OL: OnceLock<Regex> = OnceLock::new();
    static UL: OnceLock<Regex> = OnceLock::new();
    let head_re = re(&HEAD, r"^#{1,4}\s+(.*)");
    let ol_re = re(&OL, r"^\d+[.)]\s+(.*)");
    let ul_re = re(&UL, r"^[-*]\s+(.*)");
    let mut out = vec![];
    let mut head = title.to_string();
    let mut cur: Option<Vec<String>> = None;
    let mut kind = "";
    let close = |cur: &mut Option<Vec<String>>, kind: &mut &str, head: &str, out: &mut Vec<Schema>| {
        if let Some(items) = cur.take() {
            if items.len() >= 3 {
                out.push(Schema { key: head.to_string(), items });
            }
        }
        *kind = "";
    };
    for line in body.lines() {
        if let Some(c) = head_re.captures(line) {
            close(&mut cur, &mut kind, &head, &mut out);
            head = clean(&c[1]);
            continue;
        }
        if let Some(c) = ol_re.captures(line) {
            if kind != "ol" {
                close(&mut cur, &mut kind, &head, &mut out);
                cur = Some(vec![]);
                kind = "ol";
            }
            cur.as_mut().unwrap().push(clean(&c[1]));
            continue;
        }
        if let Some(c) = ul_re.captures(line) {
            if kind == "ol" {
                continue;
            }
            if kind != "ul" {
                close(&mut cur, &mut kind, &head, &mut out);
                cur = Some(vec![]);
                kind = "ul";
            }
            cur.as_mut().unwrap().push(clean(&c[1]));
            continue;
        }
        if line.starts_with(char::is_whitespace) && !kind.is_empty() && !line.trim().is_empty() {
            continue;
        }
        if !line.trim().is_empty() {
            close(&mut cur, &mut kind, &head, &mut out);
        }
    }
    close(&mut cur, &mut kind, &head, &mut out);
    out.retain(|s| s.items.iter().all(|i| i.chars().count() < 160));
    out
}

fn first_sentence(s: &str) -> String {
    let b = s.as_bytes();
    for (i, c) in s.char_indices() {
        if (c == '.' || c == '!') && (i + 1 >= b.len() || b[i + 1] == b' ') {
            return s[..=i].to_string();
        }
    }
    s.to_string()
}

/// Erkennt Definitionen aus Zeilen wie „Wegnahme: Bruch fremden …“ und aus
/// ersten Sätzen wie „Die Willenserklärung ist …“.
pub fn extract_definitions(body: &str) -> Vec<Definition> {
    static FIRST: OnceLock<Regex> = OnceLock::new();
    static LINE: OnceLock<Regex> = OnceLock::new();
    static SKIP: OnceLock<Regex> = OnceLock::new();
    let first_re = re(&FIRST, r"^(?:(?:Der|Die|Das|Eine?|Unter)\s+)?([A-ZÄÖÜ][\w-]+(?:\s[\w-]+)?)\s+(?:ist|sind|bezeichnet|meint|bedeutet)\s+(.+?[.!])(?:\s|$)");
    let line_re = re(&LINE, r"^\s*(?:[-*]\s+)?\*{0,2}([^:*\n\[\]]{2,40}?)\*{0,2}:\s+(.{15,})$");
    let skip_re = re(&SKIP, r"(?i)^(beispiel|siehe|vgl|hinweis|quelle|todo|unklar|\d)");
    let mut out = vec![];
    let mut seen = HashSet::new();
    let mut add = |term: &str, def: &str| {
        let term = clean(term);
        let def = clean(def);
        if def.split_whitespace().count() < 3 || !seen.insert(term.to_lowercase()) {
            return;
        }
        out.push(Definition { term, def });
    };
    if let Some(first) = body.lines().find(|l| {
        let t = l.trim();
        !t.is_empty() && !t.starts_with(['#', '-', '*']) && !t.starts_with(|c: char| c.is_ascii_digit())
    }) {
        let c1 = clean(first);
        if let Some(c) = first_re.captures(&c1) {
            add(&c[1], &first_sentence(&c1));
        }
    }
    for line in body.lines() {
        if let Some(c) = line_re.captures(line) {
            let term = c[1].trim();
            if term.split_whitespace().count() <= 5 && !skip_re.is_match(term) {
                add(term, &c[2]);
            }
        }
    }
    out
}

/// Wertet eine einzelne Notiz aus.
pub fn parse_note(title: &str, rel_path: &str, text: &str) -> Note {
    let (pairs, fm_tags, body) = split_frontmatter(text);
    let get = |k: &str| pairs.iter().find(|(key, _)| key == k).map(|(_, v)| v.as_str());
    static DATE: OnceLock<Regex> = OnceLock::new();
    let rep = get("wiederholt").and_then(|v| re(&DATE, r"(\d{4})-(\d{2})-(\d{2})").find(v)).map(|m| m.as_str().to_string());
    let fm_sem = get("semester").and_then(|v| v.trim().split(|c: char| !c.is_ascii_digit()).next()).and_then(|v| v.parse().ok());
    let mut tags = extract_tags(&body);
    for t in fm_tags {
        if !tags.contains(&t) {
            tags.push(t);
        }
    }
    Note {
        title: title.to_string(),
        path: rel_path.to_string(),
        links: extract_links(&body),
        tags,
        status: normalize_status(get("status").unwrap_or("neu")),
        rep,
        fm_sem,
        schemas: extract_schemas(title, &body),
        defs: extract_definitions(&body),
        body,
    }
}

fn hidden(e: &walkdir::DirEntry) -> bool {
    e.depth() > 0 && e.file_name().to_string_lossy().starts_with('.')
}

fn rel(root: &Path, p: &Path) -> String {
    p.strip_prefix(root).unwrap_or(p).components().map(|c| c.as_os_str().to_string_lossy()).collect::<Vec<_>>().join("/")
}

fn has_ext(p: &Path, ext: &str) -> bool {
    p.extension().map(|e| e.to_string_lossy().eq_ignore_ascii_case(ext)).unwrap_or(false)
}

/// Kurzer Fingerabdruck eines Ordners: Anzahl, Gesamtgröße und jüngste Änderung
/// aller Dateien mit den Endungen `exts`. Liest keine Inhalte, nur Metadaten.
pub fn dir_stamp(root: &Path, exts: &[&str]) -> Result<String, String> {
    if !root.is_dir() {
        return Err(format!("Ordner nicht gefunden: {}", root.display()));
    }
    let (mut n, mut bytes, mut newest) = (0u64, 0u64, 0u128);
    for e in WalkDir::new(root).max_depth(MAX_DEPTH).follow_links(false).into_iter().filter_entry(|e| !hidden(e)).flatten() {
        let p = e.path();
        if !e.file_type().is_file() || !exts.iter().any(|x| has_ext(p, x)) {
            continue;
        }
        let Ok(m) = e.metadata() else { continue };
        n += 1;
        bytes += m.len();
        if let Some(t) = m.modified().ok().and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok()) {
            newest = newest.max(t.as_millis());
        }
        if n as usize >= MAX_FILES * 4 {
            break;
        }
    }
    Ok(format!("{n}:{bytes}:{newest}"))
}

/// Liest alle Markdown-Notizen unterhalb von `root`. Versteckte Ordner wie
/// `.obsidian` und `.trash` werden übersprungen.
pub fn scan_vault(root: &Path) -> Result<Vec<Note>, String> {
    if !root.is_dir() {
        return Err(format!("Ordner nicht gefunden: {}", root.display()));
    }
    let mut out = vec![];
    for e in WalkDir::new(root).max_depth(MAX_DEPTH).follow_links(false).into_iter().filter_entry(|e| !hidden(e)).flatten() {
        if out.len() >= MAX_FILES {
            break;
        }
        let p = e.path();
        if !e.file_type().is_file() || !has_ext(p, "md") {
            continue;
        }
        if e.metadata().map(|m| m.len() > MAX_NOTE_BYTES).unwrap_or(true) {
            continue;
        }
        let Ok(bytes) = fs::read(p) else { continue };
        let text = String::from_utf8_lossy(&bytes);
        let title = p.file_stem().map(|s| s.to_string_lossy().to_string()).unwrap_or_default();
        out.push(parse_note(&title, &rel(root, p), &text));
    }
    out.sort_by(|a, b| a.path.cmp(&b.path));
    Ok(out)
}

/// Sucht alle PDFs unterhalb von `root`.
pub fn scan_pdfs(root: &Path) -> Result<Vec<Pdf>, String> {
    if !root.is_dir() {
        return Err(format!("Ordner nicht gefunden: {}", root.display()));
    }
    let mut out = vec![];
    for e in WalkDir::new(root).max_depth(MAX_DEPTH).follow_links(false).into_iter().filter_entry(|e| !hidden(e)).flatten() {
        if out.len() >= MAX_FILES {
            break;
        }
        let p = e.path();
        if e.file_type().is_file() && has_ext(p, "pdf") {
            out.push(Pdf {
                name: p.file_name().map(|s| s.to_string_lossy().to_string()).unwrap_or_default(),
                rel: rel(root, p),
                full: p.to_string_lossy().to_string(),
                size: e.metadata().map(|m| m.len()).unwrap_or(0),
            });
        }
    }
    out.sort_by(|a, b| a.rel.cmp(&b.rel));
    Ok(out)
}

/// Löst `~` auf und erlaubt nur Ordner im Benutzerordner oder unter `/Volumes`
/// (USB-Sticks). Gibt den kanonischen Pfad zurück.
pub fn resolve_allowed(input: &str, home: &Path, extra_roots: &[PathBuf]) -> Result<PathBuf, String> {
    let input = input.trim();
    if input.is_empty() {
        return Err("Kein Ordner angegeben".into());
    }
    let p = if input == "~" {
        home.to_path_buf()
    } else if let Some(r) = input.strip_prefix("~/") {
        home.join(r)
    } else {
        PathBuf::from(input)
    };
    let canon = p.canonicalize().map_err(|_| format!("Ordner nicht gefunden: {input}"))?;
    let home_c = home.canonicalize().unwrap_or_else(|_| home.to_path_buf());
    let ok = canon.starts_with(&home_c) || extra_roots.iter().any(|r| canon.starts_with(r.canonicalize().unwrap_or_else(|_| r.clone())));
    if !ok {
        return Err("Nur Ordner im Benutzerordner oder auf einem USB-Stick sind erlaubt".into());
    }
    Ok(canon)
}



/// Löst einen Notizpfad relativ zum Vault auf. Erlaubt sind nur `.md`-Dateien
/// innerhalb des Vaults, ohne `..`, absolute Pfade oder versteckte Ordner.
pub fn resolve_note(vault: &Path, rel_path: &str) -> Result<PathBuf, String> {
    use std::path::Component;
    let rel_path = rel_path.trim();
    if rel_path.is_empty() || !rel_path.to_lowercase().ends_with(".md") {
        return Err("Nur Markdown-Notizen können bearbeitet werden.".into());
    }
    let rp = Path::new(rel_path);
    for c in rp.components() {
        match c {
            Component::Normal(x) if !x.to_string_lossy().starts_with('.') => {}
            _ => return Err("Dieser Pfad ist nicht erlaubt.".into()),
        }
    }
    let vault_c = vault.canonicalize().map_err(|_| "Vault nicht gefunden.".to_string())?;
    let full = vault_c.join(rp);
    let parent = full.parent().ok_or("Dieser Pfad ist nicht erlaubt.")?;
    let parent_c = parent.canonicalize().map_err(|_| "Ordner der Notiz nicht gefunden.".to_string())?;
    if !parent_c.starts_with(&vault_c) {
        return Err("Die Notiz liegt nicht im Vault.".into());
    }
    let target = parent_c.join(full.file_name().ok_or("Dieser Pfad ist nicht erlaubt.")?);
    if let Ok(meta) = fs::symlink_metadata(&target) {
        if meta.file_type().is_symlink() {
            return Err("Verknüpfte Dateien werden nicht bearbeitet.".into());
        }
    }
    Ok(target)
}

fn mtime_ms(p: &Path) -> Result<u64, String> {
    let m = fs::metadata(p).map_err(|e| e.to_string())?.modified().map_err(|e| e.to_string())?;
    Ok(m.duration_since(std::time::UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0))
}

/// Liest eine Notiz samt Frontmatter und Änderungszeit (Millisekunden).
pub fn read_note(path: &Path) -> Result<(String, u64), String> {
    let text = fs::read_to_string(path).map_err(|_| "Die Notiz ließ sich nicht lesen.".to_string())?;
    Ok((text, mtime_ms(path)?))
}

/// Schreibt eine Notiz sicher: erst in eine Hilfsdatei, dann umbenennen.
/// Hat sich die Datei seit dem Öffnen geändert (`expected` passt nicht), wird nichts geschrieben.
pub fn write_note(path: &Path, content: &str, expected: Option<u64>) -> Result<u64, String> {
    if content.len() as u64 > MAX_NOTE_BYTES {
        return Err("Die Notiz ist zu groß.".into());
    }
    if let Some(exp) = expected {
        if path.exists() && mtime_ms(path)? != exp {
            return Err("KONFLIKT: Die Notiz wurde inzwischen woanders geändert, zum Beispiel in Obsidian.".into());
        }
    }
    let name = path.file_name().ok_or("Ungültiger Dateiname")?.to_string_lossy().to_string();
    let tmp = path.with_file_name(format!(".{name}.juratower-tmp"));
    fs::write(&tmp, content.as_bytes()).map_err(|e| format!("Speichern fehlgeschlagen: {e}"))?;
    fs::rename(&tmp, path).map_err(|e| {
        let _ = fs::remove_file(&tmp);
        format!("Speichern fehlgeschlagen: {e}")
    })?;
    mtime_ms(path)
}

#[cfg(test)]
mod stamp_tests {
    use super::*;
    #[test]
    fn fingerabdruck_aendert_sich_bei_neuer_notiz() {
        let d = std::env::temp_dir().join(format!("jt-stamp-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(d.join("Vorlesungen")).unwrap();
        fs::create_dir_all(d.join(".obsidian")).unwrap();
        fs::write(d.join("Vorlesungen/a.md"), "# A").unwrap();
        let a = dir_stamp(&d, &["md"]).unwrap();
        fs::write(d.join(".obsidian/workspace.md"), "x").unwrap();
        fs::write(d.join("bild.png"), "x").unwrap();
        assert_eq!(a, dir_stamp(&d, &["md"]).unwrap(), "versteckte Ordner und andere Endungen zählen nicht");
        fs::write(d.join("Vorlesungen/b.md"), "# B").unwrap();
        let b = dir_stamp(&d, &["md"]).unwrap();
        assert_ne!(a, b);
        assert!(b.starts_with("2:"));
        fs::remove_dir_all(&d).unwrap();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn frontmatter_und_status() {
        let n = parse_note("Vorsatz", "3. Semester/StGB AT/Vorsatz.md", "---\nstatus: gelernt\nwiederholt: 2026-12-10\nsemester: 3\ntags: [strafrecht, \"stgb\"]\n---\nWissen und Wollen. #klausur\n");
        assert_eq!(n.status, "gelernt");
        assert_eq!(n.rep.as_deref(), Some("2026-12-10"));
        assert_eq!(n.fm_sem, Some(3));
        assert_eq!(n.tags, vec!["klausur", "strafrecht", "stgb"]);
        assert!(n.body.starts_with("Wissen und Wollen"));
    }

    #[test]
    fn tags_als_liste_und_crlf() {
        let (_, tags, body) = split_frontmatter("---\r\ntags:\r\n  - zivilrecht\r\n  - '#bgb'\r\nstatus: sitzt\r\n---\r\nText");
        assert_eq!(tags, vec!["zivilrecht", "bgb"]);
        assert_eq!(body, "Text");
    }

    #[test]
    fn ohne_frontmatter() {
        let n = parse_note("Notiz", "Notiz.md", "Nur Text mit [[Link|Alias]] und [[Ziel#Abschnitt]].");
        assert_eq!(n.status, "neu");
        assert_eq!(n.links, vec!["Link", "Ziel"]);
    }

    #[test]
    fn status_wird_vereinheitlicht() {
        assert_eq!(normalize_status("Sitzt!"), "sitzt");
        assert_eq!(normalize_status("am Lernen"), "gelernt");
        assert_eq!(normalize_status("gelesen"), "gelesen");
        assert_eq!(normalize_status("irgendwas"), "neu");
    }

    #[test]
    fn schemata_aus_listen() {
        let body = "## Prüfung §§ 119 ff. BGB\n1. Anfechtungserklärung (§ 143)\n2. Anfechtungsgrund\n3. Anfechtungsfrist\n4. Kein Ausschluss\n\n## Tatbestand\n- objektiv\n  - Unterpunkt\n- subjektiv\n- Kausalität\n\n## Zwei Punkte\n1. a\n2. b\n";
        let s = extract_schemas("Anfechtung", body);
        assert_eq!(s.len(), 2);
        assert_eq!(s[0].key, "Prüfung §§ 119 ff. BGB");
        assert_eq!(s[0].items.len(), 4);
        assert_eq!(s[1].items, vec!["objektiv", "subjektiv", "Kausalität"]);
    }

    #[test]
    fn eingerueckte_unterpunkte_beenden_schema_nicht() {
        let body = "1. Tatbestand\n   - objektiv\n   - subjektiv: [[Vorsatz]]\n2. Rechtswidrigkeit\n3. Schuld\n";
        let s = extract_schemas("Deliktsaufbau", body);
        assert_eq!(s.len(), 1);
        assert_eq!(s[0].key, "Deliktsaufbau");
        assert_eq!(s[0].items, vec!["Tatbestand", "Rechtswidrigkeit", "Schuld"]);
    }

    #[test]
    fn definitionen() {
        let body = "Die Willenserklärung ist die Äußerung eines auf einen Rechtserfolg gerichteten Willens. Mehr Text.\n\n- Wegnahme: Bruch fremden und Begründung neuen Gewahrsams\n- Beispiel: das hier ist keine Definition\n- dolus eventualis: für möglich halten und billigend in Kauf nehmen\n";
        let d = extract_definitions(body);
        let terms: Vec<_> = d.iter().map(|x| x.term.as_str()).collect();
        assert_eq!(terms, vec!["Willenserklärung", "Wegnahme", "dolus eventualis"]);
        assert_eq!(d[0].def, "Die Willenserklärung ist die Äußerung eines auf einen Rechtserfolg gerichteten Willens.");
    }

    #[test]
    fn vault_einlesen_ueberspringt_versteckte_ordner() {
        let dir = tempfile::tempdir().unwrap();
        let r = dir.path();
        fs::create_dir_all(r.join("3. Semester/Strafrecht")).unwrap();
        fs::create_dir_all(r.join(".obsidian")).unwrap();
        fs::write(r.join("3. Semester/Strafrecht/Betrug.md"), "---\nstatus: gelesen\n---\n1. Täuschung\n2. Irrtum\n3. Verfügung\n").unwrap();
        fs::write(r.join(".obsidian/workspace.md"), "intern").unwrap();
        fs::write(r.join("bild.png"), [0u8, 1, 2]).unwrap();
        let notes = scan_vault(r).unwrap();
        assert_eq!(notes.len(), 1);
        assert_eq!(notes[0].path, "3. Semester/Strafrecht/Betrug.md");
        assert_eq!(notes[0].title, "Betrug");
        assert_eq!(notes[0].schemas.len(), 1);
    }

    #[test]
    fn pdfs_finden() {
        let dir = tempfile::tempdir().unwrap();
        fs::create_dir_all(dir.path().join("Skripte")).unwrap();
        fs::write(dir.path().join("Skripte/StGB BT.PDF"), b"%PDF-1.4").unwrap();
        let p = scan_pdfs(dir.path()).unwrap();
        assert_eq!(p.len(), 1);
        assert_eq!(p[0].rel, "Skripte/StGB BT.PDF");
        assert_eq!(p[0].size, 8);
    }

    #[test]
    fn pfade_ausserhalb_werden_abgelehnt() {
        let home = tempfile::tempdir().unwrap();
        fs::create_dir_all(home.path().join("Vault")).unwrap();
        let other = tempfile::tempdir().unwrap();
        assert!(resolve_allowed("~/Vault", home.path(), &[]).is_ok());
        assert!(resolve_allowed(&home.path().join("Vault").to_string_lossy(), home.path(), &[]).is_ok());
        assert!(resolve_allowed(&other.path().to_string_lossy(), home.path(), &[]).is_err());
        assert!(resolve_allowed(&other.path().to_string_lossy(), home.path(), &[other.path().to_path_buf()]).is_ok());
        assert!(resolve_allowed("~/../../etc", home.path(), &[]).is_err());
        assert!(resolve_allowed("", home.path(), &[]).is_err());
    }

    #[test]
    fn notizpfad_nur_im_vault() {
        let d = tempfile::tempdir().unwrap();
        fs::create_dir_all(d.path().join("Vorlesungen")).unwrap();
        fs::write(d.path().join("Vorlesungen/A.md"), "x").unwrap();
        assert!(resolve_note(d.path(), "Vorlesungen/A.md").is_ok());
        assert!(resolve_note(d.path(), "../A.md").is_err());
        assert!(resolve_note(d.path(), "/etc/passwd.md").is_err());
        assert!(resolve_note(d.path(), "Vorlesungen/A.txt").is_err());
        assert!(resolve_note(d.path(), ".obsidian/x.md").is_err());
        assert!(resolve_note(d.path(), "Fehlt/A.md").is_err());
    }

    #[test]
    fn schreiben_mit_konfliktpruefung() {
        let d = tempfile::tempdir().unwrap();
        let p = d.path().join("N.md");
        fs::write(&p, "alt").unwrap();
        let (t, m) = read_note(&p).unwrap();
        assert_eq!(t, "alt");
        let m2 = write_note(&p, "neu", Some(m)).unwrap();
        assert_eq!(fs::read_to_string(&p).unwrap(), "neu");
        assert!(write_note(&p, "x", Some(m2 + 5000)).unwrap_err().starts_with("KONFLIKT"));
        assert_eq!(fs::read_to_string(&p).unwrap(), "neu");
        assert!(!d.path().join(".N.md.juratower-tmp").exists());
    }
}
