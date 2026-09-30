package app.harmonix.android

import app.harmonix.core.SaucWire
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.withTimeout
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import okio.ByteString.Companion.toByteString
import java.util.UUID
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean

/** Direct Doubao SAUC websocket. Credentials come from `/voice/session/bootstrap`. */
class SaucClient {
    private val http = sharedHttp
    private val packets = Channel<SaucWire.Packet>(capacity = 64)
    private val closed = AtomicBoolean(false)
    private var socket: WebSocket? = null
    private var seq = 1

    suspend fun connect(wsUrl: String, apiKey: String, resourceId: String, uid: String) {
        val opened = CompletableDeferred<Unit>()
        val request = Request.Builder()
            .url(wsUrl)
            .header("X-Api-Key", apiKey)
            .header("X-Api-Resource-Id", resourceId)
            .header("X-Api-Request-Id", UUID.randomUUID().toString())
            .header("X-Api-Sequence", "-1")
            .build()
        socket = http.newWebSocket(request, object : WebSocketListener() {
            override fun onOpen(webSocket: WebSocket, response: Response) {
                if (!opened.isCompleted) opened.complete(Unit)
            }

            override fun onMessage(webSocket: WebSocket, bytes: okio.ByteString) {
                val packet = try {
                    SaucWire.parseResponse(bytes.toByteArray())
                } catch (e: Exception) {
                    packets.close(e)
                    return
                }
                packets.trySend(packet)
            }

            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                if (!opened.isCompleted) opened.completeExceptionally(t)
                packets.close(t)
            }

            override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
                packets.close()
            }
        })
        try {
            withTimeout(8_000) { opened.await() }
            sendFrame(SaucWire.encodeFullClientRequest(seq, uid.ifBlank { "0" }))
            seq += 1
            val hello = withTimeout(8_000) { packets.receive() }
            if (hello.code != 0) error("流式识别没有连上")
        } catch (e: Exception) {
            close()
            throw e
        }
    }

    fun sendAudio(pcm: ByteArray, isLast: Boolean) {
        if (closed.get()) return
        val frame = SaucWire.encodeAudioOnlyRequest(seq, pcm, isLast)
        if (!isLast) seq += 1
        socket?.send(frame.toByteString())
    }

    suspend fun nextPacket(): SaucWire.Packet? = packets.receiveCatching().getOrNull()

    fun close() {
        if (!closed.compareAndSet(false, true)) return
        socket?.close(1000, "done")
        socket = null
        packets.close()
    }

    private companion object {
        val sharedHttp: OkHttpClient = OkHttpClient.Builder()
            .pingInterval(15, TimeUnit.SECONDS)
            .readTimeout(0, TimeUnit.MILLISECONDS)
            .build()
    }

    private fun sendFrame(frame: ByteArray) {
        socket?.send(frame.toByteString())
    }
}
