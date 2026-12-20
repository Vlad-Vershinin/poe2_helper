use std::fs::{self, File};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use tauri::{AppHandle, Emitter};

pub const GITHUB_OWNER: &str = "Vlad-Vershinin";
pub const GITHUB_REPO: &str = "poe2_helper";
const LATEST_RELEASE_API: &str =
    "https://api.github.com/repos/Vlad-Vershinin/poe2_helper/releases/latest";
const ALLOWED_RELEASE_URL_PREFIX: &str =
    "https://github.com/Vlad-Vershinin/poe2_helper/releases";
const ALLOWED_DOWNLOAD_URL_PREFIX: &str =
    "https://github.com/Vlad-Vershinin/poe2_helper/releases/download/";
pub const CURRENT_VERSION: &str = env!("CARGO_PKG_VERSION");

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateInfo {
    pub current_version: String,
    pub latest_version: String,
    pub tag_name: String,
    pub release_name: String,
    pub release_notes: String,
    pub release_url: String,
    pub published_at: Option<String>,
    pub update_available: bool,
    pub install_mode: String,
    pub asset_name: Option<String>,
    pub asset_size: Option<u64>,
    pub asset_download_url: Option<String>,
    pub asset_sha256: Option<String>,
    pub can_auto_install: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateProgress {
    pub stage: String,
    pub downloaded_bytes: u64,
    pub total_bytes: u64,
    pub percent: f64,
}

#[derive(Debug, Clone, Deserialize)]
struct GitHubRelease {
    tag_name: String,
    name: Option<String>,
    body: Option<String>,
    html_url: String,
    published_at: Option<String>,
    draft: bool,
    #[allow(dead_code)]
    prerelease: bool,
    assets: Vec<GitHubAsset>,
}

#[derive(Debug, Clone, Deserialize)]
struct GitHubAsset {
    name: String,
    size: u64,
    browser_download_url: String,
    digest: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum InstallMode {
    Installer,
    Portable,
    Dev,
}

impl InstallMode {
    fn as_str(self) -> &'static str {
        match self {
            InstallMode::Installer => "installer",
            InstallMode::Portable => "portable",
            InstallMode::Dev => "dev",
        }
    }
}

fn detect_install_mode() -> InstallMode {
    if cfg!(debug_assertions) {
        return InstallMode::Dev;
    }
    let Ok(exe) = std::env::current_exe() else {
        return InstallMode::Portable;
    };
    if let Some(dir) = exe.parent() {
        if dir.join("uninstall.exe").exists() {
            return InstallMode::Installer;
        }
    }
    InstallMode::Portable
}

fn parse_semver(raw: &str) -> Option<(u64, u64, u64, Option<String>)> {
    let trimmed = raw.trim();
    let stripped = trimmed
        .strip_prefix('v')
        .or_else(|| trimmed.strip_prefix('V'))
        .unwrap_or(trimmed);
    let no_build = stripped.split('+').next()?.trim();
    let (core, pre) = match no_build.split_once('-') {
        Some((c, p)) => {
            let p = p.trim();
            (c.trim(), if p.is_empty() { None } else { Some(p.to_string()) })
        }
        None => (no_build, None),
    };
    let mut parts = core.split('.');
    let major = parts.next()?.parse::<u64>().ok()?;
    let minor = parts.next()?.parse::<u64>().ok()?;
    let patch = match parts.next() {
        Some(p) => p.parse::<u64>().ok()?,
        None => 0,
    };
    if parts.next().is_some() {
        return None;
    }
    Some((major, minor, patch, pre))
}

pub fn is_newer_version(current: &str, latest: &str) -> bool {
    let (Some(cur), Some(lat)) = (parse_semver(current), parse_semver(latest)) else {
        return false;
    };
    let cur_num = (cur.0, cur.1, cur.2);
    let lat_num = (lat.0, lat.1, lat.2);
    if lat_num != cur_num {
        return lat_num > cur_num;
    }
    match (cur.3, lat.3) {
        (Some(_), None) => true,
        (None, Some(_)) => false,
        (Some(a), Some(b)) => b > a,
        (None, None) => false,
    }
}

pub fn extract_sha256_digest(digest: Option<&str>) -> Option<String> {
    let raw = digest?.trim();
    let hex = raw
        .strip_prefix("sha256:")
        .or_else(|| raw.strip_prefix("SHA256:"))
        .unwrap_or("");
    if hex.len() == 64 && hex.chars().all(|c| c.is_ascii_hexdigit()) {
        Some(hex.to_ascii_lowercase())
    } else {
        None
    }
}

fn normalize_sha256_hex(raw: &str) -> Option<String> {
    let trimmed = raw.trim();
    let hex = trimmed
        .strip_prefix("sha256:")
        .or_else(|| trimmed.strip_prefix("SHA256:"))
        .unwrap_or(trimmed);
    if hex.len() == 64 && hex.chars().all(|c| c.is_ascii_hexdigit()) {
        Some(hex.to_ascii_lowercase())
    } else {
        None
    }
}

pub fn is_allowed_download_url(url: &str) -> bool {
    url.starts_with(ALLOWED_DOWNLOAD_URL_PREFIX)
}

pub fn is_allowed_release_url(url: &str) -> bool {
    url.starts_with(ALLOWED_RELEASE_URL_PREFIX)
}

pub fn sanitize_asset_filename(name: &str) -> Option<String> {
    if name.contains("..") || name.contains('/') || name.contains('\\') {
        return None;
    }
    let file_name = Path::new(name).file_name()?.to_str()?.trim();
    if file_name.is_empty() || file_name == ".." || file_name == "." {
        return None;
    }
    if !file_name.to_ascii_lowercase().ends_with(".exe") {
        return None;
    }
    Some(file_name.to_string())
}

fn is_installer_name(name: &str) -> bool {
    let lower = name.to_ascii_lowercase();
    lower.ends_with("-setup.exe") || lower.ends_with("setup.exe")
}

fn select_windows_asset(assets: &[GitHubAsset], mode: InstallMode) -> Option<&GitHubAsset> {
    let installer = assets.iter().find(|a| is_installer_name(&a.name));
    let portable = assets
        .iter()
        .find(|a| a.name.eq_ignore_ascii_case("poe2_helper.exe"))
        .or_else(|| {
            assets.iter().find(|a| {
                let lower = a.name.to_ascii_lowercase();
                lower.ends_with(".exe") && !is_installer_name(&lower)
            })
        });

    match mode {
        InstallMode::Portable => portable.or(installer),
        InstallMode::Installer | InstallMode::Dev => installer.or(portable),
    }
}

fn format_hex_lower(bytes: &[u8]) -> String {
    let mut out = String::with_capacity(bytes.len() * 2);
    for b in bytes {
        use std::fmt::Write;
        let _ = write!(&mut out, "{b:02x}");
    }
    out
}

fn emit_progress(app: &AppHandle, stage: &str, downloaded: u64, total: u64, percent: f64) {
    let _ = app.emit(
        "poe2:update-progress",
        UpdateProgress {
            stage: stage.to_string(),
            downloaded_bytes: downloaded,
            total_bytes: total,
            percent,
        },
    );
}

pub async fn check_for_update() -> Result<UpdateInfo, String> {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(15))
        .user_agent(format!("poe2-dps-forge/{CURRENT_VERSION}"))
        .build()
        .map_err(|e| format!("Не удалось инициализировать HTTP-клиент: {e}"))?;

    let resp = client
        .get(LATEST_RELEASE_API)
        .header("Accept", "application/vnd.github+json")
        .header("X-GitHub-Api-Version", "2022-11-28")
        .send()
        .await
        .map_err(|e| format!("Не удалось проверить обновления на GitHub: {e}"))?;

    let status = resp.status();
    if !status.is_success() {
        return Err(match status.as_u16() {
            404 => "Релизы на GitHub ещё не опубликованы.".into(),
            403 | 429 => "Превышен лимит запросов GitHub API, попробуй позже.".into(),
            code => format!("GitHub API вернул статус {code}."),
        });
    }

    let release: GitHubRelease = resp
        .json()
        .await
        .map_err(|e| format!("Не удалось разобрать ответ GitHub API: {e}"))?;

    let latest_version = release
        .tag_name
        .trim()
        .trim_start_matches(['v', 'V'])
        .to_string();
    let update_available = !release.draft && is_newer_version(CURRENT_VERSION, &release.tag_name);
    let mode = detect_install_mode();
    let selected = select_windows_asset(&release.assets, mode);

    let (asset_name, asset_size, asset_download_url, asset_sha256, is_installer_asset) =
        match selected {
            Some(asset) => (
                Some(asset.name.clone()),
                Some(asset.size),
                Some(asset.browser_download_url.clone()),
                extract_sha256_digest(asset.digest.as_deref()),
                is_installer_name(&asset.name),
            ),
            None => (None, None, None, None, false),
        };

    let url_ok = asset_download_url
        .as_deref()
        .map(is_allowed_download_url)
        .unwrap_or(false);
    let name_ok = asset_name
        .as_deref()
        .and_then(sanitize_asset_filename)
        .is_some();
    let can_auto_install =
        update_available && url_ok && name_ok && (mode != InstallMode::Dev || is_installer_asset);

    let release_url = if is_allowed_release_url(&release.html_url) {
        release.html_url
    } else {
        format!("https://github.com/{GITHUB_OWNER}/{GITHUB_REPO}/releases/latest")
    };

    Ok(UpdateInfo {
        current_version: CURRENT_VERSION.to_string(),
        latest_version,
        release_name: release
            .name
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| release.tag_name.clone()),
        tag_name: release.tag_name,
        release_notes: release.body.unwrap_or_default(),
        release_url,
        published_at: release.published_at,
        update_available,
        install_mode: mode.as_str().to_string(),
        asset_name,
        asset_size,
        asset_download_url,
        asset_sha256,
        can_auto_install,
    })
}

