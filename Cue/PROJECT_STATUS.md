# Cue project status

## Implemented
- The Cue web/PWA interface and local demo workflows are retained.
- Automatic replies default to OFF, including after migration from older saved settings.
- The Android app requests SMS permissions, receives SMS text messages, and can send multipart text messages through Android's `SmsManager`.
- Incoming messages are de-duplicated and queued for the Cue interface; when Cue is the default SMS app, incoming SMS is also written to Android's SMS provider.
- GitHub Actions builds and uploads an installable debug APK.

## Not ready to rely on for live messaging
- Cue is not a complete default messaging app. MMS is unsupported; keep the phone's existing Messages app as default.
- No on-device carrier test has verified SMS receive/send on the target Motorola phone.
- Delivery reports, explicit dual-SIM selection, SMS-provider synchronization beyond inbound SMS, and a production-signed APK are not implemented.
- Automatic replies are not triggered by incoming native SMS. Do not enable Auto for unattended use; per-contact opt-in, quiet hours, block lists, cooldowns, and loop protection are still needed.
- The Android permissions and SMS role behavior still need review against the target device and current Play policy before any store release.

## Next milestone
Install the debug APK on the target phone and verify permission prompts, inbound SMS, approved outbound SMS, and behavior with the existing default Messages app. Complete MMS and safety controls before presenting Cue as a default SMS app or enabling unattended replies.
