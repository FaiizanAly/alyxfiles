/*!
 * alyxfiles – EXIF Metadata Cleaner Engine (Pure Browser JS)
 * Zero-dependency, 100% client-side binary metadata inspector & selective remover
 * for JPEG, PNG, and WebP without re-encoding image pixel data.
 */
(function (global) {
  'use strict';

  const textDecoderUtf8 = new TextDecoder('utf-8', { fatal: false });
  const textDecoderLatin1 = new TextDecoder('latin1');
  const textEncoderUtf8 = new TextEncoder();

  // ── Category Definitions ────────────────────────────────────────────────
  const CATEGORIES = {
    location:    { id: 'location',    label: 'Location Information', icon: '📍', order: 1 },
    camera:      { id: 'camera',      label: 'Camera Information',   icon: '📷', order: 2 },
    datetime:    { id: 'datetime',    label: 'Date and Time',        icon: '🕒', order: 3 },
    device:      { id: 'device',      label: 'Device Information',   icon: '📱', order: 4 },
    software:    { id: 'software',    label: 'Software Information', icon: '💻', order: 5 },
    author:      { id: 'author',      label: 'Author and Copyright', icon: '©️', order: 6 },
    description: { id: 'description', label: 'Image Description',    icon: '📝', order: 7 },
    other:       { id: 'other',       label: 'Other Metadata',       icon: '🏷️', order: 8 }
  };

  // ── EXIF / TIFF Tag Dictionary ──────────────────────────────────────────
  // Structural tags (ImageWidth, ImageLength, Orientation, Compression, ColorSpace,
  // Resolution, StripOffsets, TileOffsets, etc.) are intentionally NOT listed as
  // removable privacy metadata so pixel dimensions, orientation, and rendering stay intact.
  const EXIF_TAG_MAP = {
    // GPSInfo IFD
    'GPS:0x0000': { name: 'GPS Version ID',             category: 'location', sensitive: false },
    'GPS:0x0001': { name: 'GPS Latitude Ref',           category: 'location', sensitive: true },
    'GPS:0x0002': { name: 'GPS Latitude',               category: 'location', sensitive: true },
    'GPS:0x0003': { name: 'GPS Longitude Ref',          category: 'location', sensitive: true },
    'GPS:0x0004': { name: 'GPS Longitude',              category: 'location', sensitive: true },
    'GPS:0x0005': { name: 'GPS Altitude Ref',           category: 'location', sensitive: true },
    'GPS:0x0006': { name: 'GPS Altitude',               category: 'location', sensitive: true },
    'GPS:0x0007': { name: 'GPS Timestamp',              category: 'location', sensitive: true },
    'GPS:0x0008': { name: 'GPS Satellites',             category: 'location', sensitive: false },
    'GPS:0x0009': { name: 'GPS Status',                 category: 'location', sensitive: false },
    'GPS:0x000A': { name: 'GPS Measure Mode',           category: 'location', sensitive: false },
    'GPS:0x000B': { name: 'GPS DOP',                    category: 'location', sensitive: false },
    'GPS:0x000C': { name: 'GPS Speed Ref',              category: 'location', sensitive: false },
    'GPS:0x000D': { name: 'GPS Speed',                  category: 'location', sensitive: false },
    'GPS:0x000E': { name: 'GPS Track Ref',              category: 'location', sensitive: false },
    'GPS:0x000F': { name: 'GPS Track',                  category: 'location', sensitive: false },
    'GPS:0x0010': { name: 'GPS Img Direction Ref',      category: 'location', sensitive: true },
    'GPS:0x0011': { name: 'GPS Img Direction',          category: 'location', sensitive: true },
    'GPS:0x0012': { name: 'GPS Map Datum',              category: 'location', sensitive: true },
    'GPS:0x0013': { name: 'GPS Dest Latitude Ref',      category: 'location', sensitive: true },
    'GPS:0x0014': { name: 'GPS Dest Latitude',          category: 'location', sensitive: true },
    'GPS:0x0015': { name: 'GPS Dest Longitude Ref',     category: 'location', sensitive: true },
    'GPS:0x0016': { name: 'GPS Dest Longitude',         category: 'location', sensitive: true },
    'GPS:0x0017': { name: 'GPS Dest Bearing Ref',       category: 'location', sensitive: true },
    'GPS:0x0018': { name: 'GPS Dest Bearing',           category: 'location', sensitive: true },
    'GPS:0x0019': { name: 'GPS Dest Distance Ref',      category: 'location', sensitive: true },
    'GPS:0x001A': { name: 'GPS Dest Distance',          category: 'location', sensitive: true },
    'GPS:0x001B': { name: 'GPS Processing Method',      category: 'location', sensitive: true },
    'GPS:0x001C': { name: 'GPS Area Information',       category: 'location', sensitive: true },
    'GPS:0x001D': { name: 'GPS Date Stamp',             category: 'location', sensitive: true },
    'GPS:0x001E': { name: 'GPS Differential',           category: 'location', sensitive: false },
    'GPS:0x001F': { name: 'GPS H Positioning Error',    category: 'location', sensitive: false },

    // IFD0 Tags
    'IFD0:0x000B': { name: 'Processing Software',       category: 'software',    sensitive: false },
    'IFD0:0x010D': { name: 'Document Name',             category: 'description', sensitive: false },
    'IFD0:0x010E': { name: 'Image Description',         category: 'description', sensitive: false },
    'IFD0:0x010F': { name: 'Camera Make',               category: 'camera',      sensitive: false },
    'IFD0:0x0110': { name: 'Camera Model',              category: 'camera',      sensitive: false },
    'IFD0:0x0131': { name: 'Software',                  category: 'software',    sensitive: false },
    'IFD0:0x0132': { name: 'Date Modified',             category: 'datetime',    sensitive: false },
    'IFD0:0x013B': { name: 'Artist',                    category: 'author',      sensitive: true },
    'IFD0:0x013C': { name: 'Host Computer',             category: 'device',      sensitive: true },
    'IFD0:0x8298': { name: 'Copyright',                 category: 'author',      sensitive: true },
    'IFD0:0x9C9B': { name: 'XP Title',                  category: 'description', sensitive: false },
    'IFD0:0x9C9C': { name: 'XP Comment',                category: 'description', sensitive: true },
    'IFD0:0x9C9D': { name: 'XP Author',                 category: 'author',      sensitive: true },
    'IFD0:0x9C9E': { name: 'XP Keywords',               category: 'description', sensitive: false },
    'IFD0:0x9C9F': { name: 'XP Subject',                category: 'description', sensitive: false },
    'IFD0:0xC614': { name: 'Unique Camera Model',       category: 'camera',      sensitive: false },
    'IFD0:0xC62F': { name: 'Camera Serial Number',      category: 'camera',      sensitive: true },

    // ExifIFD Tags
    'Exif:0x829A': { name: 'Exposure Time',             category: 'camera',      sensitive: false },
    'Exif:0x829D': { name: 'F-Number',                  category: 'camera',      sensitive: false },
    'Exif:0x8822': { name: 'Exposure Program',          category: 'camera',      sensitive: false },
    'Exif:0x8824': { name: 'Spectral Sensitivity',      category: 'device',      sensitive: false },
    'Exif:0x8827': { name: 'ISO Speed',                 category: 'camera',      sensitive: false },
    'Exif:0x8830': { name: 'Sensitivity Type',          category: 'camera',      sensitive: false },
    'Exif:0x8832': { name: 'Recommended Exposure Index',category: 'camera',      sensitive: false },
    'Exif:0x9003': { name: 'Date Taken (Original)',     category: 'datetime',    sensitive: false },
    'Exif:0x9004': { name: 'Date Digitized',            category: 'datetime',    sensitive: false },
    'Exif:0x9010': { name: 'Offset Time (Modified)',    category: 'datetime',    sensitive: false },
    'Exif:0x9011': { name: 'Offset Time (Original)',    category: 'datetime',    sensitive: false },
    'Exif:0x9012': { name: 'Offset Time (Digitized)',   category: 'datetime',    sensitive: false },
    'Exif:0x9201': { name: 'Shutter Speed',             category: 'camera',      sensitive: false },
    'Exif:0x9202': { name: 'Aperture Value',            category: 'camera',      sensitive: false },
    'Exif:0x9203': { name: 'Brightness Value',          category: 'camera',      sensitive: false },
    'Exif:0x9204': { name: 'Exposure Bias',             category: 'camera',      sensitive: false },
    'Exif:0x9205': { name: 'Max Aperture',              category: 'camera',      sensitive: false },
    'Exif:0x9206': { name: 'Subject Distance',          category: 'camera',      sensitive: false },
    'Exif:0x9207': { name: 'Metering Mode',             category: 'camera',      sensitive: false },
    'Exif:0x9208': { name: 'Light Source',              category: 'camera',      sensitive: false },
    'Exif:0x9209': { name: 'Flash',                     category: 'camera',      sensitive: false },
    'Exif:0x920A': { name: 'Focal Length',              category: 'camera',      sensitive: false },
    'Exif:0x927C': { name: 'MakerNote (Private Data)',  category: 'device',      sensitive: true },
    'Exif:0x9286': { name: 'User Comment',              category: 'description', sensitive: true },
    'Exif:0x9290': { name: 'SubSec Time',               category: 'datetime',    sensitive: false },
    'Exif:0x9291': { name: 'SubSec Time Original',      category: 'datetime',    sensitive: false },
    'Exif:0x9292': { name: 'SubSec Time Digitized',     category: 'datetime',    sensitive: false },
    'Exif:0xA20E': { name: 'Focal Plane X Resolution',  category: 'camera',      sensitive: false },
    'Exif:0xA20F': { name: 'Focal Plane Y Resolution',  category: 'camera',      sensitive: false },
    'Exif:0xA217': { name: 'Sensing Method',            category: 'camera',      sensitive: false },
    'Exif:0xA402': { name: 'Exposure Mode',             category: 'camera',      sensitive: false },
    'Exif:0xA403': { name: 'White Balance',             category: 'camera',      sensitive: false },
    'Exif:0xA404': { name: 'Digital Zoom Ratio',        category: 'camera',      sensitive: false },
    'Exif:0xA405': { name: 'Focal Length (35mm)',       category: 'camera',      sensitive: false },
    'Exif:0xA406': { name: 'Scene Capture Type',        category: 'camera',      sensitive: false },
    'Exif:0xA407': { name: 'Gain Control',              category: 'camera',      sensitive: false },
    'Exif:0xA408': { name: 'Contrast',                  category: 'camera',      sensitive: false },
    'Exif:0xA409': { name: 'Saturation',                category: 'camera',      sensitive: false },
    'Exif:0xA40A': { name: 'Sharpness',                 category: 'camera',      sensitive: false },
    'Exif:0xA40B': { name: 'Device Setting Description',category: 'device',      sensitive: false },
    'Exif:0xA420': { name: 'Image Unique ID',           category: 'device',      sensitive: true },
    'Exif:0xA430': { name: 'Camera Owner Name',         category: 'author',      sensitive: true },
    'Exif:0xA431': { name: 'Camera Serial Number',      category: 'camera',      sensitive: true },
    'Exif:0xA432': { name: 'Lens Specification',        category: 'camera',      sensitive: false },
    'Exif:0xA433': { name: 'Lens Make',                 category: 'camera',      sensitive: false },
    'Exif:0xA434': { name: 'Lens Model',                category: 'camera',      sensitive: false },
    'Exif:0xA435': { name: 'Lens Serial Number',        category: 'camera',      sensitive: true },
    'Exif:0xA500': { name: 'Gamma',                     category: 'device',      sensitive: false }
  };

  // Structural TIFF tags that MUST NOT be exposed as removable privacy fields
  const STRUCTURAL_TIFF_TAGS = new Set([
    0x00FE, // NewSubfileType
    0x00FF, // SubfileType
    0x0100, // ImageWidth
    0x0101, // ImageLength
    0x0102, // BitsPerSample
    0x0103, // Compression
    0x0106, // PhotometricInterpretation
    0x0111, // StripOffsets
    0x0112, // Orientation
    0x0115, // SamplesPerPixel
    0x0116, // RowsPerStrip
    0x0117, // StripByteCounts
    0x011A, // XResolution
    0x011B, // YResolution
    0x011C, // PlanarConfiguration
    0x0128, // ResolutionUnit
    0x012D, // TransferFunction
    0x013E, // WhitePoint
    0x013F, // PrimaryChromaticities
    0x0211, // YCbCrCoefficients
    0x0212, // YCbCrSubSampling
    0x0213, // YCbCrPositioning
    0x0214, // ReferenceBlackWhite
    0x8769, // ExifIFDPointer
    0x8825, // GPSInfoIFDPointer
    0xA000, // FlashpixVersion
    0xA001, // ColorSpace
    0xA002, // PixelXDimension
    0xA003, // PixelYDimension
    0xA005, // InteropIFDPointer
    0x9000  // ExifVersion
  ]);

  // ── CRC32 for PNG chunks ────────────────────────────────────────────────
  const CRC_TABLE = (function () {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) {
        c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      }
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) {
      c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    }
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  // ── Binary Helpers ──────────────────────────────────────────────────────
  function readU16(bytes, offset, littleEndian) {
    if (offset + 2 > bytes.length) return 0;
    return littleEndian
      ? (bytes[offset] | (bytes[offset + 1] << 8))
      : ((bytes[offset] << 8) | bytes[offset + 1]);
  }

  function readU32(bytes, offset, littleEndian) {
    if (offset + 4 > bytes.length) return 0;
    return littleEndian
      ? ((bytes[offset]) | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24)) >>> 0
      : (((bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | (bytes[offset + 3])) >>> 0);
  }

  function readI32(bytes, offset, littleEndian) {
    return readU32(bytes, offset, littleEndian) | 0;
  }

  function writeU16(arr, offset, val, littleEndian) {
    if (littleEndian) {
      arr[offset] = val & 0xFF;
      arr[offset + 1] = (val >> 8) & 0xFF;
    } else {
      arr[offset] = (val >> 8) & 0xFF;
      arr[offset + 1] = val & 0xFF;
    }
  }

  function writeU32(arr, offset, val, littleEndian) {
    if (littleEndian) {
      arr[offset] = val & 0xFF;
      arr[offset + 1] = (val >> 8) & 0xFF;
      arr[offset + 2] = (val >> 16) & 0xFF;
      arr[offset + 3] = (val >>> 24) & 0xFF;
    } else {
      arr[offset] = (val >>> 24) & 0xFF;
      arr[offset + 1] = (val >> 16) & 0xFF;
      arr[offset + 2] = (val >> 8) & 0xFF;
      arr[offset + 3] = val & 0xFF;
    }
  }

  function concatUint8Arrays(arrays) {
    let total = 0;
    for (let i = 0; i < arrays.length; i++) total += arrays[i].length;
    const out = new Uint8Array(total);
    let pos = 0;
    for (let i = 0; i < arrays.length; i++) {
      out.set(arrays[i], pos);
      pos += arrays[i].length;
    }
    return out;
  }

  function matchesAscii(bytes, offset, str) {
    if (offset + str.length > bytes.length) return false;
    for (let i = 0; i < str.length; i++) {
      if (bytes[offset + i] !== str.charCodeAt(i)) return false;
    }
    return true;
  }

  function hexTag(tag) {
    return '0x' + tag.toString(16).toUpperCase().padStart(4, '0');
  }

  // ── Format Detection ────────────────────────────────────────────────────
  function detectFormat(bytes) {
    if (!bytes || bytes.length < 12) return null;
    if (bytes[0] === 0xFF && bytes[1] === 0xD8) return 'jpeg';
    if (
      bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47 &&
      bytes[4] === 0x0D && bytes[5] === 0x0A && bytes[6] === 0x1A && bytes[7] === 0x0A
    ) {
      return 'png';
    }
    if (matchesAscii(bytes, 0, 'RIFF') && matchesAscii(bytes, 8, 'WEBP')) return 'webp';
    return null;
  }

  // ── TIFF / EXIF Parser & Selective Rebuilder ────────────────────────────
  const TIFF_TYPE_SIZES = {
    1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 10: 8, 11: 4, 12: 8
  };

  function parseIfdEntries(tiffBytes, offset, littleEndian) {
    if (offset < 8 || offset + 2 > tiffBytes.length) return { entries: [], nextIfdOffset: 0 };
    const count = readU16(tiffBytes, offset, littleEndian);
    const entries = [];
    let pos = offset + 2;

    for (let i = 0; i < count; i++) {
      if (pos + 12 > tiffBytes.length) break;
      const tag = readU16(tiffBytes, pos, littleEndian);
      const type = readU16(tiffBytes, pos + 2, littleEndian);
      const valCount = readU32(tiffBytes, pos + 4, littleEndian);
      const typeSize = TIFF_TYPE_SIZES[type] || 1;
      const totalSize = typeSize * valCount;
      const valueBytes = new Uint8Array(totalSize);

      if (totalSize <= 4) {
        for (let b = 0; b < totalSize; b++) {
          valueBytes[b] = tiffBytes[pos + 8 + b];
        }
      } else {
        const dataOffset = readU32(tiffBytes, pos + 8, littleEndian);
        if (dataOffset + totalSize <= tiffBytes.length) {
          valueBytes.set(tiffBytes.subarray(dataOffset, dataOffset + totalSize));
        }
      }

      entries.push({
        tag,
        type,
        count: valCount,
        rawValueOffset: readU32(tiffBytes, pos + 8, littleEndian),
        valueBytes
      });
      pos += 12;
    }

    const nextIfdOffset = (pos + 4 <= tiffBytes.length) ? readU32(tiffBytes, pos, littleEndian) : 0;
    return { entries, nextIfdOffset };
  }

  function decodeTiffValue(entry, littleEndian, ifdName) {
    const { tag, type, count, valueBytes } = entry;
    if (!valueBytes || valueBytes.length === 0) return '';

    // XP* UTF-16LE tags in IFD0
    if (ifdName === 'IFD0' && (tag >= 0x9C9B && tag <= 0x9C9F)) {
      try {
        const dec = new TextDecoder('utf-16le');
        return dec.decode(valueBytes).replace(/\0+$/, '').trim();
      } catch (e) { /* fallthrough */ }
    }

    // UserComment (0x9286)
    if (ifdName === 'Exif' && tag === 0x9286 && valueBytes.length >= 8) {
      const prefix = textDecoderLatin1.decode(valueBytes.subarray(0, 8));
      const payload = valueBytes.subarray(8);
      if (prefix.startsWith('ASCII')) {
        return textDecoderLatin1.decode(payload).replace(/\0+$/, '').trim();
      }
      if (prefix.startsWith('UNICODE')) {
        try {
          return new TextDecoder(littleEndian ? 'utf-16le' : 'utf-16be').decode(payload).replace(/\0+$/, '').trim();
        } catch (e) { /* ignore */ }
      }
      return textDecoderUtf8.decode(payload).replace(/\0+$/, '').trim() || `[${valueBytes.length} bytes]`;
    }

    // MakerNote
    if (ifdName === 'Exif' && tag === 0x927C) {
      return `Binary data (${valueBytes.length} bytes)`;
    }

    if (type === 2) { // ASCII
      return textDecoderUtf8.decode(valueBytes).replace(/\0+$/, '').trim();
    }
    if (type === 1 || type === 6) { // BYTE / SBYTE
      if (count <= 8) return Array.from(valueBytes).join(', ');
      return `${count} bytes`;
    }
    if (type === 7) { // UNDEFINED
      if (count === 4 && tag === 0x0000 && ifdName === 'GPS') {
        return Array.from(valueBytes).join('.');
      }
      const ascii = textDecoderLatin1.decode(valueBytes).replace(/\0+$/, '').trim();
      if (/^[\x20-\x7E]{2,}$/.test(ascii)) return ascii;
      return `Binary (${valueBytes.length} bytes)`;
    }
    if (type === 3 || type === 8) { // SHORT / SSHORT
      const vals = [];
      for (let i = 0; i < Math.min(count, 6); i++) {
        let v = readU16(valueBytes, i * 2, littleEndian);
        if (type === 8 && v >= 0x8000) v -= 0x10000;
        vals.push(v);
      }
      return vals.join(', ') + (count > 6 ? '…' : '');
    }
    if (type === 4 || type === 9) { // LONG / SLONG
      const vals = [];
      for (let i = 0; i < Math.min(count, 6); i++) {
        vals.push(type === 9 ? readI32(valueBytes, i * 4, littleEndian) : readU32(valueBytes, i * 4, littleEndian));
      }
      return vals.join(', ') + (count > 6 ? '…' : '');
    }
    if (type === 5 || type === 10) { // RATIONAL / SRATIONAL
      const vals = [];
      for (let i = 0; i < Math.min(count, 4); i++) {
        const num = type === 10 ? readI32(valueBytes, i * 8, littleEndian) : readU32(valueBytes, i * 8, littleEndian);
        const den = type === 10 ? readI32(valueBytes, i * 8 + 4, littleEndian) : readU32(valueBytes, i * 8 + 4, littleEndian);
        if (den === 0) vals.push('0');
        else if (num % den === 0) vals.push(String(num / den));
        else vals.push((num / den).toFixed(4).replace(/\.?0+$/, ''));
      }
      // Special formatting for GPS Lat/Lon (3 rationals: deg, min, sec)
      if (ifdName === 'GPS' && (tag === 0x0002 || tag === 0x0004 || tag === 0x0014 || tag === 0x0016) && count === 3) {
        return `${vals[0]}° ${vals[1]}' ${vals[2]}"`;
      }
      if (ifdName === 'GPS' && tag === 0x0007 && count === 3) {
        return `${String(Math.floor(Number(vals[0]))).padStart(2, '0')}:${String(Math.floor(Number(vals[1]))).padStart(2, '0')}:${String(Math.floor(Number(vals[2]))).padStart(2, '0')} UTC`;
      }
      return vals.join(', ');
    }
    return `[${valueBytes.length} bytes]`;
  }

  function parseTiffStructure(tiffBytes) {
    if (!tiffBytes || tiffBytes.length < 8) return null;
    const isLE = tiffBytes[0] === 0x49 && tiffBytes[1] === 0x49;
    const isBE = tiffBytes[0] === 0x4D && tiffBytes[1] === 0x4D;
    if (!isLE && !isBE) return null;
    const magic = readU16(tiffBytes, 2, isLE);
    if (magic !== 42) return null;

    const ifd0Offset = readU32(tiffBytes, 4, isLE);
    const ifd0 = parseIfdEntries(tiffBytes, ifd0Offset, isLE);

    let exifIfdOffset = 0;
    let gpsIfdOffset = 0;
    for (const e of ifd0.entries) {
      if (e.tag === 0x8769) exifIfdOffset = e.rawValueOffset;
      if (e.tag === 0x8825) gpsIfdOffset = e.rawValueOffset;
    }

    const exifIfd = exifIfdOffset ? parseIfdEntries(tiffBytes, exifIfdOffset, isLE) : null;
    let interopIfdOffset = 0;
    if (exifIfd) {
      for (const e of exifIfd.entries) {
        if (e.tag === 0xA005) interopIfdOffset = e.rawValueOffset;
      }
    }
    const interopIfd = interopIfdOffset ? parseIfdEntries(tiffBytes, interopIfdOffset, isLE) : null;
    const gpsIfd = gpsIfdOffset ? parseIfdEntries(tiffBytes, gpsIfdOffset, isLE) : null;

    let ifd1 = null;
    let thumbnailBytes = null;
    if (ifd0.nextIfdOffset) {
      ifd1 = parseIfdEntries(tiffBytes, ifd0.nextIfdOffset, isLE);
      let thumbOff = 0;
      let thumbLen = 0;
      for (const e of ifd1.entries) {
        if (e.tag === 0x0201) thumbOff = e.rawValueOffset;
        if (e.tag === 0x0202) thumbLen = e.rawValueOffset;
      }
      if (thumbOff > 0 && thumbLen > 0 && thumbOff + thumbLen <= tiffBytes.length) {
        thumbnailBytes = tiffBytes.subarray(thumbOff, thumbOff + thumbLen);
      }
    }

    return {
      littleEndian: isLE,
      ifd0: ifd0.entries,
      exifIfd: exifIfd ? exifIfd.entries : [],
      gpsIfd: gpsIfd ? gpsIfd.entries : [],
      interopIfd: interopIfd ? interopIfd.entries : [],
      ifd1: ifd1 ? ifd1.entries : [],
      thumbnailBytes
    };
  }

  function extractTiffFields(tiffStruct) {
    const fields = [];
    if (!tiffStruct) return fields;
    const le = tiffStruct.littleEndian;

    const addFromIfd = (entries, ifdName) => {
      for (const entry of entries) {
        if (ifdName !== 'GPS' && STRUCTURAL_TIFF_TAGS.has(entry.tag)) continue;
        const key = `${ifdName}:${hexTag(entry.tag)}`;
        const meta = EXIF_TAG_MAP[key];
        const value = decodeTiffValue(entry, le, ifdName);
        if (value === '' && !meta) continue;
        fields.push({
          id: `exif:${key}`,
          name: meta ? meta.name : `${ifdName} Tag ${hexTag(entry.tag)}`,
          value: value || '(empty)',
          category: meta ? meta.category : (ifdName === 'GPS' ? 'location' : 'other'),
          sensitive: meta ? meta.sensitive : false,
          source: 'EXIF',
          removable: true
        });
      }
    };

    addFromIfd(tiffStruct.gpsIfd, 'GPS');
    addFromIfd(tiffStruct.ifd0, 'IFD0');
    addFromIfd(tiffStruct.exifIfd, 'Exif');

    if (tiffStruct.ifd1 && tiffStruct.ifd1.length > 0) {
      const thumbSize = tiffStruct.thumbnailBytes ? `${tiffStruct.thumbnailBytes.length} bytes` : 'Present';
      fields.push({
        id: 'exif:IFD1:thumbnail',
        name: 'Embedded EXIF Thumbnail',
        value: `JPEG Thumbnail (${thumbSize})`,
        category: 'other',
        sensitive: true,
        source: 'EXIF',
        removable: true
      });
    }

    return fields;
  }

  // Rebuild TIFF buffer after removing selected exif:* field IDs
  function rebuildTiffWithoutFields(tiffStruct, removeIds) {
    if (!tiffStruct) return null;
    const le = tiffStruct.littleEndian;

    const filterEntries = (entries, ifdName) =>
      entries.filter((e) => !removeIds.has(`exif:${ifdName}:${hexTag(e.tag)}`));

    let ifd0 = filterEntries(tiffStruct.ifd0, 'IFD0').filter(
      (e) => e.tag !== 0x8769 && e.tag !== 0x8825
    );
    let exifIfd = filterEntries(tiffStruct.exifIfd, 'Exif').filter((e) => e.tag !== 0xA005);
    const gpsIfd = filterEntries(tiffStruct.gpsIfd, 'GPS');
    const interopIfd = tiffStruct.interopIfd || [];
    const keepIfd1 = !removeIds.has('exif:IFD1:thumbnail') && tiffStruct.ifd1 && tiffStruct.ifd1.length > 0;
    let ifd1 = keepIfd1 ? tiffStruct.ifd1.map((e) => ({ ...e })) : [];

    // Add pointer placeholders if sub-IFDs are non-empty
    const makePointerEntry = (tag) => ({
      tag, type: 4, count: 1, rawValueOffset: 0, valueBytes: new Uint8Array(4)
    });

    if (interopIfd.length > 0 && exifIfd.length > 0) {
      exifIfd = [...exifIfd, makePointerEntry(0xA005)];
    }
    if (exifIfd.length > 0) {
      ifd0 = [...ifd0, makePointerEntry(0x8769)];
    }
    if (gpsIfd.length > 0) {
      ifd0 = [...ifd0, makePointerEntry(0x8825)];
    }

    // Sort IFD entries by tag ascending (TIFF spec requirement)
    ifd0.sort((a, b) => a.tag - b.tag);
    exifIfd.sort((a, b) => a.tag - b.tag);
    gpsIfd.sort((a, b) => a.tag - b.tag);
    ifd1.sort((a, b) => a.tag - b.tag);

    if (ifd0.length === 0 && !keepIfd1) {
      return null; // Entire EXIF block can be removed
    }

    // Calculate layout
    const ifdSize = (entries) => 2 + entries.length * 12 + 4;
    const dataSize = (entries) => {
      let s = 0;
      for (const e of entries) {
        if (e.valueBytes && e.valueBytes.length > 4) {
          s += e.valueBytes.length + (e.valueBytes.length % 2);
        }
      }
      return s;
    };

    let cursor = 8; // TIFF header
    const ifd0Offset = cursor;
    cursor += ifdSize(ifd0) + dataSize(ifd0);

    let exifOffset = 0;
    if (exifIfd.length > 0) {
      exifOffset = cursor;
      cursor += ifdSize(exifIfd) + dataSize(exifIfd);
    }

    let interopOffset = 0;
    if (interopIfd.length > 0 && exifIfd.length > 0) {
      interopOffset = cursor;
      cursor += ifdSize(interopIfd) + dataSize(interopIfd);
    }

    let gpsOffset = 0;
    if (gpsIfd.length > 0) {
      gpsOffset = cursor;
      cursor += ifdSize(gpsIfd) + dataSize(gpsIfd);
    }

    let ifd1Offset = 0;
    let thumbOffset = 0;
    if (keepIfd1) {
      ifd1Offset = cursor;
      cursor += ifdSize(ifd1) + dataSize(ifd1);
      if (tiffStruct.thumbnailBytes && tiffStruct.thumbnailBytes.length > 0) {
        thumbOffset = cursor;
        cursor += tiffStruct.thumbnailBytes.length + (tiffStruct.thumbnailBytes.length % 2);
      }
    }

    const out = new Uint8Array(cursor);
    // Header
    out[0] = le ? 0x49 : 0x4D;
    out[1] = le ? 0x49 : 0x4D;
    writeU16(out, 2, 42, le);
    writeU32(out, 4, ifd0Offset, le);

    // Patch pointer values
    for (const e of ifd0) {
      if (e.tag === 0x8769) writeU32(e.valueBytes, 0, exifOffset, le);
      if (e.tag === 0x8825) writeU32(e.valueBytes, 0, gpsOffset, le);
    }
    for (const e of exifIfd) {
      if (e.tag === 0xA005) writeU32(e.valueBytes, 0, interopOffset, le);
    }
    if (keepIfd1 && thumbOffset > 0) {
      for (const e of ifd1) {
        if (e.tag === 0x0201) {
          e.valueBytes = new Uint8Array(4);
          writeU32(e.valueBytes, 0, thumbOffset, le);
        }
      }
    }

    const writeIfd = (entries, baseOffset, nextOffset) => {
      writeU16(out, baseOffset, entries.length, le);
      let entryPos = baseOffset + 2;
      let dataPos = baseOffset + ifdSize(entries);

      for (const e of entries) {
        writeU16(out, entryPos, e.tag, le);
        writeU16(out, entryPos + 2, e.type, le);
        writeU32(out, entryPos + 4, e.count, le);
        const vb = e.valueBytes || new Uint8Array(0);
        if (vb.length <= 4) {
          for (let i = 0; i < vb.length; i++) out[entryPos + 8 + i] = vb[i];
        } else {
          writeU32(out, entryPos + 8, dataPos, le);
          out.set(vb, dataPos);
          dataPos += vb.length + (vb.length % 2);
        }
        entryPos += 12;
      }
      writeU32(out, entryPos, nextOffset, le);
    };

    writeIfd(ifd0, ifd0Offset, ifd1Offset);
    if (exifOffset) writeIfd(exifIfd, exifOffset, 0);
    if (interopOffset) writeIfd(interopIfd, interopOffset, 0);
    if (gpsOffset) writeIfd(gpsIfd, gpsOffset, 0);
    if (keepIfd1) {
      writeIfd(ifd1, ifd1Offset, 0);
      if (thumbOffset && tiffStruct.thumbnailBytes) {
        out.set(tiffStruct.thumbnailBytes, thumbOffset);
      }
    }

    return out;
  }

  // ── XMP Parser & Selective Editor ───────────────────────────────────────
  const XMP_PROP_MAP = {
    'exif:GPSLatitude':             { name: 'XMP GPS Latitude',          category: 'location',    sensitive: true },
    'exif:GPSLongitude':            { name: 'XMP GPS Longitude',         category: 'location',    sensitive: true },
    'exif:GPSAltitude':             { name: 'XMP GPS Altitude',          category: 'location',    sensitive: true },
    'exif:GPSAltitudeRef':          { name: 'XMP GPS Altitude Ref',      category: 'location',    sensitive: true },
    'exif:GPSTimeStamp':            { name: 'XMP GPS Timestamp',         category: 'location',    sensitive: true },
    'exif:GPSImgDirection':         { name: 'XMP GPS Direction',         category: 'location',    sensitive: true },
    'photoshop:City':               { name: 'XMP City',                  category: 'location',    sensitive: true },
    'photoshop:State':              { name: 'XMP State/Province',        category: 'location',    sensitive: true },
    'photoshop:Country':            { name: 'XMP Country',               category: 'location',    sensitive: true },
    'Iptc4xmpCore:Location':        { name: 'XMP Sublocation',           category: 'location',    sensitive: true },
    'tiff:Make':                    { name: 'XMP Camera Make',           category: 'camera',      sensitive: false },
    'tiff:Model':                   { name: 'XMP Camera Model',          category: 'camera',      sensitive: false },
    'aux:Lens':                     { name: 'XMP Lens Model',            category: 'camera',      sensitive: false },
    'aux:LensInfo':                 { name: 'XMP Lens Specifications',   category: 'camera',      sensitive: false },
    'aux:SerialNumber':             { name: 'XMP Camera Serial Number',  category: 'camera',      sensitive: true },
    'aux:LensSerialNumber':         { name: 'XMP Lens Serial Number',    category: 'camera',      sensitive: true },
    'exifEX:BodySerialNumber':      { name: 'XMP Body Serial Number',    category: 'camera',      sensitive: true },
    'exifEX:LensModel':             { name: 'XMP Lens Model',            category: 'camera',      sensitive: false },
    'exifEX:LensMake':              { name: 'XMP Lens Make',             category: 'camera',      sensitive: false },
    'xmp:CreateDate':               { name: 'XMP Create Date',           category: 'datetime',    sensitive: false },
    'xmp:ModifyDate':               { name: 'XMP Modify Date',           category: 'datetime',    sensitive: false },
    'xmp:MetadataDate':             { name: 'XMP Metadata Date',         category: 'datetime',    sensitive: false },
    'photoshop:DateCreated':        { name: 'XMP Date Created',          category: 'datetime',    sensitive: false },
    'exif:DateTimeOriginal':        { name: 'XMP Date Taken',            category: 'datetime',    sensitive: false },
    'exif:DateTimeDigitized':       { name: 'XMP Date Digitized',        category: 'datetime',    sensitive: false },
    'xmp:CreatorTool':              { name: 'XMP Creator Tool',          category: 'software',    sensitive: false },
    'tiff:Software':                { name: 'XMP Software',              category: 'software',    sensitive: false },
    'photoshop:History':            { name: 'XMP Editing History',       category: 'software',    sensitive: false },
    'xmpMM:History':                { name: 'XMP Document History',      category: 'other',       sensitive: false, protected: true },
    'dc:creator':                   { name: 'XMP Creator / Author',      category: 'author',      sensitive: true },
    'dc:rights':                    { name: 'XMP Rights / Copyright',    category: 'author',      sensitive: true },
    'tiff:Artist':                  { name: 'XMP Artist',                category: 'author',      sensitive: true },
    'tiff:Copyright':               { name: 'XMP Copyright',             category: 'author',      sensitive: true },
    'photoshop:Credit':             { name: 'XMP Credit',                category: 'author',      sensitive: true },
    'photoshop:AuthorsPosition':    { name: 'XMP Author Position',       category: 'author',      sensitive: true },
    'xmpRights:Owner':              { name: 'XMP Owner',                 category: 'author',      sensitive: true },
    'Iptc4xmpCore:CreatorContactInfo': { name: 'XMP Creator Contact',    category: 'author',      sensitive: true },
    'dc:title':                     { name: 'XMP Title',                 category: 'description', sensitive: false },
    'dc:description':               { name: 'XMP Description',           category: 'description', sensitive: false },
    'dc:subject':                   { name: 'XMP Keywords / Subject',    category: 'description', sensitive: false },
    'tiff:ImageDescription':        { name: 'XMP Image Description',     category: 'description', sensitive: false },
    'photoshop:Headline':           { name: 'XMP Headline',              category: 'description', sensitive: false },
    'photoshop:CaptionWriter':      { name: 'XMP Caption Writer',        category: 'description', sensitive: false },
    'Iptc4xmpExt:DigitalSourceType':{ name: 'IPTC Digital Source Type',  category: 'other',       sensitive: false, protected: true },
    'iptcExt:DigitalSourceType':    { name: 'IPTC Digital Source Type',  category: 'other',       sensitive: false, protected: true },
    'xmpMM:DocumentID':             { name: 'XMP Document ID',           category: 'other',       sensitive: false, protected: true },
    'xmpMM:InstanceID':             { name: 'XMP Instance ID',           category: 'other',       sensitive: false, protected: true },
    'xmpMM:OriginalDocumentID':     { name: 'XMP Original Document ID',  category: 'other',       sensitive: false, protected: true },
    'dcterms:provenance':           { name: 'Provenance Statement',      category: 'other',       sensitive: false, protected: true },
    'plus:ImageCreator':            { name: 'PLUS Image Creator',        category: 'author',      sensitive: true }
  };

  function isXmpStructuralAttr(attrName) {
    return (
      attrName === 'rdf:about' ||
      attrName === 'about' ||
      attrName.startsWith('xmlns:') ||
      attrName === 'xmlns'
    );
  }

  function extractXmpTextValue(el) {
    const lis = el.getElementsByTagNameNS('*', 'li');
    if (lis && lis.length > 0) {
      const vals = [];
      for (let i = 0; i < lis.length; i++) {
        const t = (lis[i].textContent || '').trim();
        if (t) vals.push(t);
      }
      return vals.join(', ');
    }
    return (el.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function parseXmpFields(xmpText) {
    const fields = [];
    if (!xmpText) return fields;
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(xmpText, 'application/xml');
      if (doc.querySelector('parsererror')) {
        fields.push({
          id: 'xmp:__raw__',
          name: 'Raw XMP Metadata Packet',
          value: `XMP XML (${xmpText.length} chars)`,
          category: 'other',
          sensitive: false,
          source: 'XMP',
          removable: true
        });
        return fields;
      }

      const descs = doc.getElementsByTagNameNS('*', 'Description');
      const seen = new Set();

      for (let i = 0; i < descs.length; i++) {
        const desc = descs[i];
        // Attributes
        for (let a = 0; a < desc.attributes.length; a++) {
          const attr = desc.attributes[a];
          if (isXmpStructuralAttr(attr.name)) continue;
          const val = (attr.value || '').trim();
          if (!val) continue;
          const id = `xmp:${attr.name}`;
          if (seen.has(id)) continue;
          seen.add(id);
          const meta = XMP_PROP_MAP[attr.name];
          const isProtected = !!(meta && meta.protected);
          fields.push({
            id,
            name: meta ? meta.name : `XMP ${attr.name}`,
            value: val,
            category: meta ? meta.category : 'other',
            sensitive: meta ? meta.sensitive : false,
            source: 'XMP',
            removable: !isProtected,
            provenanceProtected: isProtected
          });
        }
        // Child elements
        for (let c = 0; c < desc.children.length; c++) {
          const child = desc.children[c];
          const propName = child.tagName;
          const val = extractXmpTextValue(child);
          if (!val) continue;
          const id = `xmp:${propName}`;
          if (seen.has(id)) continue;
          seen.add(id);
          const meta = XMP_PROP_MAP[propName];
          const isProtected = !!(meta && meta.protected);
          fields.push({
            id,
            name: meta ? meta.name : `XMP ${propName}`,
            value: val,
            category: meta ? meta.category : 'other',
            sensitive: meta ? meta.sensitive : false,
            source: 'XMP',
            removable: !isProtected,
            provenanceProtected: isProtected
          });
        }
      }
    } catch (e) {
      fields.push({
        id: 'xmp:__raw__',
        name: 'Raw XMP Metadata Packet',
        value: `XMP Data (${xmpText.length} chars)`,
        category: 'other',
        sensitive: false,
        source: 'XMP',
        removable: true
      });
    }
    return fields;
  }

  function rebuildXmpWithoutFields(xmpText, removeIds) {
    if (!xmpText) return null;
    if (removeIds.has('xmp:__raw__')) return null;

    const parser = new DOMParser();
    const doc = parser.parseFromString(xmpText, 'application/xml');
    if (doc.querySelector('parsererror')) return xmpText;

    const descs = doc.getElementsByTagNameNS('*', 'Description');
    let remainingProps = 0;

    for (let i = 0; i < descs.length; i++) {
      const desc = descs[i];
      // Remove matching attributes
      const attrsToRemove = [];
      for (let a = 0; a < desc.attributes.length; a++) {
        const attr = desc.attributes[a];
        if (isXmpStructuralAttr(attr.name)) continue;
        if (removeIds.has(`xmp:${attr.name}`)) {
          attrsToRemove.push(attr.name);
        } else if ((attr.value || '').trim()) {
          remainingProps++;
        }
      }
      for (const name of attrsToRemove) desc.removeAttribute(name);

      // Remove matching child elements
      const childrenToRemove = [];
      for (let c = 0; c < desc.children.length; c++) {
        const child = desc.children[c];
        if (removeIds.has(`xmp:${child.tagName}`)) {
          childrenToRemove.push(child);
        } else if (extractXmpTextValue(child)) {
          remainingProps++;
        }
      }
      for (const child of childrenToRemove) desc.removeChild(child);
    }

    if (remainingProps === 0) return null;

    const serializer = new XMLSerializer();
    let serialized = serializer.serializeToString(doc);
    // Preserve xpacket wrapper if original had it
    const startMatch = xmpText.match(/^<\?xpacket\s+begin=[^>]*\?>\s*/);
    const endMatch = xmpText.match(/\s*<\?xpacket\s+end=[^>]*\?>\s*$/);
    if (startMatch && !serialized.startsWith('<?xpacket')) {
      serialized = startMatch[0] + serialized + (endMatch ? endMatch[0] : '');
    }
    return serialized;
  }

  // ── IPTC-IIM (Photoshop APP13 8BIM 0x0404) Parser & Editor ──────────────
  const IPTC_TAG_MAP = {
    '2:05':  { name: 'IPTC Object Name / Title',  category: 'description', sensitive: false },
    '2:25':  { name: 'IPTC Keywords',             category: 'description', sensitive: false },
    '2:55':  { name: 'IPTC Date Created',         category: 'datetime',    sensitive: false },
    '2:60':  { name: 'IPTC Time Created',         category: 'datetime',    sensitive: false },
    '2:65':  { name: 'IPTC Originating Program',  category: 'software',    sensitive: false },
    '2:70':  { name: 'IPTC Program Version',      category: 'software',    sensitive: false },
    '2:80':  { name: 'IPTC By-line (Author)',     category: 'author',      sensitive: true },
    '2:85':  { name: 'IPTC By-line Title',        category: 'author',      sensitive: true },
    '2:90':  { name: 'IPTC City',                 category: 'location',    sensitive: true },
    '2:92':  { name: 'IPTC Sub-location',         category: 'location',    sensitive: true },
    '2:95':  { name: 'IPTC Province / State',     category: 'location',    sensitive: true },
    '2:100': { name: 'IPTC Country Code',         category: 'location',    sensitive: true },
    '2:101': { name: 'IPTC Country Name',         category: 'location',    sensitive: true },
    '2:105': { name: 'IPTC Headline',             category: 'description', sensitive: false },
    '2:110': { name: 'IPTC Credit',               category: 'author',      sensitive: true },
    '2:115': { name: 'IPTC Source',               category: 'author',      sensitive: true },
    '2:116': { name: 'IPTC Copyright Notice',     category: 'author',      sensitive: true },
    '2:118': { name: 'IPTC Contact',              category: 'author',      sensitive: true },
    '2:120': { name: 'IPTC Caption / Abstract',   category: 'description', sensitive: false },
    '2:122': { name: 'IPTC Writer / Editor',      category: 'description', sensitive: true }
  };

  function parseApp13Resources(payload) {
    // Expects payload after 'Photoshop 3.0\0' (14 bytes)
    const resources = [];
    let pos = 14;
    while (pos + 12 <= payload.length) {
      if (!matchesAscii(payload, pos, '8BIM')) break;
      pos += 4;
      const resourceId = readU16(payload, pos, false);
      pos += 2;
      const nameLen = payload[pos];
      pos += 1;
      const nameBytes = payload.subarray(pos, pos + nameLen);
      pos += nameLen;
      if ((1 + nameLen) % 2 !== 0) pos += 1; // pad name to even
      if (pos + 4 > payload.length) break;
      const dataSize = readU32(payload, pos, false);
      pos += 4;
      if (pos + dataSize > payload.length) break;
      const data = payload.subarray(pos, pos + dataSize);
      pos += dataSize;
      if (dataSize % 2 !== 0) pos += 1; // pad data to even
      resources.push({ resourceId, nameBytes, data });
    }
    return resources;
  }

  function parseIptcDatasets(iptcBytes) {
    const datasets = [];
    let pos = 0;
    while (pos + 5 <= iptcBytes.length) {
      if (iptcBytes[pos] !== 0x1C) break;
      const record = iptcBytes[pos + 1];
      const dataset = iptcBytes[pos + 2];
      let size = readU16(iptcBytes, pos + 3, false);
      pos += 5;
      if (size & 0x8000) {
        // Extended dataset size
        const extBytes = size & 0x7FFF;
        if (extBytes > 4 || pos + extBytes > iptcBytes.length) break;
        size = 0;
        for (let i = 0; i < extBytes; i++) size = (size << 8) | iptcBytes[pos + i];
        pos += extBytes;
      }
      if (pos + size > iptcBytes.length) break;
      const raw = iptcBytes.subarray(pos, pos + size);
      pos += size;
      datasets.push({ record, dataset, raw });
    }
    return datasets;
  }

  function extractIptcFields(datasets) {
    const fields = [];
    const grouped = new Map();
    for (const ds of datasets) {
      if (ds.record === 1) continue; // Envelope/coding record
      const code = `${ds.record}:${String(ds.dataset).padStart(2, '0')}`;
      const text = textDecoderUtf8.decode(ds.raw).replace(/\0+$/, '').trim();
      if (!text) continue;
      if (!grouped.has(code)) grouped.set(code, []);
      grouped.get(code).push(text);
    }
    for (const [code, values] of grouped.entries()) {
      const meta = IPTC_TAG_MAP[code];
      fields.push({
        id: `iptc:${code}`,
        name: meta ? meta.name : `IPTC Dataset ${code}`,
        value: values.join(', '),
        category: meta ? meta.category : 'other',
        sensitive: meta ? meta.sensitive : false,
        source: 'IPTC',
        removable: true
      });
    }
    return fields;
  }

  function rebuildApp13WithoutFields(payload, removeIds) {
    const resources = parseApp13Resources(payload);
    const outResources = [];
    for (const res of resources) {
      if (res.resourceId === 0x0404) {
        const datasets = parseIptcDatasets(res.data);
        const kept = datasets.filter((ds) => {
          const code = `${ds.record}:${String(ds.dataset).padStart(2, '0')}`;
          return !removeIds.has(`iptc:${code}`);
        });
        const nonEnvelope = kept.filter((ds) => ds.record !== 1);
        if (nonEnvelope.length === 0) continue; // Drop 0x0404 entirely

        const chunks = [];
        for (const ds of kept) {
          const hdr = new Uint8Array(5);
          hdr[0] = 0x1C;
          hdr[1] = ds.record;
          hdr[2] = ds.dataset;
          writeU16(hdr, 3, ds.raw.length, false);
          chunks.push(hdr, ds.raw);
        }
        outResources.push({ resourceId: res.resourceId, nameBytes: res.nameBytes, data: concatUint8Arrays(chunks) });
      } else {
        outResources.push(res);
      }
    }

    if (outResources.length === 0) return null;

    const parts = [textEncoderUtf8.encode('Photoshop 3.0\0')];
    for (const res of outResources) {
      const hdr = new Uint8Array(7);
      hdr[0] = 0x38; hdr[1] = 0x42; hdr[2] = 0x49; hdr[3] = 0x4D; // 8BIM
      writeU16(hdr, 4, res.resourceId, false);
      hdr[6] = res.nameBytes.length;
      parts.push(hdr, res.nameBytes);
      if ((1 + res.nameBytes.length) % 2 !== 0) parts.push(new Uint8Array([0]));
      const sizeBuf = new Uint8Array(4);
      writeU32(sizeBuf, 0, res.data.length, false);
      parts.push(sizeBuf, res.data);
      if (res.data.length % 2 !== 0) parts.push(new Uint8Array([0]));
    }
    return concatUint8Arrays(parts);
  }

  // ── JPEG Segment Parser & Editor ────────────────────────────────────────
  function parseJpegSegments(bytes) {
    if (bytes.length < 4 || bytes[0] !== 0xFF || bytes[1] !== 0xD8) {
      throw new Error('Invalid JPEG file (missing SOI marker).');
    }
    const segments = [];
    let pos = 2;
    let width = 0;
    let height = 0;

    while (pos < bytes.length) {
      if (bytes[pos] !== 0xFF) {
        throw new Error('Malformed JPEG structure.');
      }
      while (pos < bytes.length && bytes[pos] === 0xFF) pos++;
      if (pos >= bytes.length) break;
      const marker = bytes[pos++];

      if (marker === 0xD9) { // EOI
        segments.push({ marker, data: new Uint8Array(0) });
        break;
      }
      if (marker === 0x00 || (marker >= 0xD0 && marker <= 0xD7)) {
        segments.push({ marker, data: new Uint8Array(0) });
        continue;
      }
      if (marker === 0xDA) { // SOS — rest of file until EOI is entropy-coded scan data
        const entropyData = bytes.subarray(pos);
        segments.push({ marker, data: entropyData, isSos: true });
        break;
      }

      if (pos + 2 > bytes.length) throw new Error('Truncated JPEG segment.');
      const segLen = (bytes[pos] << 8) | bytes[pos + 1];
      if (segLen < 2 || pos + segLen > bytes.length) throw new Error('Invalid JPEG segment length.');
      const data = bytes.subarray(pos + 2, pos + segLen);
      pos += segLen;

      // Extract dimensions from SOF markers (SOF0..SOF3, SOF5..SOF7, SOF9..SOF11, SOF13..SOF15)
      if (
        (marker >= 0xC0 && marker <= 0xC3) ||
        (marker >= 0xC5 && marker <= 0xC7) ||
        (marker >= 0xC9 && marker <= 0xCB) ||
        (marker >= 0xCD && marker <= 0xCF)
      ) {
        if (data.length >= 5) {
          height = (data[1] << 8) | data[2];
          width = (data[3] << 8) | data[4];
        }
      }

      segments.push({ marker, data });
    }

    return { segments, width, height };
  }

  function inspectJpeg(bytes) {
    const { segments, width, height } = parseJpegSegments(bytes);
    const fields = [];
    const comSeen = new Map();
    const c2paBuffers = [];
    const unverifiedNotes = [];

    for (const seg of segments) {
      if (seg.marker === 0xE1 && matchesAscii(seg.data, 0, 'Exif\0\0')) {
        const tiff = parseTiffStructure(seg.data.subarray(6));
        if (tiff) fields.push(...extractTiffFields(tiff));
      } else if (seg.marker === 0xE1 && matchesAscii(seg.data, 0, 'http://ns.adobe.com/xap/1.0/\0')) {
        const xmpText = textDecoderUtf8.decode(seg.data.subarray(29)).replace(/\0+$/, '');
        fields.push(...parseXmpFields(xmpText));
      } else if (seg.marker === 0xEB && matchesAscii(seg.data, 0, 'JP')) {
        // JPEG XT / JUMBF box (used by C2PA Content Credentials)
        c2paBuffers.push(seg.data);
      } else if (seg.marker === 0xED && matchesAscii(seg.data, 0, 'Photoshop 3.0\0')) {
        const resources = parseApp13Resources(seg.data);
        for (const res of resources) {
          if (res.resourceId === 0x0404) {
            fields.push(...extractIptcFields(parseIptcDatasets(res.data)));
          }
        }
      } else if (seg.marker === 0xFE) {
        const comment = textDecoderUtf8.decode(seg.data).replace(/\0+$/, '').trim();
        if (comment) {
          const occ = comSeen.get(comment) || 0;
          comSeen.set(comment, occ + 1);
          fields.push({
            id: occ === 0 ? `jpeg:COM:${comment}` : `jpeg:COM:${comment}#${occ}`,
            name: 'JPEG Comment',
            value: comment,
            category: 'description',
            sensitive: false,
            source: 'JPEG Comment',
            removable: true
          });
        }
      }
    }

    const c2paInfo = parseC2paFromBuffers(c2paBuffers, 'JPEG APP11 (JUMBF)');
    return { format: 'jpeg', mimeType: 'image/jpeg', width, height, fields, c2paInfo, unverifiedNotes };
  }

  function cleanJpeg(bytes, removeIds) {
    const { segments } = parseJpegSegments(bytes);
    const outParts = [new Uint8Array([0xFF, 0xD8])];
    const comSeen = new Map();

    for (const seg of segments) {
      if (seg.isSos) {
        outParts.push(new Uint8Array([0xFF, 0xDA]), seg.data);
        continue;
      }
      if (seg.marker === 0xD9) {
        outParts.push(new Uint8Array([0xFF, 0xD9]));
        continue;
      }

      let segData = seg.data;
      let keep = true;

      if (seg.marker === 0xE1 && matchesAscii(segData, 0, 'Exif\0\0')) {
        const tiff = parseTiffStructure(segData.subarray(6));
        if (tiff) {
          const rebuilt = rebuildTiffWithoutFields(tiff, removeIds);
          if (!rebuilt) {
            keep = false;
          } else {
            segData = concatUint8Arrays([textEncoderUtf8.encode('Exif\0\0'), rebuilt]);
          }
        }
      } else if (seg.marker === 0xE1 && matchesAscii(segData, 0, 'http://ns.adobe.com/xap/1.0/\0')) {
        const xmpText = textDecoderUtf8.decode(segData.subarray(29)).replace(/\0+$/, '');
        const rebuiltXmp = rebuildXmpWithoutFields(xmpText, removeIds);
        if (!rebuiltXmp) {
          keep = false;
        } else {
          segData = concatUint8Arrays([
            textEncoderUtf8.encode('http://ns.adobe.com/xap/1.0/\0'),
            textEncoderUtf8.encode(rebuiltXmp)
          ]);
        }
      } else if (seg.marker === 0xED && matchesAscii(segData, 0, 'Photoshop 3.0\0')) {
        const rebuiltApp13 = rebuildApp13WithoutFields(segData, removeIds);
        if (!rebuiltApp13) {
          keep = false;
        } else {
          segData = rebuiltApp13;
        }
      } else if (seg.marker === 0xFE) {
        const comment = textDecoderUtf8.decode(segData).replace(/\0+$/, '').trim();
        if (comment) {
          const occ = comSeen.get(comment) || 0;
          comSeen.set(comment, occ + 1);
          const id = occ === 0 ? `jpeg:COM:${comment}` : `jpeg:COM:${comment}#${occ}`;
          if (removeIds.has(id)) keep = false;
        }
      }

      if (keep) {
        const hdr = new Uint8Array(4);
        hdr[0] = 0xFF;
        hdr[1] = seg.marker;
        writeU16(hdr, 2, segData.length + 2, false);
        outParts.push(hdr, segData);
      }
    }

    return concatUint8Arrays(outParts);
  }

  // ── PNG Chunk Parser & Editor ───────────────────────────────────────────
  const PNG_TEXT_KEY_MAP = {
    'Author':        { name: 'PNG Author',        category: 'author',      sensitive: true },
    'Copyright':     { name: 'PNG Copyright',     category: 'author',      sensitive: true },
    'Description':   { name: 'PNG Description',   category: 'description', sensitive: false },
    'Comment':       { name: 'PNG Comment',       category: 'description', sensitive: false },
    'Title':         { name: 'PNG Title',         category: 'description', sensitive: false },
    'Software':      { name: 'PNG Software',      category: 'software',    sensitive: false },
    'Creation Time': { name: 'PNG Creation Time', category: 'datetime',    sensitive: false },
    'Source':        { name: 'PNG Source',        category: 'device',      sensitive: false },
    'Disclaimer':    { name: 'PNG Disclaimer',    category: 'other',       sensitive: false },
    'Warning':       { name: 'PNG Warning',       category: 'other',       sensitive: false }
  };

  function parsePngChunks(bytes) {
    if (detectFormat(bytes) !== 'png') {
      throw new Error('Invalid PNG file.');
    }
    const chunks = [];
    let pos = 8;
    let width = 0;
    let height = 0;

    while (pos + 12 <= bytes.length) {
      const len = readU32(bytes, pos, false);
      const type = textDecoderLatin1.decode(bytes.subarray(pos + 4, pos + 8));
      if (pos + 12 + len > bytes.length) throw new Error('Truncated PNG chunk.');
      const data = bytes.subarray(pos + 8, pos + 8 + len);
      const crc = readU32(bytes, pos + 8 + len, false);
      pos += 12 + len;

      if (type === 'IHDR' && data.length >= 8) {
        width = readU32(data, 0, false);
        height = readU32(data, 4, false);
      }
      chunks.push({ type, data, crc });
      if (type === 'IEND') break;
    }
    return { chunks, width, height };
  }

  function parsePngTextChunk(type, data) {
    let nul = data.indexOf(0);
    if (nul < 0) return null;
    const keyword = textDecoderLatin1.decode(data.subarray(0, nul));
    if (type === 'tEXt') {
      return { keyword, value: textDecoderLatin1.decode(data.subarray(nul + 1)), isXmp: false };
    }
    if (type === 'zTXt') {
      return { keyword, value: `[Compressed text (${data.length - nul - 2} bytes)]`, isXmp: false };
    }
    if (type === 'iTXt') {
      let p = nul + 1;
      if (p + 2 > data.length) return { keyword, value: '', isXmp: false };
      const compFlag = data[p];
      p += 2; // compFlag + compMethod
      const langEnd = data.indexOf(0, p);
      if (langEnd < 0) return { keyword, value: '', isXmp: false };
      p = langEnd + 1;
      const transEnd = data.indexOf(0, p);
      if (transEnd < 0) return { keyword, value: '', isXmp: false };
      p = transEnd + 1;
      const textBytes = data.subarray(p);
      if (compFlag === 0) {
        const val = textDecoderUtf8.decode(textBytes);
        return { keyword, value: val, isXmp: keyword === 'XML:com.adobe.xmp', headerPrefix: data.subarray(0, p) };
      }
      return { keyword, value: `[Compressed iTXt (${textBytes.length} bytes)]`, isXmp: false };
    }
    return null;
  }

  function inspectPng(bytes) {
    const { chunks, width, height } = parsePngChunks(bytes);
    const fields = [];
    const keySeen = new Map();
    const c2paBuffers = [];
    const unverifiedNotes = [];
    const AI_PNG_KEYS = new Set(['parameters', 'prompt', 'workflow', 'Dream', 'sd-metadata', 'Generation_data']);

    for (const chunk of chunks) {
      if (chunk.type === 'eXIf') {
        const tiff = parseTiffStructure(chunk.data);
        if (tiff) fields.push(...extractTiffFields(tiff));
      } else if (chunk.type === 'caBX') {
        c2paBuffers.push(chunk.data);
      } else if (chunk.type === 'tIME' && chunk.data.length === 7) {
        const yr = (chunk.data[0] << 8) | chunk.data[1];
        const mo = String(chunk.data[2]).padStart(2, '0');
        const dy = String(chunk.data[3]).padStart(2, '0');
        const hr = String(chunk.data[4]).padStart(2, '0');
        const mn = String(chunk.data[5]).padStart(2, '0');
        const sc = String(chunk.data[6]).padStart(2, '0');
        fields.push({
          id: 'png:tIME',
          name: 'PNG Modification Time (tIME)',
          value: `${yr}-${mo}-${dy} ${hr}:${mn}:${sc} UTC`,
          category: 'datetime',
          sensitive: false,
          source: 'PNG Chunk',
          removable: true
        });
      } else if (chunk.type === 'tEXt' || chunk.type === 'zTXt' || chunk.type === 'iTXt') {
        if (chunk.type === 'zTXt') {
          unverifiedNotes.push('Compressed PNG zTXt chunk content cannot be inspected inline without zlib decompression.');
        }
        const parsed = parsePngTextChunk(chunk.type, chunk.data);
        if (parsed) {
          if (parsed.isXmp) {
            fields.push(...parseXmpFields(parsed.value));
          } else {
            const baseKey = `png:${chunk.type}:${parsed.keyword}`;
            const occ = keySeen.get(baseKey) || 0;
            keySeen.set(baseKey, occ + 1);
            const meta = PNG_TEXT_KEY_MAP[parsed.keyword];
            const isAiKey = AI_PNG_KEYS.has(parsed.keyword);
            fields.push({
              id: occ === 0 ? baseKey : `${baseKey}#${occ}`,
              name: meta ? meta.name : (isAiKey ? `AI Generation (${parsed.keyword})` : `PNG ${chunk.type} (${parsed.keyword})`),
              value: parsed.value || '(empty)',
              category: meta ? meta.category : 'other',
              sensitive: meta ? meta.sensitive : false,
              source: 'PNG Chunk',
              removable: !isAiKey,
              provenanceProtected: isAiKey
            });
          }
        }
      }
    }

    const c2paInfo = parseC2paFromBuffers(c2paBuffers, 'PNG caBX (JUMBF)');
    return { format: 'png', mimeType: 'image/png', width, height, fields, c2paInfo, unverifiedNotes };
  }

  function buildPngChunk(type, data) {
    const typeBytes = textEncoderUtf8.encode(type);
    const body = concatUint8Arrays([typeBytes, data]);
    const crc = crc32(body);
    const out = new Uint8Array(12 + data.length);
    writeU32(out, 0, data.length, false);
    out.set(body, 4);
    writeU32(out, 8 + data.length, crc, false);
    return out;
  }

  function cleanPng(bytes, removeIds) {
    const { chunks } = parsePngChunks(bytes);
    const sig = new Uint8Array([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
    const parts = [sig];
    const keySeen = new Map();

    for (const chunk of chunks) {
      let keep = true;
      let newData = chunk.data;

      if (chunk.type === 'eXIf') {
        const tiff = parseTiffStructure(chunk.data);
        if (tiff) {
          const rebuilt = rebuildTiffWithoutFields(tiff, removeIds);
          if (!rebuilt) keep = false;
          else newData = rebuilt;
        }
      } else if (chunk.type === 'tIME') {
        if (removeIds.has('png:tIME')) keep = false;
      } else if (chunk.type === 'tEXt' || chunk.type === 'zTXt' || chunk.type === 'iTXt') {
        const parsed = parsePngTextChunk(chunk.type, chunk.data);
        if (parsed) {
          if (parsed.isXmp) {
            const rebuiltXmp = rebuildXmpWithoutFields(parsed.value, removeIds);
            if (!rebuiltXmp) keep = false;
            else newData = concatUint8Arrays([parsed.headerPrefix, textEncoderUtf8.encode(rebuiltXmp)]);
          } else {
            const baseKey = `png:${chunk.type}:${parsed.keyword}`;
            const occ = keySeen.get(baseKey) || 0;
            keySeen.set(baseKey, occ + 1);
            const id = occ === 0 ? baseKey : `${baseKey}#${occ}`;
            if (removeIds.has(id)) keep = false;
          }
        }
      }

      if (keep) {
        parts.push(buildPngChunk(chunk.type, newData));
      }
    }

    return concatUint8Arrays(parts);
  }

  // ── WebP RIFF Parser & Editor ───────────────────────────────────────────
  function parseWebpChunks(bytes) {
    if (detectFormat(bytes) !== 'webp') {
      throw new Error('Invalid WebP file.');
    }
    const chunks = [];
    let pos = 12;
    let width = 0;
    let height = 0;

    while (pos + 8 <= bytes.length) {
      const fourCC = textDecoderLatin1.decode(bytes.subarray(pos, pos + 4));
      const size = readU32(bytes, pos + 4, true);
      if (pos + 8 + size > bytes.length) throw new Error('Truncated WebP chunk.');
      const data = bytes.subarray(pos + 8, pos + 8 + size);
      pos += 8 + size + (size % 2); // RIFF chunks are padded to even length

      if (fourCC === 'VP8X' && data.length >= 10) {
        width = 1 + (data[4] | (data[5] << 8) | (data[6] << 16));
        height = 1 + (data[7] | (data[8] << 8) | (data[9] << 16));
      } else if (fourCC === 'VP8 ' && data.length >= 10 && width === 0) {
        if (data[3] === 0x9D && data[4] === 0x01 && data[5] === 0x2A) {
          width = (data[6] | (data[7] << 8)) & 0x3FFF;
          height = (data[8] | (data[9] << 8)) & 0x3FFF;
        }
      } else if (fourCC === 'VP8L' && data.length >= 5 && width === 0) {
        if (data[0] === 0x2F) {
          const bits = readU32(data, 1, true);
          width = (bits & 0x3FFF) + 1;
          height = ((bits >> 14) & 0x3FFF) + 1;
        }
      }

      chunks.push({ fourCC, data });
    }
    return { chunks, width, height };
  }

  function extractWebpExifPayload(data) {
    const hasPrefix = matchesAscii(data, 0, 'Exif\0\0');
    return {
      hasPrefix,
      tiffBytes: hasPrefix ? data.subarray(6) : data
    };
  }

  function inspectWebp(bytes) {
    const { chunks, width, height } = parseWebpChunks(bytes);
    const fields = [];
    const c2paBuffers = [];
    const unverifiedNotes = [];

    for (const chunk of chunks) {
      if (chunk.fourCC === 'EXIF') {
        const { tiffBytes } = extractWebpExifPayload(chunk.data);
        const tiff = parseTiffStructure(tiffBytes);
        if (tiff) fields.push(...extractTiffFields(tiff));
      } else if (chunk.fourCC === 'XMP ') {
        const xmpText = textDecoderUtf8.decode(chunk.data).replace(/\0+$/, '');
        fields.push(...parseXmpFields(xmpText));
      } else if (chunk.fourCC === 'C2PA' || chunk.fourCC === 'JUMB') {
        c2paBuffers.push(chunk.data);
      }
    }

    const c2paInfo = parseC2paFromBuffers(c2paBuffers, 'WebP C2PA/JUMBF');
    return { format: 'webp', mimeType: 'image/webp', width, height, fields, c2paInfo, unverifiedNotes };
  }

  function cleanWebp(bytes, removeIds) {
    const { chunks } = parseWebpChunks(bytes);
    const outChunks = [];
    let hasExif = false;
    let hasXmp = false;

    for (const chunk of chunks) {
      if (chunk.fourCC === 'EXIF') {
        const { hasPrefix, tiffBytes } = extractWebpExifPayload(chunk.data);
        const tiff = parseTiffStructure(tiffBytes);
        if (tiff) {
          const rebuilt = rebuildTiffWithoutFields(tiff, removeIds);
          if (rebuilt) {
            hasExif = true;
            const payload = hasPrefix
              ? concatUint8Arrays([textEncoderUtf8.encode('Exif\0\0'), rebuilt])
              : rebuilt;
            outChunks.push({ fourCC: 'EXIF', data: payload });
          }
        } else {
          hasExif = true;
          outChunks.push(chunk);
        }
      } else if (chunk.fourCC === 'XMP ') {
        const xmpText = textDecoderUtf8.decode(chunk.data).replace(/\0+$/, '');
        const rebuiltXmp = rebuildXmpWithoutFields(xmpText, removeIds);
        if (rebuiltXmp) {
          hasXmp = true;
          outChunks.push({ fourCC: 'XMP ', data: textEncoderUtf8.encode(rebuiltXmp) });
        }
      } else {
        outChunks.push({ fourCC: chunk.fourCC, data: new Uint8Array(chunk.data) });
      }
    }

    // Update VP8X flags if present
    for (const chunk of outChunks) {
      if (chunk.fourCC === 'VP8X' && chunk.data.length >= 1) {
        if (!hasExif) chunk.data[0] &= ~0x08;
        if (!hasXmp) chunk.data[0] &= ~0x04;
      }
    }

    const bodyParts = [textEncoderUtf8.encode('WEBP')];
    for (const chunk of outChunks) {
      const hdr = new Uint8Array(8);
      hdr.set(textEncoderUtf8.encode(chunk.fourCC).slice(0, 4), 0);
      writeU32(hdr, 4, chunk.data.length, true);
      bodyParts.push(hdr, chunk.data);
      if (chunk.data.length % 2 !== 0) bodyParts.push(new Uint8Array([0]));
    }

    const body = concatUint8Arrays(bodyParts);
    const riffHdr = new Uint8Array(8);
    riffHdr[0] = 0x52; riffHdr[1] = 0x49; riffHdr[2] = 0x46; riffHdr[3] = 0x46; // RIFF
    writeU32(riffHdr, 4, body.length, true);
    return concatUint8Arrays([riffHdr, body]);
  }

  // ── C2PA / JUMBF & AI Provenance Analysis ─────────────────────────────
  function extractPrintableStrings(bytes) {
    const out = [];
    let cur = [];
    for (let i = 0; i < bytes.length; i++) {
      const b = bytes[i];
      if ((b >= 0x20 && b <= 0x7E) || b === 0x09) {
        cur.push(String.fromCharCode(b));
      } else {
        if (cur.length >= 4) out.push(cur.join(''));
        cur = [];
      }
    }
    if (cur.length >= 4) out.push(cur.join(''));
    return out.join('\n');
  }

  function parseC2paFromBuffers(buffers, containerLabel) {
    if (!buffers || buffers.length === 0) {
      return {
        present: false,
        container: null,
        claimGenerators: [],
        actions: [],
        digitalSourceTypes: [],
        signatureStatus: 'not_present'
      };
    }

    const combined = concatUint8Arrays(buffers);
    const text = extractPrintableStrings(combined);
    const hasC2paSignature = /c2pa|jumb|c2ma|c2cs|c2as|urn:c2pa/i.test(text);

    if (!hasC2paSignature) {
      return {
        present: false,
        container: null,
        claimGenerators: [],
        actions: [],
        digitalSourceTypes: [],
        signatureStatus: 'not_present'
      };
    }

    const claimGenerators = new Set();
    const actions = new Set();
    const digitalSourceTypes = new Set();

    // Extract claim_generator / softwareAgent / known AI & editor generators
    const genMatches = text.match(/(?:claim_generator|softwareAgent|claim_generator_info)[^\n]{0,120}/gi) || [];
    for (const m of genMatches) {
      const cleaned = m.replace(/[^\x20-\x7E]/g, ' ').trim();
      if (cleaned.length > 3) claimGenerators.add(cleaned.slice(0, 120));
    }

    const knownAgents = [
      'ChatGPT', 'DALL-E', 'DALL·E', 'OpenAI', 'Adobe Firefly', 'Adobe Photoshop',
      'Adobe Lightroom', 'Google Imagen', 'Midjourney', 'Stable Diffusion',
      'ComfyUI', 'Bing Image Creator', 'Microsoft Designer', 'Leica', 'Sony', 'Nikon', 'Canon'
    ];
    for (const agent of knownAgents) {
      if (text.toLowerCase().includes(agent.toLowerCase())) {
        claimGenerators.add(agent);
      }
    }

    const actionMatches = text.match(/c2pa\.[a-z0-9_.-]+/gi) || [];
    for (const a of actionMatches) actions.add(a);

    const dstMatches = text.match(/(?:trainedAlgorithmicMedia|compositeWithTrainedAlgorithmicMedia|algorithmicMedia|digitalCapture|negativeFilm|positiveFilm|compositeCapture)/gi) || [];
    for (const d of dstMatches) digitalSourceTypes.add(d);

    return {
      present: true,
      container: containerLabel,
      claimGenerators: Array.from(claimGenerators),
      actions: Array.from(actions),
      digitalSourceTypes: Array.from(digitalSourceTypes),
      signatureStatus: 'not_verified_locally'
    };
  }

  function buildProvenanceReport(fields, c2paInfo, baseUnverifiedNotes) {
    const aiIndicators = [];
    const editingSoftware = [];
    const provenanceHistory = [];
    const unverifiedNotes = Array.from(new Set(baseUnverifiedNotes || []));

    let hasExplicitAiGenerated = false;
    let hasAiAssisted = false;

    // 1. Check C2PA Digital Source Types & Claim Generators
    if (c2paInfo && c2paInfo.present) {
      provenanceHistory.push({
        source: 'C2PA Content Credentials',
        detail: `Manifest container detected (${c2paInfo.container})`
      });
      for (const dst of c2paInfo.digitalSourceTypes) {
        const low = dst.toLowerCase();
        if (low === 'trainedalgorithmicmedia' || low === 'algorithmicmedia') {
          hasExplicitAiGenerated = true;
          aiIndicators.push({
            source: 'C2PA Content Credentials',
            field: 'digitalSourceType',
            value: dst,
            kind: 'AI-Generated Declaration'
          });
        } else if (low === 'compositewithtrainedalgorithmicmedia') {
          hasAiAssisted = true;
          aiIndicators.push({
            source: 'C2PA Content Credentials',
            field: 'digitalSourceType',
            value: dst,
            kind: 'AI-Assisted / Composite Declaration'
          });
        } else {
          provenanceHistory.push({
            source: 'C2PA Digital Source Type',
            detail: dst
          });
        }
      }
      for (const act of c2paInfo.actions) {
        provenanceHistory.push({ source: 'C2PA Action', detail: act });
      }
      if (c2paInfo.claimGenerators.length > 0) {
        provenanceHistory.push({
          source: 'C2PA Claim Generator(s)',
          detail: c2paInfo.claimGenerators.join(', ')
        });
      }
      unverifiedNotes.push(
        'C2PA cryptographic COSE signature and certificate trust-chain verification cannot be performed offline without a trust list.'
      );
    }

    // 2. Inspect EXIF, XMP, IPTC, PNG text fields
    const EXPLICIT_GEN_AI_REGEX = /\b(stable\s*diffusion|midjourney|dall-?e|adobe\s*firefly|comfyui|automatic1111|invokeai|novelai|google\s*imagen|trainedalgorithmicmedia|ai[- ]generated|generated\s+by\s+ai)\b/i;

    for (const f of fields) {
      const val = String(f.value || '');
      const lowVal = val.toLowerCase();

      // IPTC Digital Source Type in XMP
      if (f.id === 'xmp:Iptc4xmpExt:DigitalSourceType' || f.id === 'xmp:iptcExt:DigitalSourceType') {
        if (lowVal.includes('compositewithtrainedalgorithmicmedia')) {
          hasAiAssisted = true;
          aiIndicators.push({
            source: f.source,
            field: f.name,
            value: val,
            kind: 'AI-Assisted / Composite Declaration'
          });
        } else if (lowVal.includes('trainedalgorithmicmedia') || lowVal.includes('algorithmicmedia')) {
          hasExplicitAiGenerated = true;
          aiIndicators.push({
            source: f.source,
            field: f.name,
            value: val,
            kind: 'AI-Generated Declaration'
          });
        } else {
          provenanceHistory.push({ source: f.source, detail: `${f.name}: ${val}` });
        }
        continue;
      }

      // Explicit AI PNG parameter chunks
      if (f.id.startsWith('png:tEXt:parameters') || f.id.startsWith('png:tEXt:prompt') ||
          f.id.startsWith('png:tEXt:workflow') || f.id.startsWith('png:iTXt:parameters') ||
          f.id.startsWith('png:iTXt:prompt') || f.id.startsWith('png:iTXt:workflow') ||
          f.id.startsWith('png:tEXt:Dream') || f.id.startsWith('png:tEXt:sd-metadata') ||
          f.id.startsWith('png:tEXt:Generation_data')) {
        hasExplicitAiGenerated = true;
        aiIndicators.push({
          source: f.source,
          field: f.name,
          value: val.length > 140 ? val.slice(0, 140) + '…' : val,
          kind: 'Generative AI Parameters'
        });
        continue;
      }

      // Software / Editing application fields (keep separate from AI unless explicit AI signature)
      if (f.category === 'software') {
        editingSoftware.push({ source: f.source, name: f.name, value: val });
        if (EXPLICIT_GEN_AI_REGEX.test(val)) {
          hasExplicitAiGenerated = true;
          aiIndicators.push({
            source: f.source,
            field: f.name,
            value: val,
            kind: 'Generative AI Software'
          });
        }
        continue;
      }

      // Provenance history fields
      if (f.id === 'xmp:xmpMM:History' || f.id === 'xmp:xmpMM:DocumentID' ||
          f.id === 'xmp:xmpMM:InstanceID' || f.id === 'xmp:xmpMM:OriginalDocumentID' ||
          f.id === 'xmp:dcterms:provenance') {
        provenanceHistory.push({ source: f.source, detail: `${f.name}: ${val}` });
        if (EXPLICIT_GEN_AI_REGEX.test(val)) {
          hasAiAssisted = true;
          aiIndicators.push({
            source: f.source,
            field: f.name,
            value: val,
            kind: 'AI-Related Provenance History'
          });
        }
        continue;
      }

      // Other explicit AI text in description/comment fields
      if ((f.category === 'description' || f.category === 'other') && EXPLICIT_GEN_AI_REGEX.test(val)) {
        hasExplicitAiGenerated = true;
        aiIndicators.push({
          source: f.source,
          field: f.name,
          value: val.length > 140 ? val.slice(0, 140) + '…' : val,
          kind: 'Explicit AI Metadata'
        });
      }

      if (f.id === 'exif:Exif:0x927C') {
        unverifiedNotes.push('Camera MakerNote contains proprietary binary data that is not decoded into vendor sub-tags.');
      }
    }

    let aiStatus = 'none_detected';
    let aiSummary = 'No explicit AI-related metadata or AI-origin declarations were found in this file. Note: Absence of AI metadata does not prove an image is not AI-generated.';
    if (hasExplicitAiGenerated) {
      aiStatus = 'explicit_ai';
      aiSummary = 'Explicit AI-generated metadata or generative AI parameters were detected in this image.';
    } else if (hasAiAssisted) {
      aiStatus = 'ai_assisted';
      aiSummary = 'AI-assisted editing or composite AI provenance metadata was detected in this image.';
    }

    return {
      aiStatus,
      aiSummary,
      aiIndicators,
      c2pa: c2paInfo || {
        present: false,
        container: null,
        claimGenerators: [],
        actions: [],
        digitalSourceTypes: [],
        signatureStatus: 'not_present'
      },
      editingSoftware,
      provenanceHistory,
      unverifiedNotes
    };
  }

  // ── Public API ──────────────────────────────────────────────────────────
  function inspectMetadata(arrayBuffer) {
    const bytes = arrayBuffer instanceof Uint8Array ? arrayBuffer : new Uint8Array(arrayBuffer);
    const format = detectFormat(bytes);
    if (!format) {
      throw new Error('Unsupported or malformed image format. Selective lossless metadata editing supports JPEG, PNG, and WebP.');
    }

    let result;
    if (format === 'jpeg') result = inspectJpeg(bytes);
    else if (format === 'png') result = inspectPng(bytes);
    else result = inspectWebp(bytes);

    // Group into detected-only categories
    const categoryMap = new Map();
    for (const field of result.fields) {
      if (!categoryMap.has(field.category)) {
        const def = CATEGORIES[field.category] || CATEGORIES.other;
        categoryMap.set(field.category, { ...def, fields: [] });
      }
      categoryMap.get(field.category).fields.push(field);
    }

    const categories = Array.from(categoryMap.values()).sort((a, b) => a.order - b.order);
    const provenanceReport = buildProvenanceReport(result.fields, result.c2paInfo, result.unverifiedNotes);

    return {
      format: result.format,
      mimeType: result.mimeType,
      width: result.width,
      height: result.height,
      byteLength: bytes.length,
      fields: result.fields,
      categories,
      provenanceReport
    };
  }

  function removeMetadata(arrayBuffer, selectedFieldIds) {
    const bytes = arrayBuffer instanceof Uint8Array ? arrayBuffer : new Uint8Array(arrayBuffer);
    const before = inspectMetadata(bytes);
    // Protect provenance/AI-origin declarations from silent removal
    const protectedIds = new Set(before.fields.filter((f) => f.provenanceProtected || !f.removable).map((f) => f.id));
    const removeSet = new Set((selectedFieldIds || []).filter((id) => !protectedIds.has(id)));

    let cleanedBytes;
    if (before.format === 'jpeg') cleanedBytes = cleanJpeg(bytes, removeSet);
    else if (before.format === 'png') cleanedBytes = cleanPng(bytes, removeSet);
    else cleanedBytes = cleanWebp(bytes, removeSet);

    // Mandatory post-processing verification
    const after = inspectMetadata(cleanedBytes);
    const afterIds = new Set(after.fields.map((f) => f.id));
    const beforeIds = new Set(before.fields.map((f) => f.id));

    const removedFields = before.fields.filter((f) => removeSet.has(f.id) && !afterIds.has(f.id));
    const failedToRemove = before.fields.filter((f) => removeSet.has(f.id) && afterIds.has(f.id));
    const preservedFields = after.fields.filter((f) => !removeSet.has(f.id) && beforeIds.has(f.id));
    const unexpectedlyRemoved = before.fields.filter((f) => !removeSet.has(f.id) && !afterIds.has(f.id));

    const dimensionsUnchanged = before.width === after.width && before.height === after.height;
    const formatPreserved = before.format === after.format;
    const verified =
      failedToRemove.length === 0 &&
      unexpectedlyRemoved.length === 0 &&
      dimensionsUnchanged &&
      formatPreserved;

    return {
      cleanedBytes,
      mimeType: before.mimeType,
      format: before.format,
      before,
      after,
      verification: {
        verified,
        dimensionsUnchanged,
        formatPreserved,
        removedFields,
        failedToRemove,
        preservedFields,
        unexpectedlyRemoved
      }
    };
  }

  global.ExifMetadataCleaner = {
    CATEGORIES,
    detectFormat,
    inspectMetadata,
    removeMetadata
  };
})(typeof window !== 'undefined' ? window : globalThis);
