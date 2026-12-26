package de.orisian.apps.returntracker.share

import android.content.Intent
import android.net.Uri
import androidx.core.content.IntentCompat
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import java.io.File
import java.util.UUID

/**
 * Bridges Android ACTION_SEND Share intents (images and plain text) to TypeScript (F-04, ADR-0005).
 */
@CapacitorPlugin(name = "ShareIntent")
class ShareIntentPlugin : Plugin() {
    private var pendingPayload: JSObject? = null

    override fun load() {
        super.load()
        activity?.intent?.let { captureIntent(it, emit = false) }
    }

    override fun handleOnNewIntent(intent: Intent) {
        super.handleOnNewIntent(intent)
        captureIntent(intent, emit = true)
    }

    @PluginMethod
    fun consumePending(call: PluginCall) {
        val result = JSObject()
        pendingPayload?.let { result.put("payload", it) }
        pendingPayload = null
        call.resolve(result)
    }

    private fun captureIntent(intent: Intent, emit: Boolean) {
        if (intent.action != Intent.ACTION_SEND) {
            return
        }
        val mimeType = intent.type ?: return
        val payload = when {
            mimeType.startsWith("image/") -> {
                val uri = IntentCompat.getParcelableExtra(intent, Intent.EXTRA_STREAM, Uri::class.java) ?: return
                val cachedPath = copyStreamToCache(uri) ?: return
                JSObject().apply {
                    put("kind", "image")
                    put("path", cachedPath)
                    put("mimeType", mimeType)
                }
            }
            mimeType == "text/plain" -> {
                val text = intent.getStringExtra(Intent.EXTRA_TEXT)?.takeIf { it.isNotBlank() } ?: return
                JSObject().apply {
                    put("kind", "text")
                    put("text", text)
                }
            }
            else -> return
        }

        if (emit && hasListeners("shareReceived")) {
            notifyListeners("shareReceived", payload)
        } else {
            pendingPayload = payload
        }
    }

    private fun copyStreamToCache(uri: Uri): String? {
        val resolver = context.contentResolver
        val dir = File(context.cacheDir, "shared-intake").apply { mkdirs() }
        // Clean previous temporary intake files so cache does not grow unbounded.
        dir.listFiles()?.forEach { it.delete() }
        val target = File(dir, "share-${UUID.randomUUID()}.img")
        return try {
            resolver.openInputStream(uri)?.use { input ->
                target.outputStream().use { output -> input.copyTo(output) }
            } ?: return null
            Uri.fromFile(target).toString()
        } catch (_: Exception) {
            target.delete()
            null
        }
    }
}
