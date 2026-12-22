# Cue Android SMS integration — implementation contract

This folder describes the native Android work required to turn Cue's existing interface into a real SMS app. The web interface must not claim to receive/send carrier SMS until this layer exists and has passed device tests.

## Required native capabilities

1. Register Cue as an eligible default SMS application and request the Android SMS role through `RoleManager` where supported.
2. Implement the required SMS intent filters and `SMS_DELIVER` receiver; persist inbound messages and thread/contact associations using Android's telephony provider contract.
3. Implement outbound SMS through `SmsManager`, with permission/role checks and delivery/error reporting.
4. Handle multipart SMS, subscription selection on dual-SIM devices, delivery status, and provider synchronization.
5. Provide a native bridge to the existing Cue UI for inbox updates and approved send requests. Validate every bridge request; never accept arbitrary destinations or silently bypass approval settings.
6. Request only necessary runtime permissions and explain why they are needed. Respect Android restrictions and Play policy.

## Required behavior

- Master Auto switch is OFF until the user enables it.
- AI/semantic matches are approval-required by default.
- Per-contact/per-rule auto-send is an explicit opt-in, visibly marked in the UI.
- A blocked contact never receives an automated reply.
- Quiet hours suppress automatic sends.
- Deduplicate inbound message IDs so repeated broadcasts cannot trigger repeated replies.
- Apply cooldowns and loop protection; do not reply to Cue's own outgoing messages, short codes, service numbers, or likely automated spam.
- If confidence is low, no saved reply fits, context is missing, or a sensitive fact would need to be inferred, hold for manual review.
- Store the minimum conversation history needed for contextual matching; provide controls to clear it.

## Important limitation

A complete default SMS app is more than a `BroadcastReceiver` and `SmsManager` call. Android expects the app to correctly participate in SMS/MMS delivery, storage, and user-facing messaging workflows. This scaffold is intentionally a specification, not a claim that those native requirements are already implemented.
