"use strict";
const {PDFDocument, PDFName, degrees, rgb} = PDFLib;
const byId = id => document.getElementById(id);
let pages = [], bytesUsed = 0, previewUrl, busy = false;
function invalidatePreview() {
  if (!previewUrl) return;
  const frame = byId("viewer");
  frame.hidden = true;
  frame.removeAttribute("src");
  URL.revokeObjectURL(previewUrl);
  previewUrl = null;
}
function updateCount() {
  const n = pages.filter(p => p.selected).length;
  byId("count").textContent = n + " of " + pages.length + " pages selected";
  byId("pdf-preview").disabled = byId("save").disabled = !n;
}
function render(focus) {
  invalidatePreview();
  const list = byId("pages"); list.replaceChildren();
  byId("editor").hidden = !pages.length;
  byId("pdf-sample").hidden = !!pages.length;
  pages.forEach((page, index) => {
    const row = document.createElement("div"); row.className = "item";
    const label = document.createElement("label"), checkbox = document.createElement("input");
    checkbox.type = "checkbox"; checkbox.checked = page.selected;
    checkbox.id = "page-" + index; label.htmlFor = checkbox.id;
    label.textContent = page.name;
    const detail = document.createElement("small");
    detail.textContent = "Source page " + (page.index + 1) + " · Rotation " + page.angle + "°";
    label.append(detail);
    checkbox.onchange = () => { page.selected = checkbox.checked; invalidatePreview(); updateCount(); };
    const actions = document.createElement("div"); actions.className = "page-actions";
    function action(text, name, disabled, change) {
      const b = document.createElement("button"); b.className = "secondary";
      b.textContent = text; b.disabled = disabled;
      b.setAttribute("aria-label", name + " · " + page.name + ", page " + (page.index + 1));
      b.onclick = () => {change(); render(page);}; actions.append(b);
    }
    function move(to) { pages.splice(to, 0, pages.splice(index, 1)[0]); }
    action("↑", "Move up", index === 0, () => move(index-1));
    action("↓", "Move down", index === pages.length-1, () => move(index+1));
    action("Rotate ↻", "Rotate clockwise", false, () => {page.angle = (page.angle + 90) % 360;});
    row.append(checkbox, label, actions); list.append(row);
    if (page === focus) checkbox.focus();
  });
  updateCount();
}
async function perform(task) {
  if (busy) return;
  busy = true; byId("pdf-status").textContent = "Working…";
  byId("upload").inert = byId("editor").inert = true;
  try { await task(); byId("pdf-status").textContent = ""; }
  catch(e) { byId("pdf-status").textContent = e.message; }
  finally {busy = false; byId("upload").inert = byId("editor").inert = false;}
}
async function appendFiles(files) {
  const size = files.reduce((n,f) => n + f.size, 0);
  if (size + bytesUsed > 25000000) throw Error("Use up to 25 MB of PDFs per workspace.");
  const next = [];
  for (const file of files) {
    let doc;
    try {doc = await PDFDocument.load(await file.arrayBuffer());}
    catch {throw Error("Could not open " + file.name + ". Choose a valid, unlocked PDF.");}
    if (doc.catalog.has(PDFName.of("AcroForm")) || doc.catalog.has(PDFName.of("Perms")))
      throw Error(file.name + " contains a form or signature. Choose a plain PDF for page organization.");
    if (!doc.getPageCount()) throw Error(file.name + " contains no pages.");
    if (pages.length + next.length + doc.getPageCount() > 300) throw Error("Use up to 300 pages per workspace.");
    doc.getPages().forEach((p,index) => next.push({doc,index,name:file.name,angle:p.getRotation().angle,selected:true}));
  }
  pages.push(...next); bytesUsed += size; render();
}
async function buildPDF() {
  const output = await PDFDocument.create();
  const selected = pages.filter(p => p.selected);
  if (!selected.length) throw Error("Select a page to export.");
  const groups = new Map();
  for (const p of selected) {
    if (!groups.has(p.doc)) groups.set(p.doc, []);
    groups.get(p.doc).push(p);
  }
  const copies = new Map();
  for (const [doc, group] of groups) {
    const copied = await output.copyPages(doc, group.map(p => p.index));
    group.forEach((p,i) => copies.set(p, copied[i]));
  }
  for (const p of selected) {const copy = copies.get(p); copy.setRotation(degrees(p.angle)); output.addPage(copy);}
  return output.save();
}
async function sampleFiles() {
  const files = [];
  for (const [name,titles] of [["Shop report",["Sales summary","Weekly totals"]],["Receipts",["Receipt 001"]]]) {
    const doc = await PDFDocument.create();
    for (const title of titles) {
      const page = doc.addPage([420,540]);
      page.drawText(name.toUpperCase(), {x:35,y:470,size:12,color:rgb(.19,.38,.27)});
      page.drawText(title,{x:35,y:420,size:28});
      page.drawText("Sample document for Sheetmend",{x:35,y:375,size:13});
    }
    files.push(new File([await doc.save()],name+".pdf",{type:"application/pdf"}));
  }
  return files;
}
byId("files").onchange = e => {const files = Array.from(e.target.files); e.target.value = ""; perform(() => appendFiles(files));};
byId("pdf-sample").onclick = () => perform(async () => appendFiles(await sampleFiles()));
byId("clear").onclick = () => {if (confirm("Clear all pages from this workspace?")) {pages=[];bytesUsed=0;render();byId("pdf-status").textContent="";}};
byId("pdf-preview").onclick = () => perform(async () => {
  const blob = new Blob([await buildPDF()], {type:"application/pdf"});
  invalidatePreview(); previewUrl = URL.createObjectURL(blob);
  const frame = byId("viewer"); frame.src = previewUrl; frame.hidden = false; frame.scrollIntoView({block:"nearest"});
});
byId("save").onclick = () => perform(async () => {
  const url = URL.createObjectURL(new Blob([await buildPDF()],{type:"application/pdf"}));
  const a = document.createElement("a"); a.href = url; a.download = "sheetmend-pages.pdf"; a.click();
  setTimeout(() => URL.revokeObjectURL(url),60000);
});
const drop = byId("upload");
drop.ondragover = e => {e.preventDefault();drop.classList.add("drag");};
drop.ondragleave = () => drop.classList.remove("drag");
drop.ondrop = e => {e.preventDefault();drop.classList.remove("drag");perform(() => appendFiles(Array.from(e.dataTransfer.files)));};
