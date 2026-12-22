package com.cue.sms;

import android.content.BroadcastReceiver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.Telephony;
import android.telephony.SmsMessage;
import android.util.Log;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;

import org.json.JSONArray;
import org.json.JSONObject;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;

public class SmsReceiver extends BroadcastReceiver {
    private static final String TAG = "CueSmsReceiver";
    private static final String INBOX_PREFS = "cue_sms_inbox";
    private static final String INBOX_KEY = "messages";
    private static final String SEEN_KEY = "seen";
    private static SmsPlugin plugin;

    static void bindPlugin(SmsPlugin smsPlugin) {
        plugin = smsPlugin;
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) {
            return;
        }
        String action = intent.getAction();
        boolean deliveredToDefaultApp = Telephony.Sms.Intents.SMS_DELIVER_ACTION.equals(action);
        boolean receivedByOtherApps = Telephony.Sms.Intents.SMS_RECEIVED_ACTION.equals(action);
        if (!deliveredToDefaultApp && !receivedByOtherApps) return;

        boolean isDefaultSmsApp = context.getPackageName().equals(
            Telephony.Sms.getDefaultSmsPackage(context)
        );
        if (deliveredToDefaultApp && !isDefaultSmsApp) return;
        if (receivedByOtherApps && isDefaultSmsApp) return;

        SmsMessage[] messages = Telephony.Sms.Intents.getMessagesFromIntent(intent);
        if (messages == null || messages.length == 0) return;

        String address = messages[0].getOriginatingAddress();
        StringBuilder body = new StringBuilder();
        long receivedAt = messages[0].getTimestampMillis();
        for (SmsMessage message : messages) {
            if (message == null) continue;
            body.append(message.getMessageBody());
        }
        if (address == null || body.length() == 0) return;
        String text = body.toString();
        String dedupKey = deduplicationKey(address, receivedAt, text);
        android.content.SharedPreferences preferences =
            context.getSharedPreferences(INBOX_PREFS, Context.MODE_PRIVATE);
        String[] seenItems = preferences.getString(SEEN_KEY, "").split("\\n", -1);
        for (String seen : seenItems) {
            if (dedupKey.equals(seen)) return;
        }

        Uri messageUri = null;
        if (deliveredToDefaultApp) {
            messageUri = findInboxMessage(context, address, receivedAt, text);
            if (messageUri == null) {
                messageUri = insertInboxMessage(context, address, receivedAt, text);
            }
        }

        JSObject inbound = new JSObject();
        inbound.put("address", address);
        inbound.put("body", text);
        inbound.put("receivedAt", receivedAt);
        if (messageUri != null) inbound.put("nativeId", messageUri.toString());

        try {
            persist(context, inbound);
        } catch (Exception error) {
            Log.e(TAG, "Could not queue an incoming SMS for Cue.", error);
            return;
        }

        StringBuilder nextSeen = new StringBuilder();
        int start = Math.max(0, seenItems.length - 49);
        for (int i = start; i < seenItems.length; i++) {
            if (!seenItems[i].isEmpty()) {
                if (nextSeen.length() > 0) nextSeen.append('\n');
                nextSeen.append(seenItems[i]);
            }
        }
        if (nextSeen.length() > 0) nextSeen.append('\n');
        nextSeen.append(dedupKey);
        if (!preferences.edit().putString(SEEN_KEY, nextSeen.toString()).commit()) {
            Log.e(TAG, "Could not persist the incoming SMS de-duplication record.");
        }
        if (plugin != null) plugin.emitInbound(inbound);
    }

    private static String deduplicationKey(String address, long receivedAt, String body) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                .digest((address + "|" + receivedAt + "|" + body).getBytes(StandardCharsets.UTF_8));
            char[] hex = new char[digest.length * 2];
            char[] digits = "0123456789abcdef".toCharArray();
            for (int i = 0; i < digest.length; i++) {
                int value = digest[i] & 0xff;
                hex[i * 2] = digits[value >>> 4];
                hex[i * 2 + 1] = digits[value & 0x0f];
            }
            return new String(hex);
        } catch (NoSuchAlgorithmException error) {
            throw new IllegalStateException("SHA-256 is required for SMS de-duplication.", error);
        }
    }

    private static Uri findInboxMessage(Context context, String address, long receivedAt, String body) {
        try (Cursor cursor = context.getContentResolver().query(
            Telephony.Sms.Inbox.CONTENT_URI,
            new String[] { Telephony.Sms._ID },
            Telephony.Sms.ADDRESS + " = ? AND " + Telephony.Sms.DATE + " = ? AND " + Telephony.Sms.BODY + " = ?",
            new String[] { address, Long.toString(receivedAt), body },
            null
        )) {
            if (cursor != null && cursor.moveToFirst()) {
                return Uri.withAppendedPath(
                    Telephony.Sms.Inbox.CONTENT_URI,
                    Long.toString(cursor.getLong(0))
                );
            }
        } catch (Exception error) {
            Log.e(TAG, "Could not check the SMS provider for a duplicate message.", error);
        }
        return null;
    }

    private static Uri insertInboxMessage(Context context, String address, long receivedAt, String body) {
        ContentValues values = new ContentValues();
        values.put(Telephony.Sms.ADDRESS, address);
        values.put(Telephony.Sms.BODY, body);
        values.put(Telephony.Sms.DATE, receivedAt);
        values.put(Telephony.Sms.READ, 0);
        values.put(Telephony.Sms.SEEN, 0);
        values.put(Telephony.Sms.TYPE, Telephony.Sms.MESSAGE_TYPE_INBOX);
        try {
            Uri inserted = context.getContentResolver().insert(Telephony.Sms.Inbox.CONTENT_URI, values);
            if (inserted == null) Log.e(TAG, "The SMS provider did not save the incoming message.");
            return inserted;
        } catch (Exception error) {
            Log.e(TAG, "Could not save an incoming SMS to the system inbox.", error);
            return null;
        }
    }

    static JSArray takeInboxMessages(Context context) throws Exception {
        String raw = context.getSharedPreferences(INBOX_PREFS, Context.MODE_PRIVATE)
            .getString(INBOX_KEY, "[]");
        JSONArray stored = new JSONArray(raw);
        JSArray result = new JSArray();
        for (int i = 0; i < stored.length(); i++) {
            JSONObject item = stored.optJSONObject(i);
            if (item != null) result.put(new JSObject(item.toString()));
        }
        if (!context.getSharedPreferences(INBOX_PREFS, Context.MODE_PRIVATE)
            .edit().remove(INBOX_KEY).commit()) {
            throw new IllegalStateException("Could not clear the delivered SMS queue.");
        }
        return result;
    }

    private static void persist(Context context, JSObject inbound) throws Exception {
        String raw = context.getSharedPreferences(INBOX_PREFS, Context.MODE_PRIVATE)
            .getString(INBOX_KEY, "[]");
        JSONArray stored = new JSONArray(raw);
        JSONObject item = new JSONObject(inbound.toString());
        stored.put(item);
        if (stored.length() > 100) {
            JSONArray trimmed = new JSONArray();
            for (int i = stored.length() - 100; i < stored.length(); i++) {
                trimmed.put(stored.get(i));
            }
            stored = trimmed;
        }
        if (!context.getSharedPreferences(INBOX_PREFS, Context.MODE_PRIVATE)
            .edit().putString(INBOX_KEY, stored.toString()).commit()) {
            throw new IllegalStateException("Could not persist the incoming SMS queue.");
        }
    }
}
