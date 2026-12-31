package com.oneplusspark.paint;

import com.getcapacitor.BridgeActivity;
import android.os.Bundle;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AttendanceLocationPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
