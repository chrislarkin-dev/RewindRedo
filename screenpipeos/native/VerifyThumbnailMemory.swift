// Synthetic offline benchmark. Run each mode in a separate macOS process.
import Foundation
import ImageIO
import UniformTypeIdentifiers
import Darwin

@main struct VerifyThumbnailMemory {
    static func fixture(small: Bool) -> Data {
        let w = small ? 320 : 1280, h = small ? 180 : 720
        let context = CGContext(data:nil, width:w, height:h, bitsPerComponent:8,
            bytesPerRow:w * 4, space:CGColorSpaceCreateDeviceRGB(),
            bitmapInfo:CGImageAlphaInfo.noneSkipLast.rawValue)!
        let pixels = context.data!.assumingMemoryBound(to: UInt32.self)
        var seed: UInt32 = 71
        for index in 0..<(w*h) {
            seed = seed &* 1664525 &+ 1013904223
            pixels[index] = seed
        }
        let data = NSMutableData()
        let out = CGImageDestinationCreateWithData(data, UTType.jpeg.identifier as CFString, 1, nil)!
        CGImageDestinationAddImage(out, context.makeImage()!,
            [kCGImageDestinationLossyCompressionQuality:0.8] as CFDictionary)
        precondition(CGImageDestinationFinalize(out))
        return data as Data
    }

    static func fetch(_ source: Data) async throws -> Data {
        let copy = source.withUnsafeBytes { Data(bytes:$0.baseAddress!, count:$0.count) }
        try await Task.sleep(for:.milliseconds(10))
        return copy
    }

    static func main() async throws {
        guard CommandLine.arguments.count == 2,
              ["bounded","baseline"].contains(CommandLine.arguments[1]) else { exit(2) }
        let mode = CommandLine.arguments[1]
        let small = ProcessInfo.processInfo.environment["RR_THUMB_SMOKE"] == "1"
        let count = small ? 4 : 24
        let source = autoreleasepool { fixture(small:small) }
        let start = ContinuousClock.now
        let tiles = try await withThrowingTaskGroup(of:CGImage.self) { group in
            for _ in 0..<count {
                group.addTask {
                    let tile: CGImage?
                    if mode == "bounded" {
                        tile = try await TimelineThumbnails.shared.load { try await fetch(source) }
                    } else {
                        tile = TimelineThumbnails.decode(try await fetch(source))
                    }
                    guard let tile, tile.width == 200, (112...113).contains(tile.height)
                    else { throw CocoaError(.fileReadCorruptFile) }
                    return tile
                }
            }
            var result = [CGImage]()
            for try await tile in group { result.append(tile) }
            return result
        }
        let elapsed = start.duration(to:.now)
        var usage = rusage()
        precondition(getrusage(RUSAGE_SELF, &usage) == 0 && tiles.count == count)
        print(mode, "requests", count, "JPEG bytes", source.count, "peak RSS bytes", usage.ru_maxrss, "elapsed", elapsed)
    }
}
