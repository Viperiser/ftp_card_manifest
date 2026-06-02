const CSV_PATH = "card_manifest.csv";

let cardManifest = new Map();

document.addEventListener("DOMContentLoaded", async () => {
  const sideSelect = document.getElementById("side-select");

  sideSelect.value = localStorage.getItem("ftp-side") || "";
  sideSelect.addEventListener("change", () => {
    localStorage.setItem("ftp-side", sideSelect.value);
  });

  document.getElementById("process-button").addEventListener("click", showCards);
  document.getElementById("clear-button").addEventListener("click", clearPage);

  await loadManifest();
});

async function loadManifest() {
  const response = await fetch(CSV_PATH);
  const csvText = await response.text();
  const rows = parseCSV(csvText);

  const headers = rows[0];

  for (const row of rows.slice(1)) {
    const card = Object.fromEntries(headers.map((h, i) => [h, row[i] || ""]));
    cardManifest.set(String(card.card_id), card);
  }
}

function showCards() {
  const side = document.getElementById("side-select").value;
  const input = document.getElementById("input-text").value;

  const ids = [...new Set([...input.matchAll(/#(\d+)/g)].map(match => match[1]))];

  const warnings = [];
  const cards = [];

  if (!side) warnings.push("Choose a side first.");
  if (ids.length === 0) warnings.push("No card IDs found. Use the format #45, #101, etc.");

  for (const id of ids) {
    const card = cardManifest.get(id);
    if (card) {
      cards.push(card);
    } else {
      warnings.push(`Card #${id} was not found in card_manifest.csv.`);
    }
  }

  renderWarnings(warnings);
  renderCards(cards, side);
}

function renderWarnings(warnings) {
  const warningBox = document.getElementById("warnings");
  warningBox.innerHTML = "";

  for (const warning of warnings) {
    const div = document.createElement("div");
    div.className = "warning";
    div.textContent = warning;
    warningBox.appendChild(div);
  }
}

function renderCards(cards, side) {
  const output = document.getElementById("output");
  output.innerHTML = "";

  if (cards.length === 0) return;

  const table = document.createElement("table");

  table.innerHTML = `
    <thead>
      <tr>
        <th>Card</th>
        <th>OPS</th>
        <th>Title</th>
        <th>Description</th>
      </tr>
    </thead>
    <tbody></tbody>
  `;

  const tbody = table.querySelector("tbody");

  for (const card of cards) {
    const playableAsEvent = side && card[side] === "1";

    const tr = document.createElement("tr");
    if (!playableAsEvent) tr.classList.add("unavailable");

    tr.innerHTML = `
      <td class="card-id">#${escapeHTML(card.card_id)}</td>
      <td class="op">${escapeHTML(card.op)}</td>
      <td>${escapeHTML(card.title)}</td>
      <td>${escapeHTML(card.description)}</td>
    `;

    tbody.appendChild(tr);
  }

  output.appendChild(table);
}

function clearPage() {
  document.getElementById("input-text").value = "";
  document.getElementById("warnings").innerHTML = "";
  document.getElementById("output").innerHTML = "";
}

function escapeHTML(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

// Small CSV parser. Handles commas, quotes, and line breaks inside quoted fields.
function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const next = text[i + 1];

    if (char === '"' && inQuotes && next === '"') {
      field += '"';
      i++;
    } else if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === "," && !inQuotes) {
      row.push(field);
      field = "";
    } else if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && next === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  if (field || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter(r => r.some(cell => cell.trim() !== ""));
}