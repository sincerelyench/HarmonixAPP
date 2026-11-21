package app.harmonix.core

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonPrimitive

sealed class SseEvent {
    data class Delta(val text: String) : SseEvent()
    data class Meta(val raw: JsonObject) : SseEvent()
    data class Failure(val message: String) : SseEvent()
    data object Done : SseEvent()
}

private val sseJson = Json { ignoreUnknownKeys = true; isLenient = true }

fun parseSseBlock(block: String): SseEvent? {
    val data = block.lineSequence()
        .map { it.trimEnd() }
        .filter { it.startsWith("data:") }
        .map { it.removePrefix("data:").trim() }
        .filter { it.isNotEmpty() && it != "[DONE]" }
        .joinToString("\n")
    if (data.isEmpty()) return null
    val obj = try {
        sseJson.parseToJsonElement(data) as? JsonObject
    } catch (_: Exception) {
        null
    } ?: return null
    val type = (obj["type"] as? JsonPrimitive)?.contentOrNull
    return when (type) {
        "delta" -> SseEvent.Delta((obj["text"] as? JsonPrimitive)?.contentOrNull.orEmpty())
        "done" -> SseEvent.Done
        "error" -> SseEvent.Failure(
            (obj["message"] as? JsonPrimitive)?.contentOrNull ?: "AI 暂时不可用，请稍后再试",
        )
        "meta" -> SseEvent.Meta(obj)
        else -> if (obj.containsKey("session_id") || obj.containsKey("covered_topics")) {
            SseEvent.Meta(obj)
        } else {
            null
        }
    }
}

fun parseSseStream(raw: String): List<SseEvent> {
    val normalized = raw.replace("\r\n", "\n")
    return normalized.split("\n\n")
        .map { it.trim('\n') }
        .filter { it.isNotBlank() }
        .mapNotNull { parseSseBlock(it) }
}

fun metaString(meta: JsonObject, key: String): String? =
    meta[key]?.jsonPrimitive?.contentOrNull?.takeIf { it.isNotBlank() }

fun metaBool(meta: JsonObject, key: String): Boolean? =
    meta[key]?.jsonPrimitive?.contentOrNull?.toBooleanStrictOrNull()

fun metaStringList(meta: JsonObject, key: String): List<String>? {
    val arr = meta[key] as? JsonArray ?: return null
    return arr.mapNotNull { (it as? JsonPrimitive)?.contentOrNull }
}
