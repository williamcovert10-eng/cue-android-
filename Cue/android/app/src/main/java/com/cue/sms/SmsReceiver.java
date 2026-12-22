package com.cue.sms;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.provider.Telephony;
import android.telephony.SmsMessage;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.HashSet;
import java.util.Set;

public class SmsReceiver extends BroadcastReceiver {
    private static final String INBOX_PREFS = "cue_sms_inbox";
    private static final String INBOX_KEY = "messages";
    private static final String SEEN_KEY = "seen";
    private static SmsPlugin plugin;

    static void bindPlugin(SmsPlugin smsPlugin) {
        plugin = smsPlugin;
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || !"android.provider.Telephony.SMS_RECEIVED".equals(intent.getAction())
            && !"android.provider.Telephony.SMS_DELIVER".equals(intent.getAction())) {
            return;
        }

        Bundle bundle = intent.getExtras();
        Object[] pdus = bundle == null ? null : (Object[]) bundle.get("pdus");
        String format = bundle == null ? null : bundle.getString("format");
        if (pdus == null) return;

        String address = null;
        StringBuilder body = new StringBuilder();
        for (Object pdu : pdus) {
            SmsMessage message = SmsMessage.createFromPdu((byte[]) pdu, format);
            if (message == null) continue;
            if (address == null) address = message.getOriginatingAddress();
            body.append(message.getMessageBody());
        }
        if (address == null || body.length() == 0) return;
        String dedupKey = address + "|" + Integer.toHexString(body.toString().hashCode());
        String seenRaw = context.getSharedPreferences(INBOX_PREFS, Context.MODE_PRIVATE)
            .getString(SEEN_KEY, "");
        if (seenRaw.contains(dedupKey)) return;
        String[] seenItems = seenRaw.isEmpty()
            ? new String[0]
            : seenRaw.split("\\n", -1);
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
        context.getSharedPreferences(INBOX_PREFS, Context.MODE_PRIVATE)
            .edit().putString(SEEN_KEY, nextSeen.toString()).apply();

        JSObject inbound = new JSObject();
        inbound.put("address", address);
        inbound.put("body", body.toString());
        inbound.put("receivedAt", System.currentTimeMillis());

        persist(context, inbound);
        if (plugin != null) plugin.emitInbound(inbound);
    }

    static JSArray takeInboxMessages(Context context) {
        String raw = context.getSharedPreferences(INBOX_PREFS, Context.MODE_PRIVATE)
            .getString(INBOX_KEY, "[]");
        try {
            JSONArray stored = new JSONArray(raw);
            JSArray result = new JSArray();
            for (int i = 0; i < stored.length(); i++) {
                result.put(new JSObject(stored.optJSONObject(i).toString()));
            }
            context.getSharedPreferences(INBOX_PREFS, Context.MODE_PRIVATE)
                .edit().remove(INBOX_KEY).apply();
            return result;
        } catch (Exception error) {
            return new JSArray();
        }
    }

    private static void persist(Context context, JSObject inbound) {
        try {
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
            context.getSharedPreferences(INBOX_PREFS, Context.MODE_PRIVATE)
                .edit().putString(INBOX_KEY, stored.toString()).apply();
        } catch (Exception ignored) {
        }
    }
}
