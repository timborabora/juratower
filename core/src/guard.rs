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
