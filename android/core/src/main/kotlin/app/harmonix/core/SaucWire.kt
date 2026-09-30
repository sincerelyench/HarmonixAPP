package app.harmonix.core

import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonObject
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.util.zip.GZIPInputStream
import java.util.zip.GZIPOutputStream

/**
 * Doubao SAUC streaming ASR frames. Same layout as iOS `SAUCWireProtocol`:
 * 4-byte header, big-endian sequence, gzip JSON or gzip PCM.
 */
object SaucWire {
    data class Packet(
        val isLast: Boolean,
        val code: Int,
        val payload: JsonObject?,
    )

    fun encodeFullClientRequest(seq: Int, uid: String): ByteArray {
        val payload = buildJsonObject {
            putJsonObject("user") { put("uid", uid) }
            putJsonObject("audio") {
                put("format", "pcm")
                put("codec", "raw")
                put("rate", 16000)
                put("bits", 16)
                put("channel", 1)
            }
            putJsonObject("request") {
                put("model_name", "bigmodel")
                put("enable_itn", true)
                put("enable_punc", true)
                put("enable_ddc", true)
                put("show_utterances", true)
                put("enable_nonstream", true)
            }
        }
        return frame(
            messageType = 0x1,
            flags = 0x1,
            seq = seq,
            body = gzip(payload.toString().toByteArray(Charsets.UTF_8)),
        )
    }

    fun encodeAudioOnlyRequest(seq: Int, segment: ByteArray, isLast: Boolean): ByteArray {
        val flags = if (isLast) 0x3 else 0x1
        val effective = if (isLast) -seq else seq
        return frame(messageType = 0x2, flags = flags, seq = effective, body = gzip(segment))
    }

    fun parseResponse(msg: ByteArray): Packet {
        if (msg.size < 4) error("语音流响应不完整")
        val headerSize = (msg[0].toInt() and 0x0f) * 4
        if (msg.size < headerSize) error("语音流响应不完整")
        val messageType = (msg[1].toInt() and 0xff) ushr 4
        val flags = msg[1].toInt() and 0x0f
        val compression = msg[2].toInt() and 0x0f
        var offset = headerSize
        if (flags and 0x01 != 0) {
            if (msg.size < offset + 4) error("语音流响应不完整")
            offset += 4
        }
        val isLast = flags and 0x02 != 0
        if (flags and 0x04 != 0) {
            if (msg.size < offset + 4) error("语音流响应不完整")
            offset += 4
        }
        var code = 0
        if (messageType == 0xF) {
            if (msg.size < offset + 4) error("语音流响应不完整")
            code = readInt(msg, offset)
            offset += 4
            if (msg.size >= offset + 4) offset += 4
        } else if (messageType == 0x9) {
            if (msg.size < offset + 4) error("语音流响应不完整")
            offset += 4
        } else {
            error("语音流响应无法识别")
        }
        if (offset >= msg.size) return Packet(isLast, code, null)
        var body = msg.copyOfRange(offset, msg.size)
        if (compression == 0x1) body = gunzip(body)
        if (body.isEmpty()) return Packet(isLast, code, null)
        val payload = parseJson(body.toString(Charsets.UTF_8)).asObject()
        return Packet(isLast, code, payload)
    }

    /** Current transcript. Prefer `result.text` so utterances are not appended twice. */
    fun spokenText(payload: JsonObject?): String {
        if (payload == null) return ""
        val result = payload.obj("result") ?: payload.obj("payload_msg")?.obj("result")
        val direct = result?.text("text") ?: payload.text("text")
        if (!direct.isNullOrBlank()) return direct.trim()
        return result?.arr("utterances").orEmpty()
            .mapNotNull { (it as? JsonObject)?.text("text") }
            .joinToString("")
            .trim()
    }

    private fun frame(messageType: Int, flags: Int, seq: Int, body: ByteArray): ByteArray {
        val out = ByteArrayOutputStream(8 + body.size)
        out.write((1 shl 4) or 1)
        out.write((messageType shl 4) or flags)
        out.write((1 shl 4) or 1)
        out.write(0)
        writeInt(out, seq)
        writeInt(out, body.size)
        out.write(body)
        return out.toByteArray()
    }

    private fun writeInt(out: ByteArrayOutputStream, value: Int) {
        out.write((value ushr 24) and 0xff)
        out.write((value ushr 16) and 0xff)
        out.write((value ushr 8) and 0xff)
        out.write(value and 0xff)
    }

    private fun readInt(msg: ByteArray, offset: Int): Int {
        return ((msg[offset].toInt() and 0xff) shl 24) or
            ((msg[offset + 1].toInt() and 0xff) shl 16) or
            ((msg[offset + 2].toInt() and 0xff) shl 8) or
            (msg[offset + 3].toInt() and 0xff)
    }

    private fun gzip(data: ByteArray): ByteArray {
        val out = ByteArrayOutputStream()
        GZIPOutputStream(out).use { it.write(data) }
        return out.toByteArray()
    }

    private fun gunzip(data: ByteArray): ByteArray =
        GZIPInputStream(ByteArrayInputStream(data)).use { it.readBytes() }
}
