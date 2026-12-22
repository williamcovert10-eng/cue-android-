package com.cue.sms;

import android.app.role.RoleManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.telephony.SmsManager;
import android.telephony.SubscriptionManager;

import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.getcapacitor.annotation.ActivityCallback;

import java.util.ArrayList;

@CapacitorPlugin(
    name = "CueSms",
    permissions = {
        @Permission(
            strings = {
                android.Manifest.permission.READ_SMS,
                android.Manifest.permission.RECEIVE_SMS,
                android.Manifest.permission.SEND_SMS,
                android.Manifest.permission.READ_CONTACTS
            },
            alias = "sms"
        )
    }
)
public class SmsPlugin extends Plugin {
    private static final int SMS_PERMISSION_REQUEST = 703;

    @Override
    public void load() {
        SmsReceiver.bindPlugin(this);
    }

    @com.getcapacitor.annotation.PluginMethod
    public void status(PluginCall call) {
        JSObject result = new JSObject();
        result.put("defaultSmsApp", isDefaultSmsApp());
        result.put("permissions", hasSmsPermissions());
        call.resolve(result);
    }

    @com.getcapacitor.annotation.PluginMethod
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

    @com.getcapacitor.annotation.PluginMethod
    public void requestDefaultSmsApp(PluginCall call) {
        if (isDefaultSmsApp()) {
            status(call);
            return;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            RoleManager roleManager = (RoleManager) getContext().getSystemService(Context.ROLE_SERVICE);
            if (roleManager != null && roleManager.isRoleAvailable(RoleManager.ROLE_SMS)) {
                Intent intent = roleManager.createRequestRoleIntent(RoleManager.ROLE_SMS);
                startActivityForResult(call, intent, "defaultSmsResult");
                return;
            }
        }
        Intent intent = new Intent(android.provider.Telephony.Sms.Intents.ACTION_CHANGE_DEFAULT);
        intent.putExtra(android.provider.Telephony.Sms.Intents.EXTRA_PACKAGE_NAME, getContext().getPackageName());
        startActivityForResult(call, intent, "defaultSmsResult");
    }

    @com.getcapacitor.annotation.PluginMethod
    @ActivityCallback
    public void defaultSmsResult(PluginCall call, android.content.Intent data) {
        status(call);
    }

    @com.getcapacitor.annotation.PluginMethod
    public void sendText(PluginCall call) {
        String address = call.getString("address", "").trim();
        String body = call.getString("body", "").trim();
        if (address.isEmpty() || body.isEmpty()) {
            call.reject("A destination and message are required.");
            return;
        }
        if (!isDefaultSmsApp()) {
            call.reject("Cue must be the default SMS app.");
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

    @com.getcapacitor.annotation.PluginMethod
    public void getInbox(PluginCall call) {
        // The receiver persists each inbound SMS for bridge delivery.
        JSArray messages = SmsReceiver.takeInboxMessages(getContext());
        JSObject result = new JSObject();
        result.put("messages", messages);
        call.resolve(result);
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
        return ContextCompat.checkSelfPermission(context, android.Manifest.permission.READ_SMS) == PackageManager.PERMISSION_GRANTED
            && ContextCompat.checkSelfPermission(context, android.Manifest.permission.RECEIVE_SMS) == PackageManager.PERMISSION_GRANTED
            && ContextCompat.checkSelfPermission(context, android.Manifest.permission.SEND_SMS) == PackageManager.PERMISSION_GRANTED;
    }
}
