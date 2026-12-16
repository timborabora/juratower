//! Update einer Mac-App, ohne das App-Bundle selbst auszutauschen.
//!
//! Der Updater von Tauri tauscht das ganze `Juratower.app` gegen ein neues Verzeichnis.
//! Das Dock merkt sich ein angeheftetes Programm aber über genau dieses Verzeichnis
//! (nicht über den Pfad) und zeigt danach ein zweites Symbol. Hier bleibt das Bundle
//! stehen und nur sein Ordner `Contents` wird ausgetauscht, in einem Schritt, wo das
//! Dateisystem es kann (APFS), sonst mit zwei Umbenennungen und Rückweg bei Fehlern.

use std::fs;
use std::io;
use std::path::{Component, Path, PathBuf};

fn err(msg: &str) -> io::Error {
    io::Error::other(msg.to_string())
}

/// Das `.app`-Bundle, zu dem eine laufende Programmdatei gehört
/// (`…/Juratower.app/Contents/MacOS/juratower`).
pub fn bundle_of(exe: &Path) -> Option<PathBuf> {
    let b = exe.parent()?.parent()?.parent()?;
    (b.extension()? == "app").then(|| b.to_path_buf())
}

/// Ersetzt `bundle/Contents` durch den Inhalt eines Update-Archivs (`.app.tar.gz`, wie
/// es der Tauri-Bundler baut: `Juratower.app/Contents/…`). Die Signatur des Archivs muss
/// vorher geprüft sein. Bei einem Fehler bleibt die installierte App unverändert.
pub fn install_contents(bundle: &Path, tar_gz: &[u8]) -> io::Result<()> {
    let contents = bundle.join("Contents");
    if !contents.is_dir() {
        return Err(err("kein Contents-Ordner im App-Bundle"));
    }
    // Umbenennen geht nur innerhalb eines Dateisystems: Arbeitsordner dort anlegen
    let tmp_root = same_volume_dir(bundle)?;
    let tmp = tempfile::Builder::new().prefix("juratower_update").tempdir_in(&tmp_root)?;

    let mut archive = tar::Archive::new(flate2::read::GzDecoder::new(tar_gz));
    for entry in archive.entries()? {
        let mut entry = entry?;
        let rel: PathBuf = entry.path()?.components().skip(1).collect();
        if rel.as_os_str().is_empty() {
            continue;
        }
        if rel.components().any(|c| !matches!(c, Component::Normal(_))) {
            return Err(err("ungültiger Pfad im Update-Archiv"));
        }
        if !rel.starts_with("Contents") {
            continue;
        }
        let dst = tmp.path().join(&rel);
        if let Some(parent) = dst.parent() {
            fs::create_dir_all(parent)?;
        }
        entry.unpack(&dst)?;
    }
    let fresh = tmp.path().join("Contents");
    if !fresh.join("Info.plist").is_file() {
        return Err(err("das Update-Archiv enthält keine App"));
    }

    match swap(&contents, &fresh) {
        Ok(()) => {}
        Err(e) if e.kind() == io::ErrorKind::PermissionDenied => return Err(e),
        Err(_) => {
            // Kein Tausch möglich: alten Inhalt beiseite, neuen hinein, sonst zurück
            let old = tmp.path().join("Contents.old");
            fs::rename(&contents, &old)?;
            if let Err(e) = fs::rename(&fresh, &contents) {
                fs::rename(&old, &contents)?;
                return Err(e);
            }
        }
    }
    Ok(())
    // `tmp` wird beim Verlassen gelöscht und mit ihm der alte Inhalt
}

/// Ordner auf demselben Dateisystem wie `p`: der Temp-Ordner, sonst der Ordner daneben.
fn same_volume_dir(p: &Path) -> io::Result<PathBuf> {
    #[cfg(unix)]
    {
        use std::os::unix::fs::MetadataExt;
        let dev = fs::symlink_metadata(p)?.dev();
        [Some(std::env::temp_dir()), p.parent().map(Path::to_path_buf)]
            .into_iter()
            .flatten()
            .find(|d| d.metadata().is_ok_and(|m| m.dev() == dev))
            .ok_or_else(|| err("kein Arbeitsordner auf demselben Laufwerk"))
    }
    #[cfg(not(unix))]
    {
        p.parent().map(Path::to_path_buf).ok_or_else(|| err("kein Arbeitsordner"))
    }
}

