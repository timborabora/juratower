//! Liest einen Vault ein und gibt das Ergebnis als JSON aus:
//! `cargo run --example scan -- <ordner>`
fn main() {
    let dir = std::env::args().nth(1).expect("Ordner angeben");
    match juratower_core::scan_vault(std::path::Path::new(&dir)) {
        Ok(notes) => println!("{}", serde_json::to_string_pretty(&notes).unwrap()),
        Err(e) => eprintln!("{e}"),
    }
}