pub async fn download_and_install_update(app: &AppHandle, info: &UpdateInfo) -> Result<(), String> {
    if !info.update_available {
        return Err("Новых обновлений нет.".into());
    }

    let download_url = info
        .asset_download_url
        .as_deref()
        .ok_or_else(|| "В релизе не найден Windows .exe файл.".to_string())?;
    if !is_allowed_download_url(download_url) {
        return Err("Недопустимый URL загрузки обновления.".into());
    }

    let raw_name = info
        .asset_name
        .as_deref()
        .ok_or_else(|| "Не указано имя файла обновления.".to_string())?;
    let safe_name = sanitize_asset_filename(raw_name)
        .ok_or_else(|| "Недопустимое имя файла обновления.".to_string())?;

    let is_installer = is_installer_name(&safe_name);
    if !is_installer && cfg!(debug_assertions) {
        return Err(
            "Автозамена portable .exe отключена в dev-сборке. Скачай релиз на GitHub или используй установщик."
                .into(),
        );
    }

    let current_exe = std::env::current_exe()
        .map_err(|e| format!("Не удалось определить путь к текущему .exe: {e}"))?;

    let dest_path: PathBuf = if is_installer {
        let dir = std::env::temp_dir().join("poe2-dps-forge-update");
        fs::create_dir_all(&dir)
            .map_err(|e| format!("Не удалось создать временную папку для обновления: {e}"))?;
        dir.join(&safe_name)
    } else {
        let parent = current_exe
            .parent()
            .ok_or_else(|| "Не удалось определить папку текущего .exe.".to_string())?;
        parent.join("poe2_helper.update.tmp.exe")
    };

    let mut file = File::create(&dest_path).map_err(|e| {
        if is_installer {
            format!("Не удалось создать временный файл обновления: {e}")
        } else {
            format!(
                "Нет прав на запись в папку с poe2_helper.exe ({e}). Перенеси программу в обычную папку или скачай установщик с GitHub."
            )
        }
    })?;

    let client = reqwest::Client::builder()
        .connect_timeout(Duration::from_secs(15))
        .timeout(Duration::from_secs(300))
        .user_agent(format!("poe2-dps-forge/{CURRENT_VERSION}"))
        .build()
        .map_err(|e| format!("Не удалось создать HTTP-клиент для загрузки: {e}"))?;

    let mut resp = match client
        .get(download_url)
        .header("Accept", "application/octet-stream")
        .send()
        .await
    {
        Ok(resp) => resp,
        Err(e) => {
            drop(file);
            let _ = fs::remove_file(&dest_path);
            return Err(format!("Ошибка загрузки обновления: {e}"));
        }
    };

    if !resp.status().is_success() {
        let code = resp.status().as_u16();
        drop(file);
        let _ = fs::remove_file(&dest_path);
        return Err(format!("Сервер вернул статус {code} при скачивании."));
    }

    let total_bytes = resp
        .content_length()
        .or(info.asset_size)
        .unwrap_or(0);
    let mut downloaded: u64 = 0;
    let mut hasher = Sha256::new();
    let mut last_emit = Instant::now();

    emit_progress(app, "downloading", 0, total_bytes, 0.0);

    loop {
        match resp.chunk().await {
            Ok(Some(chunk)) => {
                if let Err(e) = file.write_all(&chunk) {
                    drop(file);
                    let _ = fs::remove_file(&dest_path);
                    return Err(format!("Ошибка записи файла обновления: {e}"));
                }
                hasher.update(&chunk);
                downloaded += chunk.len() as u64;

                if last_emit.elapsed() >= Duration::from_millis(80)
                    || (total_bytes > 0 && downloaded >= total_bytes)
                {
                    let pct = if total_bytes > 0 {
                        ((downloaded as f64 / total_bytes as f64) * 100.0).min(100.0)
                    } else {
                        0.0
                    };
                    emit_progress(app, "downloading", downloaded, total_bytes, pct);
                    last_emit = Instant::now();
                }
            }
            Ok(None) => break,
            Err(e) => {
                drop(file);
                let _ = fs::remove_file(&dest_path);
                return Err(format!("Соединение прервано при скачивании: {e}"));
            }
        }
    }

    if let Err(e) = file.flush() {
        drop(file);
        let _ = fs::remove_file(&dest_path);
        return Err(format!("Не удалось завершить запись файла: {e}"));
    }
    drop(file);

    emit_progress(app, "verifying", downloaded, total_bytes.max(downloaded), 100.0);

    if let Some(expected_raw) = info.asset_sha256.as_deref() {
        let Some(expected) = normalize_sha256_hex(expected_raw) else {
            let _ = fs::remove_file(&dest_path);
            return Err("Некорректный формат SHA-256 в метаданных релиза.".into());
        };
        let actual = format_hex_lower(&hasher.finalize());
        if actual != expected {
            let _ = fs::remove_file(&dest_path);
            return Err("Контрольная сумма SHA-256 не совпала — загрузка отменена.".into());
        }
    }

    emit_progress(
        app,
        "installing",
        downloaded,
        total_bytes.max(downloaded),
        100.0,
    );

    spawn_updater_and_exit(app, &current_exe, &dest_path, is_installer)
}

