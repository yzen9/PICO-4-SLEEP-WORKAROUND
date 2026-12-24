use std::path::PathBuf;

fn main() -> std::io::Result<()> {
    tauri_build::build();

    // tauri-build 2.6 stages sidecars three parents above OUT_DIR. With Cargo's
    // split package/hash layout this is build/, not the executable directory.
    let out = PathBuf::from(std::env::var_os("OUT_DIR").unwrap());
    if let Some(staging) = out.ancestors().nth(3)
        && staging.ends_with("build")
        && std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("windows")
    {
        let profile = staging.parent().unwrap();
        for file in ["adb.exe", "AdbWinApi.dll", "AdbWinUsbApi.dll"] {
            std::fs::copy(staging.join(file), profile.join(file))?;
        }
    }
    Ok(())
}
