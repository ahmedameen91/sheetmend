"use strict";
const el = id => document.getElementById(id);
const make = (tag, text) => Object.assign(document.createElement(tag), {textContent:text});
let sheet, base;
const sample = `Order ID,Date,Item,Quantity,Unit Price
S-101,2026-12-14,Notebook,2,80
S-102,15/12/2026,Pen set,1,120
S-102,15/12/2026,Pen set,1,120
S-103,2026-12-16,Canvas bag,1,
S-104,04/05/2026,Desk tray,2,240
S-105,2026/12/18,Notebook,3,80
`;
function load(grid, name) {
  sheet = inspectSheet(grid);
  base = name.replace(/\.[^.]+$/, "");
  el("filename").textContent = name;
  el("intake").hidden = true;
  el("workspace").hidden = false;
  el("status").textContent = "";
  renderIssues();
  preview();
}
function renderIssues() {
  const area = el("review");
  area.replaceChildren();
  if (!sheet.issues.length) area.append(make("p", "No review items found with the supported checks."));
  for (const [index, issue] of sheet.issues.entries()) {
    const item = make("div", ""); item.className = "item";
    const check = document.createElement("input"); check.type = "checkbox"; check.id = "change-" + index;
    check.disabled = !!issue.input;
    const label = make("label", ""); label.htmlFor = check.id;
    label.append(make("strong", issue.kind), make("small", "Row " + (issue.i + 2) + (issue.col === undefined ? "" : " · " + sheet.header[issue.col]) + " · " + issue.note));
    item.append(check, label);
    if (issue.input) {
      const input = document.createElement("input");
      input.type = issue.input; input.required = true;
      input.setAttribute("aria-label", issue.kind + ", row " + (issue.i + 2));
      if (issue.input === "number") {input.min = "0"; input.step = "any"; input.placeholder = "Price";}
      input.oninput = () => {
        issue.value = input.value; check.disabled = !input.validity.valid;
        if (check.disabled) { check.checked = false; issue.checked = false; }
        preview();
      };
      item.append(input);
    }
    check.onchange = () => {issue.checked = check.checked; preview();};
    area.append(item);
  }
}
function preview() {
  const out = result(sheet);
  el("rows").textContent = sheet.data.length;
  el("issues").textContent = sheet.issues.length;
  el("approved").textContent = out.log.length;
  el("previewCount").textContent = "Showing " + Math.min(25,out.rows.length) + " of " + out.rows.length + " rows";
  const table = el("preview"); table.replaceChildren();
  for (const [i, row] of [sheet.header, ...out.rows.slice(0,25)].entries()) {
    const tr = document.createElement("tr");
    row.forEach(v => tr.append(make(i ? "td" : "th", v)));
    table.append(tr);
  }
}
async function readExcel(file) {
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(await file.arrayBuffer());
  if (book.worksheets.length !== 1) throw Error("Save the sales sheet as a single-sheet workbook and try again.");
  const ws = book.worksheets[0];
  if (ws.rowCount > 10001 || ws.columnCount > 100) throw Error("Use up to 100 columns and 10,000 data rows.");
  const values = [];
  for (let i = 1; i <= ws.rowCount; i++) {
    const row = ws.getRow(i);
    const cells = [];
    for (let c = 1; c <= row.cellCount; c++) {
      const cell = row.getCell(c), v = cell.value;
      if (cell.isMerged) throw Error("Unmerge cells before importing.");
      if (v instanceof Date) {
        if (v.toISOString().slice(11) !== "00:00:00.000") throw Error("Use date-only values or export timestamps as CSV.");
        cells.push(v.toISOString().slice(0,10));
      } else if (v !== null && typeof v === "object") throw Error("Use a values-only sheet. Formulas, links, and rich cells need to be converted to plain values first.");
      else cells.push(v ?? "");
    }
    values.push(cells);
  }
  return values;
}
async function importFile(file) {
  if (!file || el("intake").inert) return;
  el("intake").inert = true; el("status").textContent = "Reading spreadsheet…";
  try {
    if (file.size > 5000000) throw Error("Choose a file smaller than 5 MB.");
    if (!/\.(xlsx|csv)$/i.test(file.name)) throw Error("Choose a CSV or XLSX file.");
    load(/\.csv$/i.test(file.name) ? parseCSV(await file.text()) : await readExcel(file), file.name);
  } catch (e) { el("status").textContent = e.message; }
  finally { el("intake").inert = false; el("file").value = ""; }
}
async function download(logOnly) {
  try {
    const out = result(sheet), book = new ExcelJS.Workbook();
    const ws = book.addWorksheet(logOnly ? "Applied changes" : "Sales");
    ws.addRows(logOnly ? [["Original row","Change","Column","Before","After"], ...out.log] : [sheet.header, ...out.rows]);
    ws.getRow(1).font = {bold:true};
    ws.views = [{state:"frozen", ySplit:1}];
    ws.columns.forEach(col => {col.width = 22;});
    const url = URL.createObjectURL(new Blob([await book.xlsx.writeBuffer()], {type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}));
    const link = document.createElement("a"); link.href = url;
    link.download = base + (logOnly ? "-changes" : "-clean") + ".xlsx";
    link.click(); setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch(e) {el("status").textContent = "Export failed. " + e.message;}
}
el("file").onchange = e => importFile(e.target.files[0]);
el("sample").onclick = () => load(parseCSV(sample), "sample-sales.csv");
el("reset").onclick = () => {
  if (sheet.issues.some(i => i.checked || (i.input && i.value)) && !confirm("Discard this review and start over?")) return;
  sheet = null; el("workspace").hidden = true; el("intake").hidden = false; el("status").textContent = "";
};
el("export").onclick = () => download(false);
el("log").onclick = () => download(true);
const intake = el("intake");
intake.ondragover = e => {e.preventDefault(); intake.classList.add("drag");};
intake.ondragleave = () => intake.classList.remove("drag");
intake.ondrop = e => {e.preventDefault(); intake.classList.remove("drag"); importFile(e.dataTransfer.files[0]);};