#[cfg(target_os = "windows")]
fn spawn_updater_and_exit(
    app: &AppHandle,
    current_exe: &Path,
    dest_path: &Path,
    is_installer: bool,
) -> Result<(), String> {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;

    if is_installer {
        Command::new(dest_path)
            .spawn()
            .map_err(|e| format!("Не удалось запустить установщик обновления: {e}"))?;
    } else {
        const SELF_REPLACE_SCRIPT: &str = r#"
$oldPid = [int]$env:POE2_OLD_PID
$target = $env:POE2_TARGET_EXE
$newExe = $env:POE2_NEW_EXE
for ($i = 0; $i -lt 30; $i++) {
  if (-not (Get-Process -Id $oldPid -ErrorAction SilentlyContinue)) { break }
  Start-Sleep -Milliseconds 250
}
$moved = $false
for ($j = 0; $j -lt 15; $j++) {
  try {
    Move-Item -LiteralPath $newExe -Destination $target -Force -ErrorAction Stop
    $moved = $true
    break
  } catch {
    Start-Sleep -Milliseconds 300
  }
}
if ($moved) {
  Start-Process -FilePath $target
}
"#;
        Command::new("powershell.exe")
            .creation_flags(CREATE_NO_WINDOW)
            .args([
                "-NoProfile",
                "-NonInteractive",
                "-WindowStyle",
                "Hidden",
                "-Command",
                SELF_REPLACE_SCRIPT,
            ])
            .env("POE2_OLD_PID", std::process::id().to_string())
            .env("POE2_TARGET_EXE", current_exe)
            .env("POE2_NEW_EXE", dest_path)
            .spawn()
            .map_err(|e| format!("Не удалось запустить скрипт замены portable .exe: {e}"))?;
    }

    app.exit(0);
    Ok(())
}

