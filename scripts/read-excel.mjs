import ExcelJS from "exceljs";

const file = process.argv[2] || "C:/Users/aviad/Downloads/מליאה_history.xlsx";
const workbook = new ExcelJS.Workbook();
await workbook.xlsx.readFile(file);

for (const sheet of workbook.worksheets) {
  console.log(`\n=== Sheet: "${sheet.name}" ===`);
  console.log(`Rows: ${sheet.rowCount}, Columns: ${sheet.columnCount}`);

  for (let r = 1; r <= Math.min(3, sheet.rowCount); r++) {
    const row = sheet.getRow(r);
    const vals = [];
    for (let c = 1; c <= Math.min(10, sheet.columnCount); c++) {
      vals.push(row.getCell(c).value);
    }
    console.log(`  Row ${r}: ${JSON.stringify(vals)}`);
  }

  let legendRow = -1;
  for (let r = 1; r <= sheet.rowCount; r++) {
    const cell = sheet.getRow(r).getCell(1);
    const val = String(cell.value ?? "").trim();
    if (val === "מקרא:" || val.startsWith("מקרא")) {
      legendRow = r;
      break;
    }
  }
  console.log(`  Legend starts at row: ${legendRow}`);

  if (legendRow > 0) {
    const lastDataRow = legendRow - 1;
    const row = sheet.getRow(lastDataRow);
    const vals = [];
    for (let c = 1; c <= Math.min(10, sheet.columnCount); c++) {
      vals.push(row.getCell(c).value);
    }
    console.log(`  Last data row (${lastDataRow}): ${JSON.stringify(vals)}`);

    for (let r = legendRow; r <= Math.min(legendRow + 15, sheet.rowCount); r++) {
      const rr = sheet.getRow(r);
      const cell = rr.getCell(1);
      const val = cell.value;
      const fill = cell.fill;
      console.log(`  Legend row ${r}: "${val}" fill: ${JSON.stringify(fill?.fgColor ?? fill)}`);
    }
  }
}
