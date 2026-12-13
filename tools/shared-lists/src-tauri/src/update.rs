// A copy of src-tauri/src/update.rs (Brainrot's), kept apart on purpose: see docs/SHARED-LISTS-UPDATER-SPEC.md 2.1. A fix to one: weigh it for the other.

//! Updating the portable .exe in place: the new one is downloaded from one of the project's GitHub releases, its
//! signature checked against the public key built into this one (so only a release signed with the project's key is
//! ever run), the signed file's name checked too (one key signs both apps: Brainrot's .exe is never put in Shared Lists'
//! place), and it takes the running file's place. Windows lets a running program's file be renamed (not overwritten):
//! the old one moves aside to "<name>.old" and is deleted on the next start.

use base64::Engine;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::time::Duration;
use tauri_plugin_http::reqwest;

/// The public key releases are signed with (`npx tauri signer generate`'s, as printed), given to the build by CI: the
/// same as Brainrot's. A build without one can't update itself: the page offers the download instead.
pub const PUBLIC_KEY: Option<&str> = option_env!("SHARED_LISTS_UPDATE_PUBKEY");

/// The key, if this build has one: CI passes the variable even when it is blank, and a blank key is no key.
pub fn key() -> Option<&'static str> {
    usable(PUBLIC_KEY)
}

fn usable(key: Option<&str>) -> Option<&str> {
    key.filter(|k| !k.trim().is_empty())
}

/// Shared Lists' .exe in a release, and its signature (.github/workflows/build.yml). Never rename them.
pub const EXE: &str = "shared-lists-portable.exe";
pub const SIG: &str = "shared-lists-portable.exe.sig";

/// Downloads only come from the project's own releases (lowercased: GitHub may write the owner with capitals).
const RELEASES: &str = "https://github.com/vampiricwulf/brainrot-game-maker/releases/download/";
/// A sane upper bound for the app's .exe.
const MAX_BYTES: usize = 200 * 1024 * 1024;

/// Windows' error codes for a file another program has open (sharing and lock violations).
const FILE_IN_USE: [i32; 2] = [32, 33];

/// What went wrong with a file, in plain words: Windows' own message without its "(os error 32)" code, and for a
/// file another program has open or a full disk, what to do about it. No full stop at the end (the caller adds it).
/// (Brainrot's src-tauri/src/saves.rs has the same.)
fn plain_error(err: &io::Error) -> String {
    let full = err.to_string();
    let text = match full.rfind(" (os error ") {
        Some(at) if full.ends_with(')') => &full[..at],
        _ => full.as_str(),
    };
    let text = text.trim_end().trim_end_matches('.').to_string();
    if cfg!(windows) && err.raw_os_error().is_some_and(|code| FILE_IN_USE.contains(&code)) {
        format!("{text}. Close it in the other program and try again")
    } else if err.kind() == io::ErrorKind::StorageFull {
        format!("{text}. Free some space on the drive and try again")
    } else {
        text
    }
}

/// Is `url` the link to the file `name` in one of the project's releases, written plainly?
fn release_file(url: &str, name: &str) -> bool {
    url.len() < 500
        && url.to_ascii_lowercase().starts_with(RELEASES)
        && !url.chars().any(|c| c == '?' || c == '#' || c.is_whitespace() || c.is_control())
        && url.ends_with(&format!("/{name}"))
}

fn decode(text: &str) -> Result<String, String> {
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(text.trim())
        .map_err(|_| "The update’s signature isn’t readable.".to_string())?;
    String::from_utf8(bytes).map_err(|_| "The update’s signature isn’t readable.".to_string())
}

/// The file's name the signature was made for: `tauri signer` writes its trusted comment as
/// "timestamp:<n>\tfile:<name>" (the name alone, or a path: its last piece).
fn signed_name(trusted_comment: &str) -> Option<&str> {
    let after = &trusted_comment[trusted_comment.find("file:")? + "file:".len()..];
    let name = after.rsplit(['/', '\\']).next().unwrap_or(after).trim_end_matches(['\r', '\n']);
    Some(name)
}

/// Is `bytes` signed by the key, as the file `name`? `signature` and `key` as `tauri signer` writes them (base64 of
/// minisign's text). The trusted comment, which holds the name, is covered by the signature.
pub fn verify(bytes: &[u8], signature: &str, key: &str, name: &str) -> Result<(), String> {
    let key = minisign_verify::PublicKey::decode(&decode(key)?).map_err(|_| "This app’s update key isn’t readable.")?;
    let signature = minisign_verify::Signature::decode(&decode(signature)?).map_err(|_| "The update’s signature isn’t readable.")?;
    key.verify(bytes, &signature, true)
        .map_err(|_| "The download isn’t signed by the project’s key: it wasn’t installed.".to_string())?;
    if signed_name(signature.trusted_comment()) != Some(name) {
        return Err("The download is signed, but as another file, not Shared Lists’ .exe: it wasn’t installed.".into());
    }
    Ok(())
}