#[cfg(not(target_os = "windows"))]
fn spawn_updater_and_exit(
    _app: &AppHandle,
    _current_exe: &Path,
    _dest_path: &Path,
    _is_installer: bool,
) -> Result<(), String> {
    Err("Автоустановка поддерживается только на Windows.".into())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn mk_asset(name: &str, url: &str) -> GitHubAsset {
        GitHubAsset {
            name: name.to_string(),
            size: 1024,
            browser_download_url: url.to_string(),
            digest: None,
        }
    }

    #[test]
    fn semver_comparison_cases() {
        assert!(is_newer_version("0.1.0", "0.1.1"));
        assert!(is_newer_version("0.1.0", "v0.2.0"));
        assert!(is_newer_version("0.1.9", "0.1.10"));
        assert!(is_newer_version("0.1.0", "1.0.0"));
        assert!(is_newer_version("0.1.0", "v0.2"));
        assert!(is_newer_version("0.2.0-beta.1", "0.2.0"));
        assert!(is_newer_version("0.2.0-alpha.1", "0.2.0-beta.1"));

        assert!(!is_newer_version("0.1.0", "0.1.0"));
        assert!(!is_newer_version("0.1.0", "v0.1.0"));
        assert!(!is_newer_version("0.2.0", "0.1.9"));
        assert!(!is_newer_version("0.2.0", "0.2.0-rc.1"));
        assert!(!is_newer_version("0.1.0", "invalid"));
    }

    #[test]
    fn select_windows_asset_modes() {
        let assets = vec![
            mk_asset(
                "PoE2.DPS.Forge_0.2.0_x64-setup.exe",
                "https://github.com/Vlad-Vershinin/poe2_helper/releases/download/v0.2.0/PoE2.DPS.Forge_0.2.0_x64-setup.exe",
            ),
            mk_asset(
                "poe2_helper.exe",
                "https://github.com/Vlad-Vershinin/poe2_helper/releases/download/v0.2.0/poe2_helper.exe",
            ),
        ];

        assert_eq!(
            select_windows_asset(&assets, InstallMode::Installer).map(|a| a.name.as_str()),
            Some("PoE2.DPS.Forge_0.2.0_x64-setup.exe")
        );
        assert_eq!(
            select_windows_asset(&assets, InstallMode::Dev).map(|a| a.name.as_str()),
            Some("PoE2.DPS.Forge_0.2.0_x64-setup.exe")
        );
        assert_eq!(
            select_windows_asset(&assets, InstallMode::Portable).map(|a| a.name.as_str()),
            Some("poe2_helper.exe")
        );

        let only_setup = vec![assets[0].clone()];
        assert_eq!(
            select_windows_asset(&only_setup, InstallMode::Portable).map(|a| a.name.as_str()),
            Some("PoE2.DPS.Forge_0.2.0_x64-setup.exe")
        );
        let only_portable = vec![assets[1].clone()];
        assert_eq!(
            select_windows_asset(&only_portable, InstallMode::Installer).map(|a| a.name.as_str()),
            Some("poe2_helper.exe")
        );
        assert!(select_windows_asset(&[], InstallMode::Installer).is_none());
    }

    #[test]
    fn url_and_filename_validation() {
        assert!(is_allowed_download_url(
            "https://github.com/Vlad-Vershinin/poe2_helper/releases/download/v0.2.0/poe2_helper.exe"
        ));
        assert!(!is_allowed_download_url(
            "https://evil.example.com/Vlad-Vershinin/poe2_helper/releases/download/v0.2.0/poe2_helper.exe"
        ));
        assert!(!is_allowed_download_url(
            "http://github.com/Vlad-Vershinin/poe2_helper/releases/download/v0.2.0/poe2_helper.exe"
        ));
        assert!(is_allowed_release_url(
            "https://github.com/Vlad-Vershinin/poe2_helper/releases/tag/v0.2.0"
        ));
        assert!(!is_allowed_release_url(
            "https://github.com/other/repo/releases/tag/v0.2.0"
        ));

        assert_eq!(
            sanitize_asset_filename("PoE2.DPS.Forge_0.2.0_x64-setup.exe"),
            Some("PoE2.DPS.Forge_0.2.0_x64-setup.exe".into())
        );
        assert_eq!(sanitize_asset_filename("../evil.exe"), None);
        assert_eq!(sanitize_asset_filename("dir/file.exe"), None);
        assert_eq!(sanitize_asset_filename("dir\\file.exe"), None);
        assert_eq!(sanitize_asset_filename("notes.txt"), None);
        assert_eq!(sanitize_asset_filename(""), None);
    }

    #[test]
    fn sha256_digest_parsing() {
        let valid_upper = format!("sha256:{}", "ABCDEF01".repeat(8));
        assert_eq!(
            extract_sha256_digest(Some(&valid_upper)),
            Some("abcdef01".repeat(8))
        );
        assert_eq!(
            extract_sha256_digest(Some(&format!("SHA256:{}", "01234567".repeat(8)))),
            Some("01234567".repeat(8))
        );
        assert_eq!(extract_sha256_digest(Some("md5:abcdef")), None);
        assert_eq!(extract_sha256_digest(Some("sha256:1234")), None);
        assert_eq!(
            extract_sha256_digest(Some(&format!("sha256:{}", "z".repeat(64)))),
            None
        );
        assert_eq!(extract_sha256_digest(None), None);
    }
}
