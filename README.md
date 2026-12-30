# Sheetmend

An offline spreadsheet cleaner and PDF organizer. Choose **Spreadsheets** or **PDFs** when you open the app. Use **Change workspace** to switch tools while keeping edits in the current tab. Reloading clears both workspaces.

## Spreadsheet workspace

Import a CSV or single-sheet XLSX, review suggested changes, and download a fresh Excel workbook and a separate Excel change log. Your file stays in the browser.

## Try it

Open **index.html** in a modern browser, choose **Spreadsheets**, and click **Try sample data**. No install, server, account, or network connection is required. To host it, serve this directory as static files.

In the sample, row 4 repeats row 3. Check **Duplicate row** on row 4, and approve the date change on row 3. The preview drops from six sales to five and changes the surviving date from 15/12/2026 to 2026-12-15. Download the change log to see the original row numbers and the two applied changes.

## Review rules

- Exact duplicate rows are compared across all columns, before date or price changes. You decide whether two matching sales represent a duplicate. If you remove a row, edits to its cells are excluded from the export and log.
- Date columns accept Date, Sale Date, Sales Date, Order Date, Transaction Date, and Invoice Date. Unambiguous numeric dates can be converted to YYYY-MM-DD. Ambiguous or unrecognized dates require you to enter the intended date.
- Empty Price, Unit Price, Sale Price, and Selling Price fields are flagged. Enter the actual nonnegative price from your records, then check the change.
- Column matching ignores case and accepts underscores and hyphens for spaces. Unchecked suggestions leave the imported value alone.

## Supported files

Use a header row with unique, nonempty names. Import up to 5 MB, 100 columns and 10,000 data rows. CSV uses UTF-8 and commas, including quoted fields. CSV values import as text to preserve identifiers such as 0017. Excel imports basic values. Native Excel dates enter the preview as ISO date text. The export is a new values-only workbook; styles, number formats, and worksheet objects are not carried over. For formatted identifiers, store the identifier as text before importing. Use a single worksheet without merged cells or formulas. The preview shows the first 25 output rows; downloads include every output row.

## Source and license

The interface lives in index.html, app.js and style.css. Parsing and review logic lives in core.js. The sample.csv file contains fictional sales. Sheetmend is released under the [MIT License](LICENSE). Excel support uses the bundled ExcelJS 4.4.0 browser distribution; its notices are included in vendor/.

## PDF workspace

Choose **PDFs** on the home screen or open **pdf.html** locally. Add one or more PDFs, choose the pages to include, change their order, rotate them, then preview and download a new document. Try sample documents for a three-page example. Processing runs offline with the bundled MIT-licensed pdf-lib 1.17.1.

Designed for ordinary document pages. Encrypted documents and interactive forms are unsupported. Page-based export does not preserve document-level bookmarks, attachments, or digital signatures.
