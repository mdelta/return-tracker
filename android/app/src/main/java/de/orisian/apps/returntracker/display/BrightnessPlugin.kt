package de.orisian.apps.returntracker.display

import android.view.WindowManager
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/**
 * Sets the brightness of the app's own window while presenting a drop-off barcode (ADR-0006).
 * `brightness` is 0.0 to 1.0; -1 restores the user's brightness.
 */
@CapacitorPlugin(name = "Brightness")
class BrightnessPlugin : Plugin() {
    @PluginMethod
    fun setBrightness(call: PluginCall) {
        val brightness = call.getFloat("brightness")
        if (brightness == null || !(brightness == WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE || brightness in 0f..1f)) {
            call.reject("brightness must be between 0 and 1, or -1")
            return
        }
        activity.runOnUiThread {
            val window = activity.window
            window.attributes = window.attributes.apply { screenBrightness = brightness }
            call.resolve()
        }
    }
}
