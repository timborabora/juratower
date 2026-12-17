//! Grenzen für das, was die Oberfläche über die native Seite nach außen schicken darf.

/// AnkiConnect-Aktionen, die die App wirklich braucht. Alles andere (etwa `deleteDecks`)
/// lehnt die native Seite ab, auch wenn die Oberfläche es verlangt.
pub const ANKI_ACTIONS: &[&str] = &[
    "answerCards",
    "cardsInfo",
    "deckNames",
    "deckNamesAndIds",
    "findCards",
    "getDeckStats",
    "getDecks",
    "getNumCardsReviewedByDay",
    "guiAnswerCard",
    "guiCurrentCard",
    "guiDeckBrowser",
    "guiDeckReview",
    "guiShowAnswer",
    "retrieveMediaFile",
    "sync",
    "version",
];

pub fn anki_action_ok(action: &str) -> bool {
    ANKI_ACTIONS.contains(&action)
}

/// Darf ein Kalender-Abo von diesem Rechner geladen werden? Gesperrt sind leere Namen,
/// localhost, `.local`-Namen und IP-Adressen. Gilt auch für jede Weiterleitung.
pub fn ics_host_ok(host: &str) -> bool {
    let h = host.trim_end_matches('.').to_ascii_lowercase();
    let h = h.trim_start_matches('[').trim_end_matches(']');
    !(h.is_empty()
        || h == "localhost"
        || h.ends_with(".localhost")
        || h.ends_with(".local")
        || h.parse::<std::net::IpAddr>().is_ok())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn anki_nur_erlaubte_aktionen() {
        assert!(anki_action_ok("findCards"));
        assert!(anki_action_ok("guiAnswerCard"));
        assert!(!anki_action_ok("deleteDecks"));
        assert!(!anki_action_ok("storeMediaFile"));
        assert!(!anki_action_ok(""));
    }

    #[test]
    fn kalender_hosts() {
        assert!(ics_host_ok("p42-caldav.icloud.com"));
        assert!(ics_host_ok("calendar.google.com"));
        assert!(!ics_host_ok("localhost"));
        assert!(!ics_host_ok("LOCALHOST."));
        assert!(!ics_host_ok("foo.localhost"));
        assert!(!ics_host_ok("drucker.local"));
        assert!(!ics_host_ok("127.0.0.1"));
        assert!(!ics_host_ok("192.168.1.2"));
        assert!(!ics_host_ok("[::1]"));
        assert!(!ics_host_ok(""));
    }
}

/// Zähler einer gespeicherten Fassung von daten.json (`kanzlei.__rev`, 0 wenn er fehlt).
pub fn data_rev(json: &str) -> u64 {
    fn rev(v: &serde_json::Value) -> Option<u64> {
        let r = v.get("kanzlei.__rev")?;
        r.as_u64().or_else(|| r.as_str()?.trim().parse().ok())
    }
    serde_json::from_str::<serde_json::Value>(json).ok().as_ref().and_then(rev).unwrap_or(0)
}

/// Würde `incoming` eine neuere Fassung überschreiben? Das passiert nur, wenn ein Fenster mit
/// altem Stand weiterschreibt. Fassungen ohne Zähler (ältere Versionen der App) gelten nie als neuer.
pub fn data_is_stale(existing: &str, incoming: &str) -> bool {
    data_rev(existing) > data_rev(incoming)
}

#[cfg(test)]
mod data_tests {
    use super::*;

    #[test]
    fn zaehler() {
        assert_eq!(data_rev(r#"{"kanzlei.__rev":"12"}"#), 12);
        assert_eq!(data_rev(r#"{"kanzlei.cfg":"{}"}"#), 0);
        assert_eq!(data_rev("kaputt"), 0);
        assert!(data_is_stale(r#"{"kanzlei.__rev":"5"}"#, r#"{"kanzlei.__rev":"4"}"#));
        assert!(!data_is_stale(r#"{"kanzlei.__rev":"5"}"#, r#"{"kanzlei.__rev":"6"}"#));
        assert!(!data_is_stale(r#"{"kanzlei.cfg":"{}"}"#, r#"{"kanzlei.__rev":"1"}"#));
    }
}