/// Tauscht zwei Ordner in einem Schritt (macOS, APFS). Anderswo nicht unterstützt.
#[cfg(target_os = "macos")]
fn swap(a: &Path, b: &Path) -> io::Result<()> {
    use std::ffi::CString;
    use std::os::unix::ffi::OsStrExt;
    let from = CString::new(b.as_os_str().as_bytes())?;
    let to = CString::new(a.as_os_str().as_bytes())?;
    // SAFETY: zwei gültige, nullterminierte Zeichenketten, die den Aufruf überdauern
    let r = unsafe { libc::renamex_np(from.as_ptr(), to.as_ptr(), libc::RENAME_SWAP) };
    if r == 0 {
        Ok(())
    } else {
        Err(io::Error::last_os_error())
    }
}

#[cfg(not(target_os = "macos"))]
fn swap(_a: &Path, _b: &Path) -> io::Result<()> {
    Err(io::Error::new(io::ErrorKind::Unsupported, "Tausch nur unter macOS"))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    fn archive(files: &[(&str, &str)]) -> Vec<u8> {
        let gz = flate2::write::GzEncoder::new(Vec::new(), flate2::Compression::fast());
        let mut tar = tar::Builder::new(gz);
        for (path, body) in files {
            let mut h = tar::Header::new_gnu();
            h.set_size(body.len() as u64);
            h.set_mode(0o755);
            // Namen direkt setzen, damit auch ein absichtlich böser Pfad ins Archiv kommt
            let name = &mut h.as_gnu_mut().unwrap().name;
            name[..path.len()].copy_from_slice(path.as_bytes());
            h.set_cksum();
            tar.append(&h, body.as_bytes()).unwrap();
        }
        let mut gz = tar.into_inner().unwrap();
        gz.flush().unwrap();
        gz.finish().unwrap()
    }

    fn fake_app(dir: &Path) -> PathBuf {
        let app = dir.join("Juratower.app");
        fs::create_dir_all(app.join("Contents/MacOS")).unwrap();
        fs::write(app.join("Contents/Info.plist"), "alt").unwrap();
        fs::write(app.join("Contents/MacOS/juratower"), "alt").unwrap();
        app
    }

    #[test]
    fn bundle_bleibt_inhalt_wird_neu() {
        let dir = tempfile::tempdir().unwrap();
        let app = fake_app(dir.path());
        #[cfg(unix)]
        let ino = {
            use std::os::unix::fs::MetadataExt;
            fs::metadata(&app).unwrap().ino()
        };
        let a = archive(&[("Juratower.app/Contents/Info.plist", "neu"), ("Juratower.app/Contents/MacOS/juratower", "neu")]);
        install_contents(&app, &a).unwrap();
        assert_eq!(fs::read_to_string(app.join("Contents/Info.plist")).unwrap(), "neu");
        assert_eq!(fs::read_to_string(app.join("Contents/MacOS/juratower")).unwrap(), "neu");
        #[cfg(unix)]
        {
            use std::os::unix::fs::MetadataExt;
            assert_eq!(fs::metadata(&app).unwrap().ino(), ino, "das Bundle-Verzeichnis bleibt dasselbe");
        }
    }

    #[test]
    fn kaputtes_archiv_laesst_app_unveraendert() {
        let dir = tempfile::tempdir().unwrap();
        let app = fake_app(dir.path());
        let ohne_plist = archive(&[("Juratower.app/Contents/MacOS/juratower", "neu")]);
        assert!(install_contents(&app, &ohne_plist).is_err());
        let ausbruch = archive(&[("Juratower.app/../../böse", "x"), ("Juratower.app/Contents/Info.plist", "neu")]);
        assert!(install_contents(&app, &ausbruch).is_err());
        assert!(install_contents(&app, b"kein archiv").is_err());
        assert_eq!(fs::read_to_string(app.join("Contents/Info.plist")).unwrap(), "alt");
    }

    #[test]
    fn bundle_aus_programmpfad() {
        let p = Path::new("/Applications/Juratower.app/Contents/MacOS/juratower");
        assert_eq!(bundle_of(p).unwrap(), Path::new("/Applications/Juratower.app"));
        assert!(bundle_of(Path::new("/usr/local/bin/juratower")).is_none());
    }
}
