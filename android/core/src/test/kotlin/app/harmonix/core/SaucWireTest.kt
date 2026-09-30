package app.harmonix.core

import java.io.ByteArrayOutputStream
import java.util.zip.GZIPOutputStream
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class SaucWireTest {
    @Test
    fun fullRequestUsesPcmAndPositiveSequence() {
        val frame = SaucWire.encodeFullClientRequest(seq = 1, uid = "7")
        assertEquals(0x11, frame[0].toInt() and 0xff)
        assertEquals(0x11, frame[1].toInt() and 0xff)
        assertEquals(0x11, frame[2].toInt() and 0xff)
        assertEquals(1, readInt(frame, 4))
        val packet = SaucWire.parseResponse(asServer(frame))
        assertEquals("7", packet.payload?.obj("user")?.text("uid"))
        assertEquals(16000, packet.payload?.obj("audio")?.int("rate"))
    }

    @Test
    fun lastAudioFrameUsesNegativeSequence() {
        val frame = SaucWire.encodeAudioOnlyRequest(seq = 2, segment = byteArrayOf(1, 2), isLast = true)
        assertEquals(0x23, frame[1].toInt() and 0xff)
        assertEquals(-2, readInt(frame, 4))
    }

    @Test
    fun streamingTextComesFromResultNotTwice() {
        val packet = SaucWire.parseResponse(serverJson("""{"result":{"text":"你好","utterances":[{"text":"你好"}]}}"""))
        assertFalse(packet.isLast)
        assertEquals("你好", SaucWire.spokenText(packet.payload))
    }

    @Test
    fun lastPacketIsMarked() {
        val packet = SaucWire.parseResponse(serverJson("""{"result":{"text":"说完了"}}""", last = true))
        assertTrue(packet.isLast)
        assertEquals("说完了", SaucWire.spokenText(packet.payload))
    }

    private fun asServer(clientFrame: ByteArray): ByteArray {
        val size = readInt(clientFrame, 8)
        val body = clientFrame.copyOfRange(12, 12 + size)
        return serverBody(body, last = false)
    }

    private fun serverJson(json: String, last: Boolean = false): ByteArray {
        val out = ByteArrayOutputStream()
        GZIPOutputStream(out).use { it.write(json.toByteArray()) }
        return serverBody(out.toByteArray(), last)
    }

    private fun serverBody(gzipBody: ByteArray, last: Boolean): ByteArray {
        val flags = if (last) 0x3 else 0x1
        val out = ByteArrayOutputStream()
        out.write(0x11)
        out.write((0x9 shl 4) or flags)
        out.write(0x11)
        out.write(0)
        writeInt(out, 1)
        writeInt(out, gzipBody.size)
        out.write(gzipBody)
        return out.toByteArray()
    }

    private fun writeInt(out: ByteArrayOutputStream, value: Int) {
        out.write((value ushr 24) and 0xff)
        out.write((value ushr 16) and 0xff)
        out.write((value ushr 8) and 0xff)
        out.write(value and 0xff)
    }

    private fun readInt(frame: ByteArray, offset: Int): Int =
        ((frame[offset].toInt() and 0xff) shl 24) or
            ((frame[offset + 1].toInt() and 0xff) shl 16) or
            ((frame[offset + 2].toInt() and 0xff) shl 8) or
            (frame[offset + 3].toInt() and 0xff)
}
