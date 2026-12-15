// Fastest Nested JSON Flattener to Dotted CSV
//
// Strategy, shaped by where the time actually goes on multi-megabyte rows:
//   * one JSON.parse of the whole input (the engine's parser beats any
//     hand-written scanner in JS by a wide margin),
//   * a single flattening walk that registers every dotted column name in a
//     null-prototype object and stores each row's cells in another
//     null-prototype object, already converted to final CSV text, so the
//     output phase never re-checks types or quoting,
//   * one default sort of the column names (UTF-16 code-unit order),
//   * output assembled row by row into a parts array and flushed to the file
//     in chunks, so we never hold one giant string or pay for repeated
//     concatenation of a growing buffer.
//
// Null-prototype objects matter here, not just for speed: keys such as
// "__proto__", "constructor" or "toString" are legal column names, and a
// plain object would swallow or shadow them.

import { readdirSync, readFileSync, openSync, writeSync, closeSync } from "node:fs";

// Quote a field only when CSV forces it: comma, double quote, LF or CR.
// Leading/trailing spaces and empty fields stay bare. One regex scan beats
// four indexOf passes on the text-heavy inputs in local benchmarks, and the
// doubling replace only runs for fields that actually need quoting.
const NEEDS_QUOTE = /[",\n\r]/;
function csvField(text) {
  if (!NEEDS_QUOTE.test(text)) {
    return text;
  }
  return '"' + text.replace(/"/g, '""') + '"';
}

// Walk one (sub-)object, writing leaf cells into `cells` under their dotted
// name and registering each leaf name in `columns`. Nested plain objects
// recurse; arrays are a single compact-JSON cell; an empty object names no
// column at all, which falls out naturally because it has no leaves.
function flatten(obj, prefix, cells, columns) {
  const keys = Object.keys(obj);
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    const name = prefix === "" ? key : prefix + "." + key;
    const value = obj[key];
    const kind = typeof value;
    if (value !== null && kind === "object") {
      if (Array.isArray(value)) {
        columns[name] = 1;
        cells[name] = csvField(JSON.stringify(value));
      } else {
        flatten(value, name, cells, columns);
      }
    } else if (kind === "string") {
      columns[name] = 1;
      cells[name] = csvField(value);
    } else if (kind === "number") {
      columns[name] = 1;
      // String(number) and JSON.stringify(number) agree for every finite
      // double JSON can express, including -0 -> "0" and exponent forms.
      cells[name] = String(value);
    } else if (kind === "boolean") {
      columns[name] = 1;
      cells[name] = value ? "true" : "false";
    } else {
      // null: the column exists, the cell is empty.
      columns[name] = 1;
      cells[name] = "";
    }
  }
}

function main() {
  const entries = readdirSync("/input");
  let inputName = "";
  for (let i = 0; i < entries.length; i++) {
    if (entries[i].endsWith(".in")) {
      inputName = entries[i];
      break;
    }
  }
  const id = inputName.slice(0, -3);
  const rows = JSON.parse(readFileSync("/input/" + inputName, "utf8"));

  const fd = openSync("/output/" + id + ".out", "w");
  try {
    if (rows.length === 0) {
      writeSync(fd, "\n");
      return;
    }

    const columns = Object.create(null);
    const flatRows = new Array(rows.length);
    for (let r = 0; r < rows.length; r++) {
      const cells = Object.create(null);
      flatten(rows[r], "", cells, columns);
      flatRows[r] = cells;
    }

    const names = Object.keys(columns);
    names.sort();

    // Header first, then rows in chunks. `parts` is reused for every row;
    // join copies the references into a fresh string each time.
    const width = names.length;
    const parts = new Array(width);
    let chunk = "";
    for (let c = 0; c < width; c++) {
      parts[c] = csvField(names[c]);
    }
    chunk += parts.join(",") + "\n";

    for (let r = 0; r < flatRows.length; r++) {
      const cells = flatRows[r];
      for (let c = 0; c < width; c++) {
        const cell = cells[names[c]];
        parts[c] = cell === undefined ? "" : cell;
      }
      chunk += parts.join(",") + "\n";
      if (chunk.length >= 262144) {
        writeSync(fd, chunk);
        chunk = "";
      }
    }
    if (chunk.length > 0) {
      writeSync(fd, chunk);
    }
  } finally {
    closeSync(fd);
  }
}

main();
