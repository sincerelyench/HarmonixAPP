package app.harmonix.android

import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import app.harmonix.core.pcm16ToWav
import java.io.ByteArrayOutputStream
import kotlin.math.abs

/** Records mic audio until [stop]. Does not use the system speech recognizer. */
class WavMic {
    private var recorder: AudioRecord? = null
    private var thread: Thread? = null
    @Volatile private var running = false
    private val pcm = ByteArrayOutputStream()

    fun start(onLevel: (Float) -> Unit): String? {
        stop()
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
                pcm.write(buf, 0, n)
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

    fun stop(): ByteArray {
        running = false
        try {
            thread?.join(800)
        } catch (_: InterruptedException) {
            Thread.currentThread().interrupt()
        }
        thread = null
        recorder?.run {
            try {
                stop()
            } catch (_: IllegalStateException) {
                // already stopped
            }
            release()
        }
        recorder = null
        val bytes = pcm.toByteArray()
        pcm.reset()
        if (bytes.size < 1600) return ByteArray(0)
        return pcm16ToWav(bytes)
    }
}
