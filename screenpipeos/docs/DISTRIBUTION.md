# RewindRedo release checklist

v3.4.2 · Build 9BB37974.043

**Local testing only.** The Apple Silicon workspace build contains the engine, browser companion, Node, a Swift display policy library and media tools. It has no distribution signature or notarization. The [offline guide](Guide.html) explains setup and privacy. No purchase or checkout is required to test it locally.

For Dev updates, build with the same Apple Development identity. The installer checks that the old and new Dev copies meet each other’s designated requirements before swapping them. This protects against accidental changes of signing identity. Permission retention still needs a real upgrade check.

## Possible future distribution only

The hobby project publishes source only. Keep compiled apps, disk images, model caches, credentials and history out of GitHub. The following is background for a separate future decision.

[Apple supports selling from your own website](https://developer.apple.com/macos/distribution/). You choose the price, handle payments, receipts, applicable taxes, refunds and support, or engage a merchant of record. The personal app is intended to remain free forever. Optional organizational tools or support could be sold separately. The public MIT license already permits commercial use of the covered source. Keep license terms consistent with recipients’ rights to the included code. A free download carries the same redistribution review.

1. Sign in to the intended Apple Developer Program team in Xcode. Under [Certificates, Identifiers & Profiles](https://developer.apple.com/help/account/identifiers/register-an-app-id/), check availability and register an explicit App ID matching `com.13to5.RewindRedo`. The plist alone does not register it.
2. The Account Holder can [create a Developer ID Application certificate](https://developer.apple.com/help/account/certificates/create-developer-id-certificates/) using Xcode's certificate manager or a certificate signing request from Keychain Access. Install it on the Mac holding the matching private key. Confirm with `security find-identity -v -p codesigning`. Keep credentials and keys local. An Apple Development certificate is for development. Developer ID Installer is for a signed installer package if one is later added.
3. Complete the component review below and build from clean sources. The build script accepts `REWINDREDO_SIGN_IDENTITY` and defaults to ad hoc. It signs inner binaries before the outer app. Before shipping, review nested code layout, hardening, microphone entitlements, Node runtime requirements, model downloads and UI consent. Verify each component, sign the final disk image, and exercise Gatekeeper on another Mac.
4. Follow [Apple’s notarization guide](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution). Use `xcrun notarytool store-credentials` locally. Submit the signed disk image with the keychain profile and wait for acceptance. Staple and validate the ticket using `xcrun stapler`. Test a quarantined download offline, then verify permissions, external storage, helper shutdown and updates. Signing and notarization do not establish redistribution rights.

## Source publication

Run `python3 screenpipeos/scripts/audit-source.py HEAD` on the candidate public commit before pushing. It reads Git blobs directly, rejects binaries disguised as text and permits only the existing demo assets, diagram and two upstream mel filter tables by exact Git object ID. Inspect text changes for private data and verify provenance separately. Run the audit against the public tree, which intentionally excludes private checkout notes and upstream recordings.

## Local build audit

Run the following after the standard Mac build. The first command lists the architecture-checked components, relative paths, SHA-256 digests and signature properties. The second also requires Developer ID Application, one signing team, hardened runtime and signing timestamps. It deliberately fails for a local ad hoc build.

~~~sh
python3 screenpipeos/scripts/audit-mac.py screenpipeos/dist/RewindRedo.app
python3 screenpipeos/scripts/audit-mac.py screenpipeos/dist/RewindRedo.app --require-developer-id
~~~

The audit checks local library references, signature integrity, required resources and common accidental data files. It cannot prove that all private content is absent, that licensing obligations are met, or that Apple accepted the final disk image. Check these separately. It never starts the app or contacts the notarization service to submit a build.

## Component decisions

| Component | Current evidence | Work before a public binary |
| --- | --- | --- |
| Screenpipe base | [Pinned revision](UPSTREAM.md) with [MIT notice](../../LICENSE.md), enterprise source excluded | Preserve notices, check each addition and branding. MIT permits sale. |
| OPF text runtime | [Pinned notice](https://github.com/screenpipe/opf-rs/blob/e725ad5e8a89ae46e4cb38022a26e746c37329b6/NOTICE) specifies [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Excluded from the local build. | Keep excluded or secure a commercial license. Check model rights separately. A separate download does not change permitted uses. |
| Tinfoil | [Pinned AGPL client](https://github.com/tinfoilsh/tinfoil-rs/blob/82143d767b540195dea265df0b01c4b4fc93c424/LICENSE) excluded from the local build | Keep excluded or review combined-work, source and network obligations. Copyleft can allow charging. The disabled search filter returns 503. |
| Media | Swift AVFoundation, Core Image and Image I/O handle local AAC, PCM, HEVC and stills. The Mac build excludes FFmpeg, ffprobe, x264, x265 and LAME. | Verify older formats and performance on other Macs. Legacy upstream video merging and FFmpeg-only endpoints are unsupported. |
| Speaker labels | Mac startup and refresh skip Pyannote and WeSpeaker. Local users can label a Zoom transcript segment manually. | Review access terms and data consent before considering any speaker model. |
| Other dependencies | The build generates Notices/Rust.json for the locked normal Mac graph and records the Node version. [Node notices](https://github.com/nodejs/node/blob/main/LICENSE) vary by version. | Check the matching Node tag, native libraries, Whisper and Silero weights, attribution and any source requirements separately. The historical JSON inventory is not a release manifest. |

Check the exact build graph using the command below. Default Cargo features include the optional AI integrations for upstream builds. Never rely on the lockfile alone or package an arbitrary previously built engine.

```sh
cargo +1.93.1 tree --locked -p screenpipe-engine --target aarch64-apple-darwin \
  --no-default-features --features metal,redact-onnx-cpu -e normal --prefix none --format '{p} {l}' | sort -u
```

## Model integrity

The Mac launcher selects [Whisper Tiny or the optional Turbo Q8](https://huggingface.co/ggerganov/whisper.cpp/tree/5359861c739e955e79d9a303bcbc70fb988958b1) and [Silero voice activity detection](https://github.com/snakers4/silero-vad/tree/446da2ad95fc90d67a3b12e12ea3f5410b9b3ec4). SHA-256 checks apply to both cached and downloaded weights. The repository does not include these weights. Model access requires reaching Hugging Face or GitHub on a cache miss.

If a checksum fails, stop the engine. Keep the suspect file aside and verify it against the pinned upstream source before retrying. Never delete history to repair a model cache. A checksum establishes byte identity only. Review model terms, consent, artwork and third-party notices separately. No automatic speaker enrollment, song lookup or meeting service authentication is provided.

## Local media checks

Run the beta suite after building. The media test covers AAC resampling, indexed frame order, time seeking, validation and failure recovery. Mac capture does not search for external codecs. Do not install tools to circumvent service restrictions or media protections.

- For privacy, implement independent local detectors in Rust and evaluate false negatives and false positives on synthetic sensitive data. Pattern matches alone do not establish model parity. Audit training data, models and patents separately. Start from behavior specifications and independently authored tests. [U.S. Copyright Office guidance](https://www.copyright.gov/help/faq/faq-protect.html) distinguishes methods from protected expression.
- For a paid release, review actual binary and source obligations with licensing counsel. Rewriting a wrapper or changing the programming language does not remove obligations for reused code or weights.

## Mac App Store track

Use Apple Distribution signing, App Store Connect and App Review. Plan for App Sandbox, persistent user-authorized folder access, self-contained helpers, explicit recording consent and a clear active indicator, including after the window closes. Review helper lifetime when the user quits. Avoid downloading executable features. See [App Review Guidelines 2.4.5, 2.5.2 and 2.5.14](https://developer.apple.com/app-store/review/guidelines/). Review each license against store terms, including limitations on further restrictions. For sales, complete the [Paid Apps Agreement](https://developer.apple.com/help/app-store-connect/manage-agreements/sign-and-update-agreements/), tax and banking setup. Neither price nor source availability ensures approval.
