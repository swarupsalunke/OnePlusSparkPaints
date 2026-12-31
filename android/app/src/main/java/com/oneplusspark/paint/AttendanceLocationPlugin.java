package com.oneplusspark.paint;

import android.Manifest;
import android.content.Intent;
import android.os.Build;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.getcapacitor.JSObject;

@CapacitorPlugin(
    name = "AttendanceLocation",
    permissions = {
        @Permission(
            alias = "location",
            strings = { Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION }
        )
    }
)
public class AttendanceLocationPlugin extends Plugin {
    @PluginMethod
    public void startTracking(PluginCall call) {
        if (getPermissionState("location") != PermissionState.GRANTED) {
            requestPermissionForAlias("location", call, "startTrackingPermissionResult");
            return;
        }
        startService(call);
    }

    @PermissionCallback
    private void startTrackingPermissionResult(PluginCall call) {
        if (getPermissionState("location") != PermissionState.GRANTED) {
            call.reject("Location permission is required for attendance tracking.");
            return;
        }
        startService(call);
    }

    private void startService(PluginCall call) {
        String token = call.getString("token");
        String apiUrl = call.getString("apiUrl");
        Integer requestedInterval = call.getInt("intervalMs");
        if (token == null || token.isEmpty() || apiUrl == null || apiUrl.isEmpty()) {
            call.reject("A valid login token and location API URL are required.");
            return;
        }

        Intent intent = new Intent(getContext(), AttendanceLocationService.class);
        intent.setAction(AttendanceLocationService.ACTION_START);
        intent.putExtra(AttendanceLocationService.EXTRA_TOKEN, token);
        intent.putExtra(AttendanceLocationService.EXTRA_API_URL, apiUrl);
        intent.putExtra(
            AttendanceLocationService.EXTRA_INTERVAL_MS,
            (long) Math.max(10000, requestedInterval == null ? 30000 : requestedInterval)
        );
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                getContext().startForegroundService(intent);
            } else {
                getContext().startService(intent);
            }
            JSObject result = new JSObject();
            result.put("tracking", true);
            call.resolve(result);
        } catch (Exception error) {
            call.reject("Unable to start background location tracking.", error);
        }
    }

    @PluginMethod
    public void stopTracking(PluginCall call) {
        Intent intent = new Intent(getContext(), AttendanceLocationService.class);
        intent.setAction(AttendanceLocationService.ACTION_STOP);
        getContext().startService(intent);
        JSObject result = new JSObject();
        result.put("tracking", false);
        call.resolve(result);
    }
}
