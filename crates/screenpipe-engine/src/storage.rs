//! Fail closed for missing external capture volumes, before creating directories.
use std::path::{Component, Path};

pub fn validate_capture_directory(path: &Path) -> anyhow::Result<()> {
    anyhow::ensure!(
        path.is_absolute(),
        "capture data directory must be absolute"
    );
    anyhow::ensure!(
        !path.components().any(|c| c == Component::ParentDir),
        "capture data directory must not contain '..'"
    );
    #[cfg(target_os = "macos")]
    {
        use std::os::unix::fs::MetadataExt;
        if let Ok(relative) = path.strip_prefix("/Volumes") {
            let name = relative
                .components()
                .next()
                .ok_or_else(|| anyhow::anyhow!("choose a directory on a mounted volume"))?;
            let mount = Path::new("/Volumes").join(name);
            let metadata = std::fs::metadata(&mount)
                .map_err(|_| anyhow::anyhow!("capture drive unavailable: {}", mount.display()))?;
            anyhow::ensure!(
                metadata.dev() != std::fs::metadata("/Volumes")?.dev(),
                "capture drive is not mounted: {}",
                mount.display()
            );
        }
        // Also validate external destinations reached through an existing symlink.
        let mut ancestor = path;
        while !ancestor.exists() {
            ancestor = ancestor
                .parent()
                .ok_or_else(|| anyhow::anyhow!("invalid capture directory"))?;
        }
        let resolved = ancestor.canonicalize()?;
        if resolved != ancestor && resolved.starts_with("/Volumes") {
            validate_capture_directory(&resolved)?;
        }
    }
    Ok(())
}
