# Cue project status — 22 December 2026

## Preserved project foundation
- Existing Cue web/PWA interface and source code are retained.
- Existing inbox, replies/rules, people, contact import, and link/settings workflows are retained.
- Context-aware interpretation routes incoming text to an existing saved reply; it does not invent a new reply.
- Existing Android SMS integration contract is retained in `android/README.md`.
- Newer mobile and desktop screenshots from the context-update archive are included.

## Safety correction completed
- Automatic replies now default to OFF in fresh sample state.
- Persisted settings are migrated once from the older storage version and automation is reset OFF.
- Fallback replies remain OFF by default.
- A regression test verifies the default OFF state.

## Not yet implemented / not yet verified
- Native Android application module and Kotlin SMS implementation.
- Android default-SMS role request and complete SMS/MMS delivery/storage workflows.
- Real carrier SMS receive/send, dual-SIM handling, delivery reports, and provider synchronization.
- Native-to-web bridge with strict approval enforcement.
- Optional communication-style learning (reply length, wording, tone, contact-specific patterns, and when not to respond).
- On-device build, install, and real-device testing on the Motorola phone.
- Signed release APK/AAB.

## Next development milestone
Build the native Android shell and implement the SMS role, inbound message persistence, and approved outbound SMS path. Keep the web/PWA as the hybrid UI layer. Do not label Cue as a working SMS app until the Android messaging workflows and safety checks pass device testing.
