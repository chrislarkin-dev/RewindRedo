# RewindRedo release checklist

v2.9.0 · Build 9BB26ECF.021

**Local testing only.** This ad hoc signed Apple Silicon build contains the engine, browser companion, Node, a Swift display policy library and media tools. It has no distribution signature or notarization. The [offline guide](Guide.html) explains setup and privacy. No purchase or checkout is required to test it locally.

## Start with a direct Mac download

[Apple supports selling from your own website](https://developer.apple.com/macos/distribution/). You choose the price, handle payments, receipts, applicable taxes, refunds and support, or engage a merchant of record. The personal app is intended to remain free forever. Optional organizational tools or support could be sold separately. The public MIT license already permits commercial use of the covered source. Keep license terms consistent with recipients’ rights to the included code. A free download carries the same redistribution review.

1. Sign in to the intended Apple Developer Program team in Xcode. Under [Certificates, Identifiers & Profiles](https://developer.apple.com/help/account/identifiers/register-an-app-id/), check availability and register an explicit App ID matching `com.13to5.RewindRedo`. The plist alone does not register it.
2. The Account Holder can [create a Developer ID Application certificate](https://developer.apple.com/help/account/certificates/create-developer-id-certificates/) using Xcode's certificate manager or a certificate signing request from Keychain Access. Install it on the Mac holding the matching private key. Confirm with `security find-identity -v -p codesigning`. Keep credentials and keys local. An Apple Development certificate is for development. Developer ID Installer is for a signed installer package if one is later added.
3. Complete the component review below and build from clean sources. The build script accepts `REWINDREDO_SIGN_IDENTITY` and defaults to ad hoc. It signs inner binaries before the outer app. Before shipping, review nested code layout, hardening, microphone entitlements, Node runtime requirements, model downloads and UI consent. Verify each component, sign the final disk image, and exercise Gatekeeper on another Mac.
4. Follow [Apple’s notarization guide](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution). Use `xcrun notarytool store-credentials` locally. Submit the signed disk image with the keychain profile and wait for acceptance. Staple and validate the ticket using `xcrun stapler`. Test a quarantined download offline, then verify permissions, external storage, helper shutdown and updates. Signing and notarization do not establish redistribution rights.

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
| FFmpeg and ffprobe | Bundled local GPL v3 or later build with x264 and x265. Local notices in Contents/Resources/Notices. | [Review build options](https://ffmpeg.org/legal.html), supply applicable licenses and corresponding source for distributed binaries, and review codec patents. Consider a smaller compliant build or Apple frameworks. |
| MP3, speech and other dependencies | Cargo includes LGPL mp3lame bindings. The historical JSON inventory does not cover all native libraries, downloads or model weights. | Review static linking, relinking and notices. Audit Node, native libraries, audio backends, downloaded assets and licenses for the actual release. Test without cloud integrations. |

Check the exact build graph using the command below. Default Cargo features include the optional AI integrations for upstream builds. Never rely on the lockfile alone or package an arbitrary previously built engine.

```sh
cargo +1.93.1 tree --locked -p screenpipe-engine --target aarch64-apple-darwin \
  --no-default-features --features metal,redact-onnx-cpu -e normal --prefix none --format '{p} {l}' | sort -u
```

## User-installed tools and independent replacements

A direct Mac edition could detect a separately installed optional tool, check its version and disable the dependent feature if absent. Verify the dependency’s permitted use and whether the programs form a combined work. Avoid automatic downloads. The current engine uses media tools in several paths, so removing them from the bundle alone would break functionality.

- For playback, frame extraction, snapshot compaction and export, evaluate AVFoundation and VideoToolbox behind a Swift interface to Rust. Compare timestamps, seeking, orientation, duration, drift, CPU, power and legacy files against a synthetic fixture set. Keep original recordings intact.
- For privacy, implement independent local detectors in Rust and evaluate false negatives and false positives on synthetic sensitive data. Pattern matches alone do not establish model parity. Audit training data, models and patents separately. Start from behavior specifications and independently authored tests. [U.S. Copyright Office guidance](https://www.copyright.gov/help/faq/faq-protect.html) distinguishes methods from protected expression.
- For a paid release, review actual binary and source obligations with licensing counsel. Rewriting a wrapper or changing the programming language does not remove obligations for reused code or weights.

## Mac App Store track

Use Apple Distribution signing, App Store Connect and App Review. Plan for App Sandbox, persistent user-authorized folder access, self-contained helpers, explicit recording consent and a clear active indicator, including after the window closes. Review helper lifetime when the user quits. Avoid downloading executable features. See [App Review Guidelines 2.4.5, 2.5.2 and 2.5.14](https://developer.apple.com/app-store/review/guidelines/). Review each license against store terms, including limitations on further restrictions. For sales, complete the [Paid Apps Agreement](https://developer.apple.com/help/app-store-connect/manage-agreements/sign-and-update-agreements/), tax and banking setup. Neither price nor source availability ensures approval.
