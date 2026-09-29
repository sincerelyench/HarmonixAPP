package app.harmonix.core

/** 16-bit little-endian mono PCM wrapped as a WAV file for `/ai/speech-to-text`. */
fun pcm16ToWav(pcm: ByteArray, sampleRate: Int = 16_000): ByteArray {
    val channels = 1
    val bits = 16
    val byteRate = sampleRate * channels * bits / 8
    val out = ByteArray(44 + pcm.size)
    fun ascii(offset: Int, value: String) {
        value.toByteArray(Charsets.US_ASCII).copyInto(out, offset)
    }
    fun le16(offset: Int, value: Int) {
        out[offset] = (value and 0xff).toByte()
        out[offset + 1] = ((value shr 8) and 0xff).toByte()
    }
    fun le32(offset: Int, value: Int) {
        out[offset] = (value and 0xff).toByte()
        out[offset + 1] = ((value shr 8) and 0xff).toByte()
        out[offset + 2] = ((value shr 16) and 0xff).toByte()
        out[offset + 3] = ((value shr 24) and 0xff).toByte()
    }
    ascii(0, "RIFF")
    le32(4, 36 + pcm.size)
    ascii(8, "WAVE")
    ascii(12, "fmt ")
    le32(16, 16)
    le16(20, 1)
    le16(22, channels)
    le32(24, sampleRate)
    le32(28, byteRate)
    le16(32, channels * bits / 8)
    le16(34, bits)
    ascii(36, "data")
    le32(40, pcm.size)
    pcm.copyInto(out, 44)
    return out
}
