import Foundation
import zlib

enum GzipCodec {
    nonisolated static func compress(_ data: Data) -> Data? {
        guard !data.isEmpty else { return Data() }

        var stream = z_stream()
        var status = deflateInit2_(&stream, Z_DEFAULT_COMPRESSION, Z_DEFLATED, MAX_WBITS + 16, MAX_MEM_LEVEL, Z_DEFAULT_STRATEGY, ZLIB_VERSION, Int32(MemoryLayout<z_stream>.size))
        guard status == Z_OK else { return nil }
        defer { deflateEnd(&stream) }

        return data.withUnsafeBytes { sourceBuffer in
            guard let sourceBase = sourceBuffer.bindMemory(to: Bytef.self).baseAddress else { return nil }

            stream.next_in = UnsafeMutablePointer<Bytef>(mutating: sourceBase)
            stream.avail_in = uInt(data.count)

            var output = Data()
            let chunkSize = 16_384
            let buffer = UnsafeMutablePointer<UInt8>.allocate(capacity: chunkSize)
            defer { buffer.deallocate() }

            repeat {
                stream.next_out = buffer
                stream.avail_out = uInt(chunkSize)

                status = deflate(&stream, Z_FINISH)
                guard status == Z_OK || status == Z_STREAM_END else { return nil }

                let produced = chunkSize - Int(stream.avail_out)
                output.append(buffer, count: produced)
            } while status != Z_STREAM_END

            return output
        }
    }

    nonisolated static func decompress(_ data: Data) -> Data? {
        guard !data.isEmpty else { return Data() }

        var stream = z_stream()
        var status = inflateInit2_(&stream, MAX_WBITS + 16, ZLIB_VERSION, Int32(MemoryLayout<z_stream>.size))
        guard status == Z_OK else { return nil }
        defer { inflateEnd(&stream) }

        return data.withUnsafeBytes { sourceBuffer in
            guard let sourceBase = sourceBuffer.bindMemory(to: Bytef.self).baseAddress else { return nil }

            stream.next_in = UnsafeMutablePointer<Bytef>(mutating: sourceBase)
            stream.avail_in = uInt(data.count)

            var output = Data()
            let chunkSize = 16_384
            let buffer = UnsafeMutablePointer<UInt8>.allocate(capacity: chunkSize)
            defer { buffer.deallocate() }

            repeat {
                stream.next_out = buffer
                stream.avail_out = uInt(chunkSize)

                status = inflate(&stream, Z_NO_FLUSH)
                guard status == Z_OK || status == Z_STREAM_END else { return nil }

                let produced = chunkSize - Int(stream.avail_out)
                output.append(buffer, count: produced)
            } while status != Z_STREAM_END

            return output
        }
    }
}
