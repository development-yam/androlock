package com.androlock.kiosk

import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class KioskModeModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {
  override fun getName(): String = "KioskMode"

  @ReactMethod
  fun setLocked(locked: Boolean) {
    KioskModeState.locked = locked
    val activity = reactApplicationContext.currentActivity ?: return
    activity.runOnUiThread { KioskModeState.apply(activity) }
  }
}