fn beside(exe: &Path, suffix: &str) -> PathBuf {
    let mut name = exe.as_os_str().to_owned();
    name.push(suffix);
    PathBuf::from(name)
}

/// Put `bytes` in place of the program file `exe` (kept as "<exe>.old" until the next start). On failure, the program
/// file is left as it was.
pub fn replace_exe(exe: &Path, bytes: &[u8]) -> Result<(), String> {
    let new = beside(exe, ".new");
    let old = beside(exe, ".old");
    let cant = |err: io::Error| {
        // A folder only an administrator may change (Program Files): the manual way needs that too.
        let admin = if err.kind() == io::ErrorKind::PermissionDenied {
            " This folder needs administrator rights to change: move the app to a folder of yours (Documents, the Desktop) to update it in place."
        } else {
            ""
        };
        format!(
            "Couldn’t put the new version in place of this one ({}).{admin} Or download it and put it in place of this .exe yourself.",
            plain_error(&err)
        )
    };
    // On the disk before it takes the program's name: a power cut right after the restart never leaves half a program.
    fs::File::create(&new)
        .and_then(|mut file| {
            io::Write::write_all(&mut file, bytes)?;
            file.sync_all()
        })
        .map_err(|err| {
            let _ = fs::remove_file(&new);
            cant(err)
        })?;
    let _ = fs::remove_file(&old);
    if let Err(err) = fs::rename(exe, &old) {
        let _ = fs::remove_file(&new);
        return Err(cant(err));
    }
    if let Err(err) = fs::rename(&new, exe) {
        // Put the old one back. If even that fails, both files are still there: say where.
        if fs::rename(&old, exe).is_err() {
            return Err(format!(
                "The update stopped halfway ({}). This version is in {} and the new one in {}: rename either of them to {} to start the app.",
                plain_error(&err),
                old.display(),
                new.display(),
                exe.file_name().map_or_else(|| exe.display().to_string(), |n| n.to_string_lossy().into_owned())
            ));
        }
        let _ = fs::remove_file(&new);
        return Err(cant(err));
    }
    Ok(())
}

/// The previous version's file, left by an update: deleted once its process has gone (it may still be closing).
pub fn clean_up_after_update() {
    let Ok(exe) = std::env::current_exe() else { return };
    let old = beside(&exe, ".old");
    if !old.exists() {
        return;
    }
    std::thread::spawn(move || {
        for _ in 0..30 {
            if fs::remove_file(&old).is_ok() || !old.exists() {
                return;
            }
            std::thread::sleep(Duration::from_secs(1));
        }
    });
}

async fn download(client: &reqwest::Client, url: &str, name: &str) -> Result<Vec<u8>, String> {
    if !release_file(url, name) {
        return Err("Updates only come from Shared Lists’ own files in the project’s GitHub releases.".into());
    }
    // In plain words (reqwest's own text has the whole signed link in it).
    let failed = |err: reqwest::Error| {
        let why = if err.is_timeout() {
            "it stopped answering".to_string()
        } else if let Some(status) = err.status() {
            format!("GitHub answered {}", status.as_u16())
        } else {
            "couldn’t reach GitHub".to_string()
        };
        format!("The download failed ({why}). Check the connection and try again.")
    };
    let too_big = || "The download is far bigger than the app: it wasn’t installed.".to_string();
    let mut response = client.get(url).send().await.map_err(failed)?.error_for_status().map_err(failed)?;
    if response.content_length().is_some_and(|n| n > MAX_BYTES as u64) {
        return Err(too_big());
    }
    // Read a piece at a time, stopping as soon as it's too big (not after all of it is in memory).
    let mut bytes = Vec::new();
    while let Some(piece) = response.chunk().await.map_err(failed)? {
        bytes.extend_from_slice(&piece);
        if bytes.len() > MAX_BYTES {
            return Err(too_big());
        }
    }
    Ok(bytes)
}

