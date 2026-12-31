import { Capacitor, registerPlugin } from "@capacitor/core";

const NativeAttendanceLocation = registerPlugin("AttendanceLocation");

export const isNativeAttendanceTrackingAvailable = () =>
  Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";

export const startNativeAttendanceTracking = (options) =>
  NativeAttendanceLocation.startTracking(options);

export const stopNativeAttendanceTracking = () =>
  NativeAttendanceLocation.stopTracking();
