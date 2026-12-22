package com.cue.sms;

import android.content.Context;
import android.content.pm.PackageManager;
import android.os.Build;
import android.telephony.PhoneNumberUtils;
import android.telephony.SmsManager;
import android.telephony.SubscriptionManager;

import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.util.ArrayList;

@CapacitorPlugin(
    name = "CueSms",
    permissions = {
        @Permission(
            strings = {
                android.Manifest.permission.RECEIVE_SMS,
                android.Manifest.permission.SEND_SMS
            },
            alias = "sms"
        )
    }
)
public class SmsPlugin extends Plugin {
    @Override
    public void load() {
        SmsReceiver.bindPlugin(this);
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject result = new JSObject();
        result.put("defaultSmsApp", isDefaultSmsApp());
        result.put("permissions", hasSmsPermissions());
        call.resolve(result);
    }

    @PluginMethod
    public void requestPermissions(PluginCall call) {
        if (hasSmsPermissions()) {
            status(call);
            return;
        }
        requestPermissionForAlias("sms", call, "smsPermissionsCallback");
    }

    @PermissionCallback
    private void smsPermissionsCallback(PluginCall call) {
        status(call);
    }

    @PluginMethod
    public void sendText(PluginCall call) {
        String address = call.getString("address", "").trim();
        String body = call.getString("body", "").trim();
        if (address.isEmpty() || body.isEmpty()) {
            call.reject("A destination and message are required.");
            return;
        }
        String digits = address.replaceAll("[^0-9]", "");
        if (!PhoneNumberUtils.isGlobalPhoneNumber(address) || digits.length() < 7 || digits.length() > 15) {
            call.reject("Enter a full phone number; short codes are not supported.");
            return;
        }
        if (!hasSmsPermissions()) {
            call.reject("SMS permissions are required.");
            return;
        }

        try {
            SmsManager smsManager = getSmsManager();
            ArrayList<String> parts = smsManager.divideMessage(body);
            smsManager.sendMultipartTextMessage(address, null, parts, null, null);
            JSObject result = new JSObject();
            result.put("sent", true);
            call.resolve(result);
        } catch (Exception error) {
            call.reject("SMS send failed.", error);
        }
    }

    @PluginMethod
    public void getInbox(PluginCall call) {
        try {
            JSArray messages = SmsReceiver.takeInboxMessages(getContext());
            JSObject result = new JSObject();
            result.put("messages", messages);
            call.resolve(result);
        } catch (Exception error) {
            call.reject("Could not read the incoming SMS queue.", error);
        }
    }

    public void emitInbound(JSObject message) {
        notifyListeners("smsReceived", message, true);
    }

    private SmsManager getSmsManager() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP_MR1) {
            int subscriptionId = SubscriptionManager.getDefaultSmsSubscriptionId();
            if (subscriptionId != SubscriptionManager.INVALID_SUBSCRIPTION_ID) {
                return SmsManager.getSmsManagerForSubscriptionId(subscriptionId);
            }
        }
        return SmsManager.getDefault();
    }

    private boolean isDefaultSmsApp() {
        return getContext().getPackageName().equals(
            android.provider.Telephony.Sms.getDefaultSmsPackage(getContext())
        );
    }

    private boolean hasSmsPermissions() {
        Context context = getContext();
        return ContextCompat.checkSelfPermission(context, android.Manifest.permission.RECEIVE_SMS) == PackageManager.PERMISSION_GRANTED
            && ContextCompat.checkSelfPermission(context, android.Manifest.permission.SEND_SMS) == PackageManager.PERMISSION_GRANTED;
    }
}
