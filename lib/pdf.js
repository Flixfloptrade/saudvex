// Saudvex — minimal zero-dependency PDF writer (US Letter, standard Helvetica).
// Produces a valid PDF from a list of styled text lines. Latin-1 only: the
// built-in Type1 fonts cannot render Arabic/Unicode, so non-ASCII characters are
// transliterated or dropped (financial statements are issued in English).

const PAGE_W = 612;
const PAGE_H = 792;
const MARGIN = 48;

function sanitize(text) {
  return String(text ?? '')
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u2022/g, '-')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x20-\x7E]/g, '');
}

function esc(text) {
  return sanitize(text).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

// Helvetica approximation — good enough for right-aligned numeric columns.
function textWidth(text, size) {
  return sanitize(text).length * size * 0.5;
}

// lines: [{ text, size = 10, bold = false, color = [r,g,b] 0..1, gap = 0,
//           align = 'left', rule = false }]
export function buildPdf(lines) {
  const pages = [];
  let page = [];
  let y = PAGE_H - MARGIN;

  for (const raw of lines) {
    const size = raw.size || 10;
    const advance = size + 4 + (raw.gap || 0);
    if (overflowsPage(y, advance)) {
      pages.push(page);
      page = [];
      y = PAGE_H - MARGIN;
    }
    page.push({ ...raw, size, y, x: raw.x != null ? raw.x : MARGIN });
    y -= advance;
  }
  if (page.length || pages.length === 0) pages.push(page);
  return assemble(pages);
}

function overflowsPage(y, advance) {
  return y - advance < MARGIN;
}

function pageContent(lines) {
  let s = '';
  for (const ln of lines) {
    const [r, g, b] = ln.color || [0.11, 0.11, 0.13];
    let x = ln.x;
    if (ln.align === 'right') x = PAGE_W - MARGIN - textWidth(ln.text, ln.size);
    s +=
      'q\n' +
      `${r} ${g} ${b} rg\n` +
      'BT\n' +
      `/${ln.bold ? 'F2' : 'F1'} ${ln.size} Tf\n` +
      `1 0 0 1 ${x.toFixed(2)} ${ln.y.toFixed(2)} Tm\n` +
      `(${esc(ln.text)}) Tj\n` +
      'ET\n' +
      'Q\n';
    if (ln.rule) {
      s += `q\n${r} ${g} ${b} rg\n${MARGIN} ${(ln.y - 4).toFixed(2)} ${PAGE_W - MARGIN * 2} 0.7 re f\nQ\n`;
    }
  }
  return s;
}

function assemble(pages) {
  const kids = [];
  const pageSpecs = [];
  let n = 5;
  for (const lines of pages) {
    const pageNum = n++;
    const contentNum = n++;
    pageSpecs.push({ lines, pageNum, contentNum });
    kids.push(`${pageNum} 0 R`);
  }

  const objects = [];
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[2] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${pages.length} >>`;
  objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
  objects[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';

  for (const p of pageSpecs) {
    const stream = pageContent(p.lines);
    objects[p.pageNum] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] ` +
      '/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> ' +
      `/Contents ${p.contentNum} 0 R >>`;
    objects[p.contentNum] =
      `<< /Length ${Buffer.byteLength(stream, 'latin1')} >>\nstream\n${stream}\nendstream`;
  }

  let out = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
  const offsets = [];
  for (let i = 1; i < objects.length; i++) {
    offsets[i] = Buffer.byteLength(out, 'latin1');
    out += `${i} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefStart = Buffer.byteLength(out, 'latin1');
  const size = objects.length;
  let xref = `xref\n0 ${size}\n0000000000 65535 f \n`;
  for (let i = 1; i < size; i++) {
    xref += `${String(offsets[i] || 0).padStart(10, '0')} 00000 n \n`;
  }
  out += xref;
  out += `trailer\n<< /Size ${size} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}
