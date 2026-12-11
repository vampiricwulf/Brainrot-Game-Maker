// Shared Lists' desktop app: the page (../dist/index.html) in a window, with a native fetch for MyAnimeList, which
// doesn't answer web pages (see ../src/lib/net.ts).

// No console window behind the app.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::process::Command;

/// The sites whose pages the app links to.
const SITES: [&str; 3] = ["https://myanimelist.net/", "https://kitsu.app/", "https://anilist.co/"];

/// Is this an address the app may hand to the browser: one of the list sites' own pages, written plainly?
fn allowed(url: &str) -> bool {
    SITES.iter().any(|site| url.starts_with(site)) && url.len() < 500 && !url.chars().any(|c| c.is_whitespace() || c.is_control() || c == '"')
}

/// Opens a title's or a profile's page in the computer's browser.
#[tauri::command]
fn open_url(url: String) -> Result<(), String> {
    if !allowed(&url) {
        return Err("Not a page of MyAnimeList, Kitsu or AniList".into());
    }
    #[cfg(target_os = "windows")]
    let opened = Command::new("rundll32").args(["url.dll,FileProtocolHandler", &url]).spawn();
    #[cfg(target_os = "macos")]
    let opened = Command::new("open").arg(&url).spawn();
    #[cfg(all(unix, not(target_os = "macos")))]
    let opened = Command::new("xdg-open").arg(&url).spawn();
    opened.map(|_| ()).map_err(|e| e.to_string())
}

/// A file's name as the Save dialog offers it: the name alone, without anything a folder's path is written with.
fn plain_name(name: &str) -> String {
    let kept: String = name.chars().filter(|c| !c.is_control() && !"\\/:*?\"<>|".contains(*c)).take(120).collect();
    if kept.trim_matches(['.', ' ']).is_empty() { "shared-lists".into() } else { kept }
}

/// Writes a file the user keeps (a saved comparison, a spreadsheet) where they choose in the system's Save dialog:
/// the page never names a folder itself. Returns where it went; nothing when the dialog was closed.
#[tauri::command(async)]
fn save_file(window: tauri::Window, name: String, text: String) -> Result<Option<String>, String> {
    let name = plain_name(&name);
    let mut dialog = rfd::FileDialog::new().set_parent(&window).set_file_name(&name);
    if let Some((_, ext)) = name.rsplit_once('.') {
        dialog = dialog.add_filter(ext.to_uppercase(), &[ext]);
    }
    let Some(path) = dialog.save_file() else {
        return Ok(None);
    };
    std::fs::write(&path, text).map_err(|e| format!("{} couldn’t be written: {e}", path.display()))?;
    Ok(Some(path.display().to_string()))
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_http::init())
        // The window's place and size, kept between runs (in the app's own folder, as the plugin does by itself).
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .invoke_handler(tauri::generate_handler![open_url, save_file])
        .run(tauri::generate_context!())
        .expect("Shared Lists couldn't start");
}

#[cfg(test)]
mod tests {
    use super::{allowed, plain_name};

    #[test]
    fn a_saved_files_name_is_only_a_name() {
        assert_eq!(plain_name("shared-lists-2025-06-01.json"), "shared-lists-2025-06-01.json");
        assert_eq!(plain_name("..\\..\\Windows\\evil.bat"), "....Windowsevil.bat");
        assert_eq!(plain_name("C:/a/b.csv"), "Cab.csv");
        assert_eq!(plain_name("../.."), "shared-lists");
        assert_eq!(plain_name(""), "shared-lists");
    }

    #[test]
    fn only_the_list_sites_pages_open() {
        assert!(allowed("https://myanimelist.net/anime/21"));
        assert!(allowed("https://kitsu.app/users/KanashiiWolf"));
        assert!(allowed("https://anilist.co/user/MadeUpAni"));
        assert!(!allowed("https://myanimelist.net.example.com/anime/21"));
        assert!(!allowed("http://myanimelist.net/anime/21"));
        assert!(!allowed("file:///C:/Windows/System32/calc.exe"));
        assert!(!allowed("https://kitsu.app/anime/x\" & calc"));
        assert!(!allowed("https://anilist.co/a b"));
    }
}
