// The computer kept from sleeping while a game is live (the host page's ▶ Play screen is open). The page keeps the
// screen on itself with a wake lock (WebView2 has one, see src/lib/wakelock.ts); this keeps Windows from going to sleep
// under it, as a video player does. Windows ties the request to the thread that makes it, so one thread of its own
// makes them all, in the order the page asks; it ends with the app, which lets the request go.

use std::sync::mpsc::{channel, Sender};
use std::sync::{Mutex, OnceLock};

/// What the keep-awake thread is told: hold the request (true) or let it go.
static ASK: OnceLock<Mutex<Sender<bool>>> = OnceLock::new();

/// The flags for SetThreadExecutionState: kept until changed, and the system kept awake while `on`.
#[cfg(windows)]
fn state(on: bool) -> windows_sys::Win32::System::Power::EXECUTION_STATE {
    use windows_sys::Win32::System::Power::{ES_CONTINUOUS, ES_SYSTEM_REQUIRED};
    if on {
        ES_CONTINUOUS | ES_SYSTEM_REQUIRED
    } else {
        ES_CONTINUOUS
    }
}

#[cfg(windows)]
fn set(on: bool) {
    use windows_sys::Win32::System::Power::SetThreadExecutionState;
    // SAFETY: takes flags only; no pointers involved.
    if unsafe { SetThreadExecutionState(state(on)) } == 0 {
        eprintln!(
            "couldn't {} keeping the computer awake",
            if on { "start" } else { "stop" }
        );
    }
}

#[cfg(not(windows))]
fn set(_on: bool) {}

/// Keep the computer from sleeping (`on`), or let it sleep again.
#[tauri::command]
pub fn keep_awake(on: bool) {
    let ask = ASK.get_or_init(|| {
        let (tx, rx) = channel::<bool>();
        std::thread::spawn(move || {
            for on in rx {
                set(on);
            }
        });
        Mutex::new(tx)
    });
    if let Ok(tx) = ask.lock() {
        let _ = tx.send(on);
    }
}

#[cfg(all(test, windows))]
mod tests {
    use super::*;
    use windows_sys::Win32::System::Power::{
        ES_CONTINUOUS, ES_DISPLAY_REQUIRED, ES_SYSTEM_REQUIRED,
    };

    #[test]
    fn holds_the_system_awake_until_let_go() {
        assert_eq!(state(true), ES_CONTINUOUS | ES_SYSTEM_REQUIRED);
        // (The screen is the page's wake lock's: battery saver may still turn it off.)
        assert_eq!(state(true) & ES_DISPLAY_REQUIRED, 0);
        // Let go: ES_CONTINUOUS alone clears what was held.
        assert_eq!(state(false), ES_CONTINUOUS);
    }

    #[test]
    fn asking_twice_or_letting_go_first_is_fine() {
        keep_awake(false);
        keep_awake(true);
        keep_awake(true);
        keep_awake(false);
    }
}
