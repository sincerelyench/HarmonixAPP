package app.harmonix.android

import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import java.io.ByteArrayOutputStream
import kotlin.math.abs

/** Records mic audio until [stopPcm]. Does not use the system speech recognizer. */
class WavMic {
    private var recorder: AudioRecord? = null
    private var thread: Thread? = null
    @Volatile private var running = false
    private val pcm = ByteArrayOutputStream()
    private val pcmLock = Any()

    fun start(onLevel: (Float) -> Unit): String? {
        stopPcm()
        val rate = 16_000
        val min = AudioRecord.getMinBufferSize(
            rate,
            AudioFormat.CHANNEL_IN_MONO,
            AudioFormat.ENCODING_PCM_16BIT,
        )
        if (min <= 0) return "无法打开麦克风"
        val rec = AudioRecord(
            MediaRecorder.AudioSource.MIC,
            rate,
            AudioFormat.CHANNEL_IN_MONO,
            AudioFormat.ENCODING_PCM_16BIT,
            min * 2,
        )
        if (rec.state != AudioRecord.STATE_INITIALIZED) {
            rec.release()
            return "无法打开麦克风"
        }
        pcm.reset()
        running = true
        recorder = rec
        rec.startRecording()
        thread = Thread {
            val buf = ByteArray(min)
            while (running) {
                val n = rec.read(buf, 0, buf.size)
                if (n <= 0) continue
                synchronized(pcmLock) { pcm.write(buf, 0, n) }
                var peak = 0
                var i = 0
                while (i + 1 < n) {
                    val sample = (buf[i].toInt() and 0xff) or (buf[i + 1].toInt() shl 8)
                    val amp = abs(sample.toShort().toInt())
                    if (amp > peak) peak = amp
                    i += 2
                }
                onLevel((peak / 32768f).coerceIn(0f, 1f))
            }
        }.also { it.start() }
        return null
    }

    /** A copy of what has been recorded so far. Safe to call while still listening. */
    fun copyPcm(): ByteArray = synchronized(pcmLock) { pcm.toByteArray() }

    /** Stops the mic and returns raw PCM. Stops the recorder first so the read unblocks. */
    fun stopPcm(): ByteArray {
        running = false
        val rec = recorder
        try {
            rec?.stop()
        } catch (_: IllegalStateException) {
            // already stopped
        }
        try {
            thread?.join(250)
        } catch (_: InterruptedException) {
            Thread.currentThread().interrupt()
        }
        thread = null
        try {
            rec?.release()
        } catch (_: IllegalStateException) {
            // already released
        }
        recorder = null
        return synchronized(pcmLock) {
            val bytes = pcm.toByteArray()
            pcm.reset()
            bytes
        }
    }
}
