# Cue Android SMS integration

## Current behavior

Cue is an Android SMS companion, not a replacement default messaging app. After the user grants `RECEIVE_SMS` and `SEND_SMS`, it can receive SMS text messages and send a selected reply through `SmsManager`. Incoming messages are de-duplicated and held in a local queue for the Cue interface. If the user makes Cue the default SMS app through Android settings, SMS delivery is also written to the system SMS provider.

Keep the phone's existing Messages app as default. Cue does not support MMS, does not request the SMS role from the app, and has not been tested with a carrier on a physical device. SMS sending is user-initiated; inbound messages do not trigger automatic replies.

## Requirements before a default-SMS release

1. Implement MMS receive/send and the required Android default-SMS role components.
2. Complete SMS provider synchronization, including outgoing status, delivery reports, and per-subscription handling on dual-SIM devices.
3. Keep all sending behind explicit user approval until per-contact opt-in, quiet hours, block lists, cooldowns, and loop prevention are implemented and tested.
4. Verify permission prompts and carrier behavior on supported Android devices, then produce a production-signed release.

Do not describe Cue as a complete default SMS app or enable unattended replies until these requirements and device tests pass.
