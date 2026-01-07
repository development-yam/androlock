package com.androlock.kiosk

import android.app.Activity
import android.app.ActivityManager
import android.content.Context
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat

object KioskModeState {
  @Volatile var locked: Boolean = false

  fun apply(activity: Activity) {
    val window = activity.window ?: return
    WindowCompat.setDecorFitsSystemWindows(window, !locked)
    val controller = WindowCompat.getInsetsController(window, window.decorView) ?: return

    if (locked) {
      controller.hide(WindowInsetsCompat.Type.statusBars() or WindowInsetsCompat.Type.navigationBars())
      controller.systemBarsBehavior =
          WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
      enterLockTaskIfPossible(activity)
    } else {
      controller.show(WindowInsetsCompat.Type.statusBars() or WindowInsetsCompat.Type.navigationBars())
      exitLockTaskIfPossible(activity)
    }
  }

  private fun enterLockTaskIfPossible(activity: Activity) {
    try {
      activity.startLockTask()
    } catch (_: Throwable) {
      // If screen pinning / lock task isn't available or allowed, just no-op.
    }
  }

  private fun exitLockTaskIfPossible(activity: Activity) {
    try {
      val am = activity.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager
      if (am?.lockTaskModeState != ActivityManager.LOCK_TASK_MODE_NONE) {
        activity.stopLockTask()
      }
    } catch (_: Throwable) {
      // no-op
    }
  }
}


