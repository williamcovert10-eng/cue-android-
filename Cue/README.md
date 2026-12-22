# Cue

**Understand first. Respond second.**

Cue is a conversation-aware SMS assistant. This project preserves the existing Cue interface and workflows: Inbox, Replies, People, Link, contact-specific rules, phrase matching, backup replies, message history, and the master automatic-reply control.

## Current project status

- The existing web/PWA interface and local demo workflows are included.
- Conversational intent reading uses recent conversation context (up to eight messages) and only selects a saved reply when the match is clear.
- AI interpretation is a suggestion/routing layer; it does not independently invent or send a message.
- The Android app can receive SMS text messages and send a selected reply after SMS permissions are granted.
- Keep your usual Messages app as the Android default. Cue does not support MMS and is not a replacement default messaging app.
- The Android APK is a debug build; real-device installation and carrier SMS testing are still required.

## Run locally

Requires Node.js and npm. Run `npm ci`, then `npm run dev`.

## Build or download the Android app

Run `npm ci`, then `npm run android:assemble`. The installable debug APK is
written to `android/app/build/outputs/apk/debug/app-debug.apk`. GitHub Actions
also uploads this APK as a 30-day `Cue-Android-debug` artifact. Extract the
artifact and install `app-debug.apk` on an Android device. Android may ask you
to allow installation from the browser or file manager used to open it.

This debug APK is not a Play Store release. Keep automatic replies off until
you have tested carrier SMS receive/send on your phone.

## Safety defaults

Automatic replies default to OFF. Cue is not ready for unattended replies; per-contact opt-in, quiet hours, block lists, cooldowns, and loop prevention still need implementation and device testing. AI interpretation only selects a saved reply and must not invent or send a response.

See [PROJECT_STATUS.md](PROJECT_STATUS.md) for the current implementation checklist and verified/unverified work.