/// Download the release's .exe and its signature, check them, and put the .exe in place of this one. The page restarts
/// the app afterwards (once the comparison is kept).
pub async fn install(exe_url: &str, signature_url: &str) -> Result<(), String> {
    let key = key().ok_or("This copy of Shared Lists can’t update itself: download the new version instead.")?;
    // A connection that goes quiet ends the download with a message (the button would be stuck on "Updating…").
    let client = reqwest::Client::builder()
        .user_agent("Shared Lists updater")
        .connect_timeout(Duration::from_secs(20))
        .read_timeout(Duration::from_secs(45))
        .build()
        .map_err(|_| "Couldn’t start the download. Download the new version instead.".to_string())?;
    let exe = download(&client, exe_url, EXE).await?;
    let signature = String::from_utf8(download(&client, signature_url, SIG).await?)
        .map_err(|_| "The update’s signature isn’t readable.".to_string())?;
    verify(&exe, &signature, key, EXE)?;
    if !exe.starts_with(b"MZ") {
        return Err("The download isn’t a Windows program: it wasn’t installed.".into());
    }
    let path = std::env::current_exe()
        .map_err(|err| format!("Couldn’t find where this app is ({}). Download the new version instead.", plain_error(&err)))?;
    replace_exe(&path, &exe)
}

#[cfg(test)]
mod tests {
    use super::*;

    // Brainrot's test key (`npx tauri signer generate`), and its signature of b"hello" as "hello.bin" (`tauri signer sign`).
    const TEST_KEY: &str = "dW50cnVzdGVkIGNvbW1lbnQ6IG1pbmlzaWduIHB1YmxpYyBrZXk6IDA1NjA1NDFBOUU1MDgyNEMKUldSTWdsQ2VHbFJnQlI2d1pVZGNjRmp2KzY1UmFnQVdPaXgyMnJNeTEycVVrU2diTUp6L2Fmd3AK";
    const HELLO_SIGNATURE: &str = "dW50cnVzdGVkIGNvbW1lbnQ6IHNpZ25hdHVyZSBmcm9tIHRhdXJpIHNlY3JldCBrZXkKUlVSTWdsQ2VHbFJnQlFsTU9nUmdkZTBVR3VMZjJIMmx6U2VPOHhHTmRVTzZsVDhuOEVKSmdJNEgrb29ieGlPR2ZMM2EzZmxLZEt5emZpa2tZL3VxN29BUlljaVY3c3ZPY1FBPQp0cnVzdGVkIGNvbW1lbnQ6IHRpbWVzdGFtcDoxNzkwODg4NjU1CWZpbGU6aGVsbG8uYmluClVTQUE1Wk9Gc1dsOWE4NVU5WWF1WDNTVkF0WlZmK1lyNzhYYS9jdVp6cmQ3QmFLaGJQZnVaR1l2RU4wVVR5VWpSdjFzbHI4WXJRdmhtckd6RGpqSERBPT0K";

    // A key made for this test only, with this folder's `tauri signer generate` (the private half was never kept), and
    // its signature of b"MZ test" as "shared-lists-portable.exe" (`tauri signer sign`, the CLI version CI signs with).
    const SL_TEST_KEY: &str = "dW50cnVzdGVkIGNvbW1lbnQ6IG1pbmlzaWduIHB1YmxpYyBrZXk6IDIxQkNGNEEyMjk3MzJFMkIKUldRckxuTXBvdlM4SWNEM3kwWnJpdDR4RGY5b3UxdzlRZGdQcGg0NkkveElaU0diSVVFK0JhYWgK";
    const SL_TEST_SIGNATURE: &str = "dW50cnVzdGVkIGNvbW1lbnQ6IHNpZ25hdHVyZSBmcm9tIHRhdXJpIHNlY3JldCBrZXkKUlVRckxuTXBvdlM4SVRrMkZZYnhodGJKd1o4akJpR1B0KzI1VjNMVWZCSjZldXFoL0hHejVqdjY2RS80V0xUcHN6cnhTMVllYlNGT08xZEIxaTZpUnR2bmxRVWVHUmpFOVFRPQp0cnVzdGVkIGNvbW1lbnQ6IHRpbWVzdGFtcDoxNzk3MTQ0NDgwCWZpbGU6c2hhcmVkLWxpc3RzLXBvcnRhYmxlLmV4ZQpqc2FnREtmVWxVYlorWjZyRXYzQnVxSGU1RXpEVG83eDIra2Nwcm5tL1V3eEVEQVdjY1VRZ2RGRjUzS1dvUVpnOU9mdU11K2hVWkdPOFEyZWZrWGtDUT09Cg==";

