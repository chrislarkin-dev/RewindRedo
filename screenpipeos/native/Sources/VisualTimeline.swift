// Offline candidate for visual-only capture. No settings or capture side effects.
struct VisualTimeline {
    enum Resolution: Int { case hd = 720, fullHD = 1080 }

    // Fit landscape and portrait into the same rotated envelope before allocation.
    static func fit(width: Int, height: Int, limit: Resolution) -> ManualSnapshot.PixelBuffer.Size? {
        let long = max(width, height), short = min(width, height)
        guard short > 0, long <= Int(Int32.max) else { return nil }
        let maxShort = limit.rawValue, maxLong = maxShort * 16 / 9
        let scaledLong = min(long, maxLong, (long * maxShort + short / 2) / short)
        let scaledShort = max(1, min(maxShort, (scaledLong * short + long / 2) / long))
        return width >= height ? .init(width: scaledLong, height: scaledShort)
                               : .init(width: scaledShort, height: scaledLong)
    }

    // One instance per eligible source. Caller supplies monotonic milliseconds
    // and a change signal relative to the last successfully saved image.
    private var lastSave: UInt64?
    mutating func offer(at now: UInt64, eligible: Bool, changed: Bool,
                        save: () throws -> Bool) rethrows -> Bool {
        guard eligible, changed else { return false }
        if let lastSave {
            guard now >= lastSave, now - lastSave >= 2000 else { return false }
        }
        guard try save() else { return false }
        lastSave = now
        return true
    }
}
