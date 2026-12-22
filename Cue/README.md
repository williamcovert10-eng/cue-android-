# Cue

**Understand first. Respond second.**

Cue is a conversation-aware SMS assistant. This project preserves the existing Cue interface and workflows: Inbox, Replies, People, Link, contact-specific rules, phrase matching, backup replies, message history, and the master automatic-reply control.

## Current project status

- The existing web/PWA interface and local demo workflows are included.
- Conversational intent reading uses recent conversation context (up to eight messages) and only selects a saved reply when the match is clear.
- AI interpretation is a suggestion/routing layer; it does not independently invent or send a message.
- The current browser build is not itself an Android SMS application and cannot receive or send SMS in the background.
- The Android shell can package the Cue interface, but live SMS still needs to be completed and tested on a real Android device. See `android-contract.md`.

## Run locally

Requires Node.js and npm. Run `npm ci`, then `npm run dev`.

## Download the Android app

The Android project can produce an installable debug APK. In GitHub, open the
repository's **Actions** tab, run **Build Android APK**, then download the
`Cue-Android-debug` artifact from the completed workflow run. Extract the
artifact and install `app-debug.apk` on an Android device. Android may ask you
to allow installation from the browser or file manager used to open it.

This debug APK is not a Play Store release. SMS permissions, the default SMS
app role, carrier sending, and message storage still require testing on a
physical Android device before relying on Cue for live SMS.

## Safety defaults

Keep AI-generated or semantically inferred responses in an approval state by default. Automatic sending should require an explicit per-contact or per-rule opt-in, with quiet hours, block list, duplicate suppression, and a clear master switch. Never send when intent is ambiguous or when the proposed reply would disclose sensitive or unknown information.

See [PROJECT_STATUS.md](PROJECT_STATUS.md) for the current implementation checklist and verified/unverified work.