    #[test]
    fn a_signed_download_passes_and_anything_else_is_refused() {
        assert!(verify(b"hello", HELLO_SIGNATURE, TEST_KEY, "hello.bin").is_ok());
        assert!(verify(b"hellO", HELLO_SIGNATURE, TEST_KEY, "hello.bin").is_err());
        // Another key: refused too.
        assert!(verify(b"hello", HELLO_SIGNATURE, SL_TEST_KEY, "hello.bin").is_err());
    }

    #[test]
    fn a_download_signed_as_another_file_is_refused() {
        let err = verify(b"hello", HELLO_SIGNATURE, TEST_KEY, EXE).unwrap_err();
        assert!(err.contains("signed, but as another file"), "{err}");
    }

    #[test]
    fn a_signature_from_this_folders_tauri_signer_passes() {
        assert!(verify(b"MZ test", SL_TEST_SIGNATURE, SL_TEST_KEY, EXE).is_ok());
        assert!(verify(b"MZ tesT", SL_TEST_SIGNATURE, SL_TEST_KEY, EXE).is_err());
        assert!(verify(b"MZ test", SL_TEST_SIGNATURE, SL_TEST_KEY, "brainrot-game-maker-portable.exe").is_err());
    }

    #[test]
    fn the_signed_name_is_the_last_piece_of_the_path() {
        assert_eq!(signed_name("timestamp:1\tfile:shared-lists-portable.exe"), Some(EXE));
        assert_eq!(signed_name("timestamp:1\tfile:D:\\a\\out\\shared-lists-portable.exe"), Some(EXE));
        assert_eq!(signed_name("timestamp:1\tfile:../../out/shared-lists-portable.exe"), Some(EXE));
        assert_eq!(signed_name("timestamp:1"), None);
    }

    #[test]
    fn replace_keeps_the_old_file_aside() {
        let dir = std::env::temp_dir().join(format!("shared-lists-update-test-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        let exe = dir.join("app.exe");
        fs::write(&exe, b"MZ old").unwrap();
        replace_exe(&exe, b"MZ new").unwrap();
        assert_eq!(fs::read(&exe).unwrap(), b"MZ new");
        assert_eq!(fs::read(beside(&exe, ".old")).unwrap(), b"MZ old");
        assert!(!beside(&exe, ".new").exists());
        // Again: the older .old is replaced.
        replace_exe(&exe, b"MZ newer").unwrap();
        assert_eq!(fs::read(beside(&exe, ".old")).unwrap(), b"MZ new");
        fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn unreadable_keys_and_signatures_are_refused() {
        assert!(verify(b"hello", "not base64!", "also not", "hello.bin").is_err());
        let junk = base64::engine::general_purpose::STANDARD.encode("untrusted comment: x\nnope");
        assert!(verify(b"hello", &junk, &junk, "hello.bin").is_err());
    }

    #[test]
    fn only_the_projects_release_files_download() {
        let at = "https://github.com/vampiricwulf/Brainrot-Game-Maker/releases/download/v1.2.3/";
        assert!(release_file(&format!("{at}shared-lists-portable.exe"), EXE));
        assert!(release_file("https://github.com/VampiricWulf/Brainrot-Game-Maker/releases/download/v1.2.3/shared-lists-portable.exe", EXE));
        assert!(release_file(&format!("{at}shared-lists-portable.exe.sig"), SIG));
        assert!(!release_file(&format!("{at}shared-lists-portable.exe.sig"), EXE));
        assert!(!release_file(&format!("{at}brainrot-game-maker-portable.exe"), EXE));
        assert!(!release_file("https://github.com/someone-else/Brainrot-Game-Maker/releases/download/v1.2.3/shared-lists-portable.exe", EXE));
        assert!(!release_file("http://github.com/vampiricwulf/Brainrot-Game-Maker/releases/download/v1.2.3/shared-lists-portable.exe", EXE));
        assert!(!release_file(&format!("{at}shared-lists-portable.exe.evil"), EXE));
        assert!(!release_file(&format!("{at}shared-lists-portable.exe?x=/shared-lists-portable.exe"), EXE));
        assert!(!release_file(&format!("{at}x#/shared-lists-portable.exe"), EXE));
        assert!(!release_file(&format!("{at}a b/shared-lists-portable.exe"), EXE));
        assert!(!release_file(&format!("{at}{}/shared-lists-portable.exe", "x".repeat(500)), EXE));
    }

    #[test]
    fn a_blank_key_is_no_key() {
        assert_eq!(usable(Some("  ")), None);
        assert_eq!(usable(Some("")), None);
        assert_eq!(usable(None), None);
        assert_eq!(usable(Some("abc")), Some("abc"));
    }
}
