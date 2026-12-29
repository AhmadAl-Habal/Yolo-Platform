import { crc32 } from "node:zlib";

// Fixed STORE format for already compressed images. A file-backed Blob keeps
// originals out of the central directory and avoids buffering the whole archive.
// Only generated ASCII paths and classic ZIP sizes below our importer limit.
export class StoredZip {
  private parts: BlobPart[] = [];
  private directory: Uint8Array<ArrayBuffer>[] = [];
  private offset = 0;

  add(name: string, data: string | { blob: Blob; crc: number }) {
    const file = typeof data === "string" ? { blob: new Blob([data]), crc: crc32(data) } : data;
    const bytes = new TextEncoder().encode(name);
    const local = Buffer.alloc(30 + bytes.length);
    local.writeUInt32LE(0x04034b50);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(33, 12); // DOS date 1980-01-01
    local.writeUInt32LE(file.crc, 14);
    local.writeUInt32LE(file.blob.size, 18);
    local.writeUInt32LE(file.blob.size, 22);
    local.writeUInt16LE(bytes.length, 26);
    local.set(bytes, 30);

    const entry = Buffer.alloc(46 + bytes.length);
    entry.writeUInt32LE(0x02014b50);
    entry.writeUInt16LE(20, 4);
    local.copy(entry, 6, 4, 30);
    entry.writeUInt32LE(this.offset, 42);
    entry.set(bytes, 46);
    this.parts.push(local, file.blob);
    this.directory.push(entry);
    this.offset += local.length + file.blob.size;
  }

  finish() {
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50);
    end.writeUInt16LE(this.directory.length, 8);
    end.writeUInt16LE(this.directory.length, 10);
    end.writeUInt32LE(this.directory.reduce((n, entry) => n + entry.length, 0), 12);
    end.writeUInt32LE(this.offset, 16);
    return new Blob([...this.parts, ...this.directory, end], {type: "application/zip"});
  }
}
