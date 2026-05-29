// utils/formatters.js
// Pomožne funkcije za pretvorbo podatkov v JSON, XML in HTML

const { create } = require('xmlbuilder2');

// ============================================================
// XML formatter
// ============================================================
function objectToXML(parent, obj) {
  for (const [key, value] of Object.entries(obj)) {
    if (value === null || value === undefined) continue;
    const safeName = key.replace(/[^a-zA-Z0-9_\-]/g, '_');
    if (typeof value === 'object' && !Array.isArray(value)) {
      objectToXML(parent.ele(safeName), value);
    } else {
      parent.ele(safeName).txt(String(value));
    }
  }
}

function toXML(data, rootName = 'odgovor', itemName = 'element') {
  const doc = create({ version: '1.0', encoding: 'UTF-8' }).ele(rootName);

  if (Array.isArray(data)) {
    doc.att('stevilo', String(data.length));
    data.forEach(item => objectToXML(doc.ele(itemName), item));
  } else if (data && typeof data === 'object') {
    objectToXML(doc, data);
  } else {
    doc.txt(String(data));
  }

  return doc.end({ prettyPrint: true });
}

// ============================================================
// HTML formatter
// ============================================================
function valueToCell(val) {
  if (val === null || val === undefined) return '<em>–</em>';
  return String(val).replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function arrayToHTMLTable(data, title) {
  if (!data.length) return '<p><em>Ni podatkov.</em></p>';
  const keys = Object.keys(data[0]);
  const header = keys.map(k => `<th>${k}</th>`).join('');
  const rows = data
    .map(
      row =>
        '<tr>' + keys.map(k => `<td>${valueToCell(row[k])}</td>`).join('') + '</tr>'
    )
    .join('\n');
  return `
    <h2>${title || 'Rezultati'} <span class="badge">${data.length}</span></h2>
    <div class="table-wrap">
      <table>
        <thead><tr>${header}</tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

function objectToHTMLDL(obj) {
  const items = Object.entries(obj)
    .filter(([, v]) => v !== null && v !== undefined)
    .map(([k, v]) => `<dt>${k}</dt><dd>${valueToCell(v)}</dd>`)
    .join('\n');
  return `<dl>${items}</dl>`;
}

const HTML_STYLE = `
  :root{--bg:#0f172a;--surface:#1e293b;--border:#334155;--accent:#38bdf8;--text:#e2e8f0;--muted:#94a3b8}
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:'Segoe UI',system-ui,sans-serif;background:var(--bg);color:var(--text);padding:2rem;line-height:1.6}
  h1{color:var(--accent);font-size:1.6rem;margin-bottom:.5rem}
  h2{color:var(--text);font-size:1.15rem;margin:1.5rem 0 .75rem}
  .badge{background:var(--accent);color:#000;font-size:.7rem;padding:.2em .55em;border-radius:999px;vertical-align:middle}
  .meta{color:var(--muted);font-size:.85rem;margin-bottom:1.5rem}
  .table-wrap{overflow-x:auto}
  table{width:100%;border-collapse:collapse;font-size:.875rem}
  th{background:var(--surface);color:var(--accent);padding:.6rem .9rem;text-align:left;border-bottom:2px solid var(--border)}
  td{padding:.55rem .9rem;border-bottom:1px solid var(--border)}
  tr:hover td{background:var(--surface)}
  dl{display:grid;grid-template-columns:max-content 1fr;gap:.4rem 1.5rem;background:var(--surface);padding:1.2rem;border-radius:.5rem;border:1px solid var(--border)}
  dt{color:var(--muted);font-size:.8rem;text-transform:uppercase;letter-spacing:.05em;align-self:start;padding-top:.1rem}
  dd{color:var(--text)}
  .error{background:#450a0a;border:1px solid #991b1b;color:#fca5a5;padding:1rem;border-radius:.5rem}
`;

function toHTML(data, title = 'REST API – Kosilnice', subtitle = '') {
  let body;
  if (Array.isArray(data)) {
    body = arrayToHTMLTable(data, subtitle || title);
  } else if (data && typeof data === 'object') {
    body = `<h2>${subtitle || title}</h2>` + objectToHTMLDL(data);
  } else {
    body = `<p>${valueToCell(data)}</p>`;
  }

  return `<!DOCTYPE html>
<html lang="sl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${title}</title>
  <style>${HTML_STYLE}</style>
</head>
<body>
  <h1>🌿 ${title}</h1>
  <p class="meta">Kosilnice REST API &bull; ${new Date().toLocaleString('sl-SI')}</p>
  ${body}
</body>
</html>`;
}

function errorHTML(message, code) {
  return `<!DOCTYPE html>
<html lang="sl"><head><meta charset="UTF-8"><title>Napaka ${code}</title>
<style>${HTML_STYLE}</style></head>
<body><h1>🌿 REST API – Kosilnice</h1>
<div class="error"><strong>Napaka ${code}:</strong> ${valueToCell(message)}</div>
</body></html>`;
}

// ============================================================
// Unified respond helper – upošteva Accept header
// ============================================================
function respond(res, data, statusCode = 200, opts = {}) {
  res.status(statusCode);
  res.format({
    'application/json': () => res.json(data),

    'application/xml': () => {
      res.type('application/xml');
      res.send(toXML(data, opts.xmlRoot || 'odgovor', opts.xmlItem || 'element'));
    },

    'text/xml': () => {
      res.type('text/xml');
      res.send(toXML(data, opts.xmlRoot || 'odgovor', opts.xmlItem || 'element'));
    },

    'text/html': () => {
      res.type('text/html');
      res.send(toHTML(data, opts.title || 'REST API – Kosilnice', opts.subtitle));
    },

    'text/plain': () => {
      res.type('text/plain');
      res.send(JSON.stringify(data, null, 2));
    },

    default: () => res.json(data),
  });
}

function respondError(res, message, statusCode = 500, opts = {}) {
  res.status(statusCode);
  res.format({
    'application/json': () => res.json({ napaka: message, koda: statusCode }),
    'application/xml': () => {
      res.type('application/xml');
      res.send(toXML({ napaka: message, koda: statusCode }, 'napaka'));
    },
    'text/xml': () => {
      res.type('text/xml');
      res.send(toXML({ napaka: message, koda: statusCode }, 'napaka'));
    },
    'text/html': () => {
      res.type('text/html');
      res.send(errorHTML(message, statusCode));
    },
    'text/plain': () => {
      res.type('text/plain');
      res.send(`Napaka ${statusCode}: ${message}`);
    },
    default: () => res.json({ napaka: message, koda: statusCode }),
  });
}

module.exports = { toXML, toHTML, respond, respondError };
