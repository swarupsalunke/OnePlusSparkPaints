package com.oneplusspark.paint;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.location.Criteria;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.IBinder;
import android.os.Looper;
import android.util.Log;
import androidx.core.app.NotificationCompat;
import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

public class AttendanceLocationService extends Service {
    public static final String ACTION_START = "com.oneplusspark.paint.attendance.START";
    public static final String ACTION_STOP = "com.oneplusspark.paint.attendance.STOP";
    public static final String EXTRA_TOKEN = "token";
    public static final String EXTRA_API_URL = "apiUrl";
    public static final String EXTRA_INTERVAL_MS = "intervalMs";

    private static final String TAG = "AttendanceLocation";
    private static final String CHANNEL_ID = "attendance_location";
    private static final int NOTIFICATION_ID = 8042;
    private static final String PREFS_NAME = "attendance_location_tracking";

    private LocationManager locationManager;
    private LocationListener locationListener;
    private final ExecutorService uploadExecutor = Executors.newSingleThreadExecutor();
    private String token;
    private String apiUrl;
    private long intervalMs = 30000;

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_STOP.equals(intent.getAction())) {
            stopTracking();
            return START_NOT_STICKY;
        }

        if (intent != null && ACTION_START.equals(intent.getAction())) {
            token = intent.getStringExtra(EXTRA_TOKEN);
            apiUrl = intent.getStringExtra(EXTRA_API_URL);
            intervalMs = intent.getLongExtra(EXTRA_INTERVAL_MS, 30000);
            getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
                .edit()
                .putString(EXTRA_TOKEN, token)
                .putString(EXTRA_API_URL, apiUrl)
                .putLong(EXTRA_INTERVAL_MS, intervalMs)
                .apply();
        } else if (intent == null) {
            token = getSharedPreferences(PREFS_NAME, MODE_PRIVATE).getString(EXTRA_TOKEN, null);
            apiUrl = getSharedPreferences(PREFS_NAME, MODE_PRIVATE).getString(EXTRA_API_URL, null);
            intervalMs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE).getLong(EXTRA_INTERVAL_MS, 30000);
        }

        if (token == null || apiUrl == null) {
            stopSelf();
            return START_NOT_STICKY;
        }

        startForeground(NOTIFICATION_ID, createNotification());
        startLocationUpdates();
        return START_STICKY;
    }

    private void startLocationUpdates() {
        if (locationManager == null) {
            locationManager = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
        }
        if (locationListener != null) {
            locationManager.removeUpdates(locationListener);
        }

        locationListener = new LocationListener() {
            @Override
            public void onLocationChanged(Location location) {
                uploadLocation(location);
            }
        };

        try {
            Criteria criteria = new Criteria();
            criteria.setAccuracy(Criteria.ACCURACY_FINE);
            String provider = locationManager.getBestProvider(criteria, true);
            if (provider == null) provider = LocationManager.NETWORK_PROVIDER;
            locationManager.requestLocationUpdates(
                provider,
                intervalMs,
                0,
                locationListener,
                Looper.getMainLooper()
            );
        } catch (SecurityException error) {
            Log.e(TAG, "Location permission was revoked while tracking.", error);
            stopTracking();
        } catch (Exception error) {
            Log.e(TAG, "Unable to register background location updates.", error);
            stopTracking();
        }
    }

    private void uploadLocation(Location location) {
        JSONObject payload = new JSONObject();
        try {
            payload.put("latitude", location.getLatitude());
            payload.put("longitude", location.getLongitude());
            payload.put("accuracy", location.hasAccuracy() ? location.getAccuracy() : JSONObject.NULL);
            payload.put("speed", location.hasSpeed() ? location.getSpeed() : JSONObject.NULL);
            payload.put("timestamp", location.getTime());
        } catch (Exception error) {
            Log.e(TAG, "Could not create location payload.", error);
            return;
        }

        uploadExecutor.execute(() -> {
            HttpURLConnection connection = null;
            try {
                connection = (HttpURLConnection) new URL(apiUrl).openConnection();
                connection.setRequestMethod("PUT");
                connection.setConnectTimeout(15000);
                connection.setReadTimeout(15000);
                connection.setDoOutput(true);
                connection.setRequestProperty("Authorization", "Bearer " + token);
                connection.setRequestProperty("Content-Type", "application/json");
                try (OutputStream output = connection.getOutputStream()) {
                    output.write(payload.toString().getBytes(StandardCharsets.UTF_8));
                }
                int responseCode = connection.getResponseCode();
                if (responseCode < 200 || responseCode >= 300) {
                    InputStream errorStream = connection.getErrorStream();
                    StringBuilder response = new StringBuilder();
                    if (errorStream != null) {
                        try (BufferedReader reader = new BufferedReader(new InputStreamReader(errorStream))) {
                            String line;
                            while ((line = reader.readLine()) != null) response.append(line);
                        }
                    }
                    Log.e(TAG, "Location upload failed (" + responseCode + "): " + response);
                }
            } catch (Exception error) {
                Log.e(TAG, "Location upload failed.", error);
            } finally {
                if (connection != null) connection.disconnect();
            }
        });
    }

    private Notification createNotification() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "Attendance location",
                NotificationManager.IMPORTANCE_LOW
            );
            NotificationManager manager = getSystemService(NotificationManager.class);
            manager.createNotificationChannel(channel);
        }

        Intent launchIntent = getPackageManager().getLaunchIntentForPackage(getPackageName());
        PendingIntent pendingIntent = null;
        if (launchIntent != null) {
            pendingIntent = PendingIntent.getActivity(
                this,
                0,
                launchIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
        }

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("Attendance location tracking")
            .setContentText("Your location is shared while you are checked in.")
            .setSmallIcon(android.R.drawable.ic_menu_mylocation)
            .setOngoing(true)
            .setCategory(NotificationCompat.CATEGORY_SERVICE);
        if (pendingIntent != null) builder.setContentIntent(pendingIntent);
        return builder.build();
    }

    private void stopTracking() {
        if (locationManager != null && locationListener != null) {
            locationManager.removeUpdates(locationListener);
            locationListener = null;
        }
        getSharedPreferences(PREFS_NAME, MODE_PRIVATE).edit().clear().apply();
        stopForeground(STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    @Override
    public void onDestroy() {
        if (locationManager != null && locationListener != null) {
            locationManager.removeUpdates(locationListener);
        }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
