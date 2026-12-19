use crate::core::{
    device::{list_audio_devices, AudioDevice},
    stream::AudioStream,
};
use anyhow::{anyhow, Result};
use dashmap::DashMap;
use std::sync::{
    atomic::{AtomicBool, Ordering},
    Arc,
};
use tracing::info;

pub struct DeviceManager {
    streams: Arc<DashMap<AudioDevice, Arc<AudioStream>>>,
    states: Arc<DashMap<AudioDevice, Arc<AtomicBool>>>,
    /// When true, System Audio (output) uses the CoreAudio Process Tap path
    /// on macOS 14.4+ instead of ScreenCaptureKit. Propagated to
    /// AudioStream::from_device at device-start time. Has no effect on
    /// macOS <14.4 or non-macOS — falls back to SCK there.
    use_coreaudio_tap: AtomicBool,
    /// When true, Windows WASAPI input streams request endpoint AEC.
    windows_input_aec: AtomicBool,
    /// When true, the default macOS microphone uses VoiceProcessingIO (AEC).
    macos_input_vpio: AtomicBool,
}

impl DeviceManager {
    pub async fn new(
        use_coreaudio_tap: bool,
        windows_input_aec: bool,
        macos_input_vpio: bool,
    ) -> Result<Self> {
        let streams = Arc::new(DashMap::new());
        let states = Arc::new(DashMap::new());

        Ok(Self {
            streams,
            states,
            use_coreaudio_tap: AtomicBool::new(use_coreaudio_tap),
            windows_input_aec: AtomicBool::new(windows_input_aec),
            macos_input_vpio: AtomicBool::new(macos_input_vpio),
        })
    }

    pub fn configure_backend_flags(
        &self,
        use_coreaudio_tap: bool,
        windows_input_aec: bool,
        macos_input_vpio: bool,
    ) {
        self.use_coreaudio_tap
            .store(use_coreaudio_tap, Ordering::Relaxed);
        self.windows_input_aec
            .store(windows_input_aec, Ordering::Relaxed);
        self.macos_input_vpio
            .store(macos_input_vpio, Ordering::Relaxed);
    }

    pub async fn devices(&self) -> Vec<AudioDevice> {
        list_audio_devices().await.unwrap_or_default()
    }

    pub async fn start_device(&self, device: &AudioDevice) -> Result<()> {
        anyhow::ensure!(
            crate::core::device::source_allowed(&device.device_type),
            "Audio source excluded by the session"
        );
        if self.is_running(device) {
            return Err(anyhow!("Device {} already running.", device));
        }

        let attempt = crate::core::session_guard::begin(&device.device_type)?;
        if !self.devices().await.contains(device) {
            return Err(anyhow!("device {device} not found"));
        }
        if let Some(start) = &attempt {
            start.validate()?;
        }
        let is_running = Arc::new(AtomicBool::new(false));
        let stream = match AudioStream::from_device(
            Arc::new(device.clone()),
            is_running.clone(),
            self.use_coreaudio_tap.load(Ordering::Relaxed),
            self.windows_input_aec.load(Ordering::Relaxed),
            self.macos_input_vpio.load(Ordering::Relaxed),
        )
        .await
        {
            Ok(stream) => stream,
            Err(e) => {
                return Err(e);
            }
        };

        if let Some(start) = &attempt {
            start.validate()?;
        }
        info!("starting recording for device: {}", device);

        self.streams.insert(device.clone(), Arc::new(stream));
        self.states.insert(device.clone(), is_running);

        Ok(())
    }

    pub fn stream(&self, device: &AudioDevice) -> Option<Arc<AudioStream>> {
        self.streams.get(device).map(|s| s.value().clone())
    }

    pub fn is_running(&self, device: &AudioDevice) -> bool {
        self.states
            .get(device)
            .map(|s| s.load(Ordering::Relaxed))
            .unwrap_or(false)
    }

    pub async fn stop_all_devices(&self) -> Result<()> {
        // Do not retain a DashMap shard lock across an await or another lookup.
        let devices: Vec<_> = self
            .streams
            .iter()
            .map(|entry| entry.key().clone())
            .collect();
        for device in devices {
            let _ = self.stop_device(&device).await;
        }

        self.states.clear();
        self.streams.clear();

        Ok(())
    }

    pub async fn stop_device(&self, device: &AudioDevice) -> Result<()> {
        // The recording loop can already be marked stopped while the native
        // stream is still alive. Take ownership exactly once before awaiting.
        if let Some(is_running) = self.states.get(device) {
            is_running.store(false, Ordering::Relaxed);
        }
        let (_, stream) = self
            .streams
            .remove(device)
            .ok_or_else(|| anyhow!("Device {} already stopped", device))?;
        info!("Stopping device: {device}");
        stream.stop().await
    }

    pub fn is_running_mut(&self, device: &AudioDevice) -> Option<Arc<AtomicBool>> {
        self.states.get(device).map(|s| s.value().clone())
    }
}

#[cfg(test)]
mod teardown_tests {
    use super::*;
    use crate::core::device::DeviceType;

    #[tokio::test]
    async fn stopped_loop_still_disconnects_retained_stream() {
        let manager = DeviceManager::new(false, false, false).await.unwrap();
        let device = AudioDevice::new("fixture".into(), DeviceType::Input);
        let (stream, _) = AudioStream::from_sender_for_test(Arc::new(device.clone()), 16000, 1);
        let stream = Arc::new(stream);
        manager.streams.insert(device.clone(), stream.clone());
        manager
            .states
            .insert(device.clone(), Arc::new(AtomicBool::new(false)));
        manager.stop_device(&device).await.unwrap();
        assert!(stream.is_disconnected());
        assert!(manager.stream(&device).is_none());
        assert!(manager.stop_device(&device).await.is_err());
    }
}
