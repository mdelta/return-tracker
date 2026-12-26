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
import java.util.concurrent.Executors

/**
 * Bridges Android ACTION_SEND Share intents (images and plain text) to TypeScript (F-04, ADR-0005).
 */
@CapacitorPlugin(name = "ShareIntent")
class ShareIntentPlugin : Plugin() {
    private val payloadLock = Any()
    private val ioExecutor = Executors.newSingleThreadExecutor()
    private var pendingPayload: JSObject? = null

    override fun load() {
        super.load()
        activity?.intent?.let { captureIntent(it, emit = false) }
    }

    override fun handleOnNewIntent(intent: Intent) {
        super.handleOnNewIntent(intent)
        captureIntent(intent, emit = true)
    }

    override fun handleOnDestroy() {
        ioExecutor.shutdownNow()
        super.handleOnDestroy()
    }

    @PluginMethod
    fun consumePending(call: PluginCall) {
        val result = JSObject()
        synchronized(payloadLock) {
            pendingPayload?.let { result.put("payload", it) }
            pendingPayload = null
        }
        call.resolve(result)
    }

    private fun captureIntent(intent: Intent, emit: Boolean) {
        if (intent.action != Intent.ACTION_SEND) {
            return
        }
        val mimeType = intent.type ?: return
        when {
            mimeType.startsWith("image/") -> {
                val uri = IntentCompat.getParcelableExtra(intent, Intent.EXTRA_STREAM, Uri::class.java) ?: return
                ioExecutor.execute {
                    val cachedUri = copyStreamToCache(uri) ?: return@execute
                    val payload = JSObject().apply {
                        put("kind", "image")
                        put("path", cachedUri)
                        put("mimeType", mimeType)
                    }
                    deliverPayload(payload, emit = true)
                }
            }
            mimeType == "text/plain" -> {
                val text = intent.getStringExtra(Intent.EXTRA_TEXT)?.takeIf { it.isNotBlank() } ?: return
                val payload = JSObject().apply {
                    put("kind", "text")
                    put("text", text)
                }
                deliverPayload(payload, emit)
            }
        }
    }

    private fun deliverPayload(payload: JSObject, emit: Boolean) {
        val shouldNotify = synchronized(payloadLock) {
            if (emit && hasListeners("shareReceived")) {
                true
            } else {
                pendingPayload = payload
                false
            }
        }
        if (shouldNotify) {
            notifyListeners("shareReceived", payload)
        }
    }

    private fun copyStreamToCache(uri: Uri): String? {
        val resolver = context.contentResolver
        val dir = File(context.cacheDir, "shared-intake").apply { mkdirs() }
        // Clean previous temporary intake files so cache does not grow unbounded.
        dir.listFiles()?.forEach { it.delete() }
        val target = File(dir, "share-${UUID.randomUUID()}.img")
        return try {
            var totalBytes = 0L
            val copied = resolver.openInputStream(uri)?.use { input ->
                target.outputStream().use { output ->
                    val buffer = ByteArray(COPY_BUFFER_BYTES)
                    while (true) {
                        val read = input.read(buffer)
                        if (read == -1) {
                            break
                        }
                        totalBytes += read
                        if (totalBytes > MAX_SHARED_IMAGE_BYTES) {
                            return@use false
                        }
                        output.write(buffer, 0, read)
                    }
                    true
                }
            } ?: false
            if (!copied) {
                target.delete()
                return null
            }
            Uri.fromFile(target).toString()
        } catch (_: Exception) {
            target.delete()
            null
        }
    }

    companion object {
        private const val COPY_BUFFER_BYTES = 8 * 1024
        private const val MAX_SHARED_IMAGE_BYTES = 20L * 1024 * 1024
    }
}
