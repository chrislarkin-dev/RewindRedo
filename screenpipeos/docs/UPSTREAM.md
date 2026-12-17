# Source and license notes

This is a standalone source snapshot of RewindRedo for Apple Silicon. Its engine is derived from [Screenpipe at 892199f](https://github.com/screenpipe/screenpipe/tree/892199f742e46d0c5d9e8c06687b35ca7c2b6547). The [original MIT notice](../../LICENSE.md) is preserved verbatim. RewindRedo additions are licensed under the same terms.

The snapshot includes the Rust workspace, Swift client, browser companion, local control and build scripts, and fictional demo films. It omits enterprise code, upstream desktop applications, CI workflows, upstream media fixtures, Git LFS model pointers, and the development checkout’s experimental branches. Some upstream tests and examples expect those optional fixtures. The engine can download models when needed.

See the [dependency inventory](THIRD_PARTY.json) for recorded license metadata. Each third-party dependency retains its own license. The local build copies installed FFmpeg and its libraries into the app. Review DISTRIBUTION.md before sharing binaries. No prebuilt app or third-party runtime is distributed here.
