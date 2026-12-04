/* core v1.0.0 · 前端生成 .docx（不经服务端）。blocks: [{h}|{h2}|{p}|{list:[]}|{table:[[...]], head:true}] */
(function () {
  "use strict";
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  const enc = new TextEncoder();
  function zip(files) {
    const parts = [], central = []; let off = 0;
    for (const f of files) {
      const name = enc.encode(f.name), data = typeof f.data === "string" ? enc.encode(f.data) : f.data, crc = crc32(data);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true);
      parts.push(new Uint8Array(h.buffer), name, data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
      c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, name.length, true); c.setUint32(42, off, true);
      central.push(new Uint8Array(c.buffer), name);
      off += 30 + name.length + data.length;
    }
    const csize = central.reduce((s, x) => s + x.length, 0);
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csize, true); e.setUint32(16, off, true);
    return new Blob([...parts, ...central, new Uint8Array(e.buffer)], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
  }
  const x = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const run = (t, o) => `<w:r><w:rPr><w:rFonts w:eastAsia="宋体"/>${o && o.b ? "<w:b/>" : ""}${o && o.sz ? `<w:sz w:val="${o.sz}"/>` : ""}${o && o.color ? `<w:color w:val="${o.color}"/>` : ""}</w:rPr><w:t xml:space="preserve">${x(t)}</w:t></w:r>`;
  const para = (t, o) => `<w:p>${o && o.center ? '<w:pPr><w:jc w:val="center"/></w:pPr>' : ""}${run(t, o)}</w:p>`;
  function table(rows, head) {
    const cols = Math.max(...rows.map(r => r.length)), w = Math.floor(9000 / cols);
    const cell = (t, b) => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${b ? '<w:shd w:val="clear" w:color="auto" w:fill="E8F2F1"/>' : ""}</w:tcPr><w:p>${run(t, { b })}</w:p></w:tc>`;
    const b = '<w:tblBorders>' + ["top", "left", "bottom", "right", "insideH", "insideV"].map(s => `<w:${s} w:val="single" w:sz="4" w:color="999999"/>`).join("") + "</w:tblBorders>";
    return `<w:tbl><w:tblPr><w:tblW w:w="9000" w:type="dxa"/>${b}</w:tblPr>${rows.map((r, i) => `<w:tr>${Array.from({ length: cols }, (_, j) => cell(r[j] == null ? "" : r[j], head && i === 0)).join("")}</w:tr>`).join("")}</w:tbl><w:p/>`;
  }
  function build(title, blocks) {
    let body = para(title, { b: true, sz: 36, center: true });
    for (const bl of blocks || []) {
      if (bl.h) body += para(bl.h, { b: true, sz: 28 });
      else if (bl.h2) body += para(bl.h2, { b: true, sz: 24 });
      else if (bl.p != null) body += para(bl.p, bl.color ? { color: bl.color } : null);
      else if (bl.list) body += bl.list.map((t, i) => para((i + 1) + ". " + t)).join("");
      else if (bl.table) body += table(bl.table, bl.head !== false);
    }
    const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1300" w:bottom="1440" w:left="1300" w:header="851" w:footer="992" w:gutter="0"/></w:sectPr></w:body></w:document>`;
    return zip([
      { name: "[Content_Types].xml", data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>' },
      { name: "_rels/.rels", data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>' },
      { name: "word/document.xml", data: doc }
    ]);
  }
  window.Docx = { build, save(title, blocks, filename) { window.Core.download(build(title, blocks), (filename || title) + ".docx"); }, zip, crc32 };
})();
