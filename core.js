"use strict";
function parseCSV(source) {
  const rows = [];
  let row = [], field = "", quoted = false, closed = false;
  const input = source.replace(/^\uFEFF/, "");
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quoted) {
      if (ch !== '"') field += ch;
      else if (input[i + 1] === '"') { field += '"'; i++; }
      else { quoted = false; closed = true; }
    } else if (ch === ",") {
      row.push(field); field = ""; closed = false;
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && input[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = ""; closed = false;
    } else if (ch === '"' && !field && !closed) quoted = true;
    else if (ch === '"' || closed) throw Error("Unexpected quote in CSV. Check quoted fields and try again.");
    else field += ch;
  }
  if (quoted) throw Error("A quoted CSV field is missing its closing quote.");
  if (row.length || field || closed) rows.push([...row, field]);
  return rows;
}
function dateISO(y, m, d) {
  const iso = [y, String(m).padStart(2, "0"), String(d).padStart(2, "0")].join("-");
  const dt = new Date(iso + "T00:00:00Z");
  return !Number.isNaN(dt.getTime()) && dt.toISOString().slice(0, 10) === iso ? iso : "";
}
function normalizeDate(raw) {
  const s = String(raw).trim();
  const yearFirst = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(s);
  if (yearFirst) return dateISO(...yearFirst.slice(1));
  const local = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(s);
  if (!local) return "";
  const [, a, b, year] = local;
  if (+a > 12 || +a === +b) return dateISO(year, b, a);
  return +b > 12 ? dateISO(year, a, b) : "";
}
function inspectSheet(grid) {
  if (grid.length < 2) throw Error("Include a header and at least one sales row.");
  const [header, ...data] = grid;
  if (!header.length || header.length > 100 || data.length > 10000)
    throw Error("Use up to 100 columns and 10,000 data rows.");
  const names = header.map(x => String(x ?? "").trim().toLowerCase().replace(/[_-]+/g, " "));
  if (names.includes("") || new Set(names).size !== names.length)
    throw Error("Give each column a unique, nonempty header.");
  const seen = new Map(), issues = [];
  data.forEach((row, i) => {
    if (row.length > header.length) throw Error("Row " + (i + 2) + " has more fields than the header.");
    while (row.length < header.length) row.push("");
    if (!row.some(v => String(v).trim())) return;
    const key = JSON.stringify(row);
    if (seen.has(key)) issues.push({i, kind:"Duplicate row", note:"Matches row " + (seen.get(key) + 2), value:"Remove row"});
    else seen.set(key, i);
    names.forEach((name, col) => {
      const raw = row[col];
      if (/^(unit price|price|sale price|selling price)$/.test(name) && !String(raw).trim())
        issues.push({i, col, kind:"Missing price", input:"number", value:"", note:"Enter the recorded price"});
      if (/^(date|sale date|sales date|order date|transaction date|invoice date)$/.test(name) && String(raw).trim()) {
        const iso = normalizeDate(raw);
        if (iso !== raw) issues.push({i, col, kind:iso ? "Date format" : "Date needs review", value:iso,
          input:iso ? "" : "date", note:iso ? raw + " → " + iso : "Confirm the date for “" + raw + "”"});
      }
    });
  });
  return {header, data, issues};
}
function result(sheet) {
  const removed = new Set(sheet.issues.filter(x => x.checked && x.col === undefined).map(x => x.i));
  const rows = sheet.data.map(row => [...row]), log = [];
  for (const x of sheet.issues.filter(x => x.checked)) {
    if (x.col === undefined) log.push([x.i + 2, x.kind, "", JSON.stringify(rows[x.i]), "Removed"]);
    else if (!removed.has(x.i)) {
      log.push([x.i + 2, x.kind, sheet.header[x.col], rows[x.i][x.col], x.value]);
      rows[x.i][x.col] = x.input === "number" ? Number(x.value) : x.value;
    }
  }
  return {rows:rows.filter((_,i) => !removed.has(i)), log};
}
