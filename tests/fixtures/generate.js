const fs = require('node:fs');
const path = require('node:path');

const FIXTURES_DIR = __dirname;

function writeUint16(data, offset, value) {
  data.writeUInt16BE(value & 0xffff, offset);
}

function writeInt16(data, offset, value) {
  data.writeInt16BE(value, offset);
}

function writeUint32(data, offset, value) {
  data.writeUInt32BE(value >>> 0, offset);
}

function encodeUtf16be(str) {
  const buf = Buffer.alloc(str.length * 2);
  for (let i = 0; i < str.length; i++) {
    buf.writeUInt16BE(str.charCodeAt(i), i * 2);
  }
  return buf;
}

function makeMinimalTtf(familyName, styleName, postScriptName, weight, isItalic) {
  const numGlyphs = 1;
  const unitsPerEm = 1024;

  // head table
  const headTable = Buffer.alloc(54);
  writeUint32(headTable, 0, 0x00010000);
  writeUint32(headTable, 4, 0x00010000);
  writeUint32(headTable, 8, 0);
  writeUint32(headTable, 12, 0x5f0f3cf5);
  writeUint16(headTable, 16, 0x0003);
  writeUint16(headTable, 18, unitsPerEm);
  writeInt16(headTable, 28, -512);
  writeInt16(headTable, 30, -512);
  writeInt16(headTable, 32, 512);
  writeInt16(headTable, 34, 512);
  const macStyle = (weight >= 700 ? 1 : 0) | (isItalic ? 2 : 0);
  writeUint16(headTable, 36, macStyle);
  writeUint16(headTable, 38, 12);
  writeInt16(headTable, 40, 2);

  // hhea table
  const hheaTable = Buffer.alloc(36);
  writeUint32(hheaTable, 0, 0x00010000);
  writeInt16(hheaTable, 4, 800);
  writeInt16(hheaTable, 6, -200);
  writeUint16(hheaTable, 10, 1024);
  writeInt16(hheaTable, 18, 1);
  writeUint16(hheaTable, 34, numGlyphs);

  // maxp table
  const maxpTable = Buffer.alloc(6);
  writeUint32(maxpTable, 0, 0x00010000);
  writeUint16(maxpTable, 4, numGlyphs);

  // hmtx table
  const hmtxTable = Buffer.alloc(4);
  writeUint16(hmtxTable, 0, 600);
  writeInt16(hmtxTable, 2, 0);

  // cmap table (format 0)
  const cmapData = Buffer.alloc(262);
  writeUint16(cmapData, 0, 0);
  writeUint16(cmapData, 2, 262);
  writeUint16(cmapData, 4, 0);
  const cmapTable = Buffer.alloc(12 + cmapData.length);
  writeUint16(cmapTable, 0, 0);
  writeUint16(cmapTable, 2, 1);
  writeUint16(cmapTable, 4, 3);
  writeUint16(cmapTable, 6, 1);
  writeUint32(cmapTable, 8, 12);
  cmapData.copy(cmapTable, 12);

  // name table (Windows Unicode BMP platform=3, encoding=1, lang=0x0409)
  const nameEntries = [
    [1, familyName],
    [2, styleName],
    [3, `${familyName} ${styleName}`],
    [4, `${familyName} ${styleName}`],
    [6, postScriptName],
    [8, 'Fontastic Test Foundry'],
    [13, 'SIL Open Font License 1.1'],
    [16, familyName],
    [17, styleName],
  ];

  const encodedChunks = [];
  const records = [];
  let stringLen = 0;

  for (const [nameID, text] of nameEntries) {
    const encoded = encodeUtf16be(text);
    records.push({ nameID, offset: stringLen, length: encoded.length });
    encodedChunks.push(encoded);
    stringLen += encoded.length;
  }

  const headerAndRecordsSize = 6 + records.length * 12;
  const nameTable = Buffer.alloc(headerAndRecordsSize + stringLen);
  writeUint16(nameTable, 0, 0); // format
  writeUint16(nameTable, 2, records.length); // count
  writeUint16(nameTable, 4, headerAndRecordsSize); // stringOffset

  records.forEach((rec, idx) => {
    const off = 6 + idx * 12;
    writeUint16(nameTable, off, 3); // platformID = Windows
    writeUint16(nameTable, off + 2, 1); // encodingID = Unicode BMP
    writeUint16(nameTable, off + 4, 0x0409); // languageID = en-US
    writeUint16(nameTable, off + 6, rec.nameID);
    writeUint16(nameTable, off + 8, rec.length);
    writeUint16(nameTable, off + 10, rec.offset);
  });
  Buffer.concat(encodedChunks).copy(nameTable, headerAndRecordsSize);

  // OS/2 table (version 1)
  const os2Table = Buffer.alloc(78);
  writeUint16(os2Table, 0, 1);
  writeInt16(os2Table, 2, 600);
  writeUint16(os2Table, 4, weight); // usWeightClass
  writeUint16(os2Table, 6, 5); // usWidthClass = Medium
  let fsSelection = 0;
  if (isItalic) fsSelection |= 0x0001;
  if (weight >= 700) fsSelection |= 0x0020;
  if (!isItalic && weight === 400) fsSelection |= 0x0040;
  writeUint16(os2Table, 62, fsSelection);

  // post table (version 3.0)
  const postTable = Buffer.alloc(32);
  writeUint32(postTable, 0, 0x00030000);
  if (isItalic) {
    writeInt16(postTable, 4, -12);
  }

  // glyf & loca minimal tables so Windows GDI AddFontResourceExW accepts the TTF!
  const glyfTable = Buffer.from([0, 0, 0, 0]);
  const locaTable = Buffer.alloc(4); // indexToLocFormat=0 => short offsets (numGlyphs+1)*2 = 4 bytes

  const tables = [
    { tag: 'OS/2', data: os2Table },
    { tag: 'cmap', data: cmapTable },
    { tag: 'glyf', data: glyfTable },
    { tag: 'head', data: headTable },
    { tag: 'hhea', data: hheaTable },
    { tag: 'hmtx', data: hmtxTable },
    { tag: 'loca', data: locaTable },
    { tag: 'maxp', data: maxpTable },
    { tag: 'name', data: nameTable },
    { tag: 'post', data: postTable },
  ];

  const numTables = tables.length;
  let power = 1;
  let exp = 0;
  while (power * 2 <= numTables) {
    power *= 2;
    exp++;
  }
  const searchRange = power * 16;
  const entrySelector = exp;
  const rangeShift = numTables * 16 - searchRange;

  const headerSize = 12;
  const dirSize = numTables * 16;
  const paddedTableSizes = tables.reduce((sum, t) => sum + Math.ceil(t.data.length / 4) * 4, 0);
  const ttf = Buffer.alloc(headerSize + dirSize + paddedTableSizes);

  writeUint32(ttf, 0, 0x00010000);
  writeUint16(ttf, 4, numTables);
  writeUint16(ttf, 6, searchRange);
  writeUint16(ttf, 8, entrySelector);
  writeUint16(ttf, 10, rangeShift);

  let dataOffset = headerSize + dirSize;
  let dirOffset = headerSize;

  for (const table of tables) {
    ttf.write(table.tag, dirOffset, 'ascii');
    const paddedLen = Math.ceil(table.data.length / 4) * 4;
    let checksum = 0;
    for (let i = 0; i < paddedLen; i += 4) {
      let chunk = 0;
      for (let b = 0; b < 4; b++) {
        chunk = (chunk << 8) | (i + b < table.data.length ? table.data[i + b] : 0);
      }
      checksum = (checksum + chunk) >>> 0;
    }
    writeUint32(ttf, dirOffset + 4, checksum);
    writeUint32(ttf, dirOffset + 8, dataOffset);
    writeUint32(ttf, dirOffset + 12, table.data.length);

    table.data.copy(ttf, dataOffset);
    dataOffset += paddedLen;
    dirOffset += 16;
  }

  return ttf;
}

function main() {
  if (!fs.existsSync(FIXTURES_DIR)) {
    fs.mkdirSync(FIXTURES_DIR, { recursive: true });
  }

  const fonts = [
    { family: 'TestFont', style: 'Regular', postscript: 'TestFont-Regular', weight: 400, italic: false },
    { family: 'TestFont', style: 'Bold', postscript: 'TestFont-Bold', weight: 700, italic: false },
    { family: 'TestFont', style: 'Italic', postscript: 'TestFont-Italic', weight: 400, italic: true },
  ];

  for (const f of fonts) {
    const ttf = makeMinimalTtf(f.family, f.style, f.postscript, f.weight, f.italic);
    fs.writeFileSync(path.join(FIXTURES_DIR, `${f.postscript}.ttf`), ttf);
  }

  fs.writeFileSync(path.join(FIXTURES_DIR, 'corrupt.ttf'), Buffer.from([0, 1, 2, 3, 4, 5]));
}

main();
