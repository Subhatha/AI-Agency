const $ = (id) => document.getElementById(id);
const key = "ledgerly-local-2";
const today = () =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
const money = (cents) =>
  (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
const escapeText = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const bank = (r) => r.kind.startsWith("Bank");
const incoming = (r) => ["Invoice", "Bank credit"].includes(r.kind);
const normalize = (s) => s.trim().toLowerCase();
const agents = [
  {
    task: "operations",
    name: "Finance Operations",
    description:
      "See which bills are coming up and who still owes you money. Draft a reminder when a payment is late.",
  },
  {
    task: "controls",
    name: "Reconciliation & Controls",
    description:
      "Match payments to bank entries and spot possible duplicates or missing receipts.",
  },
  {
    task: "owner",
    name: "Reporting & Chief of Staff",
    description:
      "See what came in, what went out and which payments still need attention.",
  },
];
function bankMatchSummary(count) {
  return count === 1 ? "1 matched bank entry" : count + " matched bank entries";
}
function paymentReminder(invoice) {
  return [
    "Hi " + invoice.party + ",",
    "I'm following up on invoice " +
      invoice.ref +
      " for " +
      money(invoice.cents) +
      ", due on " +
      invoice.due +
      ". Could you let me know when we can expect payment?",
    "If you've already paid, could you send the payment reference so we can match it to the invoice?",
    "Thanks,\nSHAMIKA.NET",
  ].join("\n\n");
}
let raw = localStorage.getItem(key);
let state = raw ? JSON.parse(raw) : { rows: [], log: [] };
let view = "Overview",
  editing;
function commit(rows, message) {
  if (localStorage.getItem(key) !== raw)
    return alert("Records changed in another tab. Reload before continuing.");
  const next = {
    rows,
    log: [new Date().toLocaleString() + " · " + message, ...state.log],
  };
  try {
    localStorage.setItem(key, JSON.stringify(next));
  } catch {
    return alert("Storage full or unavailable. Changes were not saved.");
  }
  raw = JSON.stringify(next);
  state = next;
  render();
  return true;
}
function analyze(rows) {
  const issues = [[], []],
    books = rows.filter((r) => !bank(r));
  const sum = (list) => list.reduce((n, r) => n + r.cents, 0);
  const received = sum(books.filter((r) => incoming(r) && r.paid));
  const spent = sum(books.filter((r) => !incoming(r) && r.paid));
  const metrics = [
    ["Net cash flow", received - spent],
    ["To collect", sum(books.filter((r) => incoming(r) && !r.paid))],
    ["To pay", sum(books.filter((r) => !incoming(r) && !r.paid))],
    ["Paid out", spent],
  ];
  const seen = new Map(),
    matches = new Map();
  for (const r of rows) {
    if (!r.paid) {
      const days = (Date.parse(r.due) - Date.parse(today())) / 86400000;
      if (days <= 7)
        issues[0].push([
          r,
          days < 0 ? "Overdue since " + r.due : "Due " + r.due,
        ]);
    }
    if (!bank(r) && !r.docs) issues[1].push([r, "Missing documentation"]);
    const id = JSON.stringify([r.kind, normalize(r.party), normalize(r.ref)]);
    if (seen.has(id)) issues[1].push([r, "Possible duplicate reference"]);
    seen.set(id, r);
    if (r.paid) {
      const k = JSON.stringify([
        incoming(r),
        normalize(r.party),
        normalize(r.ref),
        r.cents,
      ]);
      if (!matches.has(k)) matches.set(k, [[], []]);
      matches.get(k)[Number(bank(r))].push(r);
    }
  }
  let count = 0;
  for (const [ledger, statement] of matches.values()) {
    if (ledger.length === 1 && statement.length === 1) count++;
    else
      for (const r of ledger.concat(statement))
        issues[1].push([
          r,
          ledger.length && statement.length
            ? "Ambiguous match"
            : bank(r)
              ? "No matching paid record"
              : "No matching bank entry",
        ]);
  }
  issues[0].sort(([a], [b]) => a.due.localeCompare(b.due));
  const summary = [
    "SHAMIKA.NET · Owner update · " + today(),
    "All recorded activity (USD)",
    "Received " + money(received),
    ...metrics.map(([label, value]) => label + " " + money(value)),
    bankMatchSummary(count),
    issues[0].length +
      " due or overdue · " +
      issues[1].length +
      (issues[1].length === 1 ? " item to check" : " items to check"),
  ].join("\n");
  return { metrics, issues, count, summary };
}
const describe = (r) => [r.kind, r.party, r.ref, money(r.cents)].join(" · ");
function run(index) {
  const { issues, count, summary } = analyze(state.rows);
  const outputs = issues.map(
    (list) =>
      list.map(([r, msg]) => describe(r) + " — " + msg).join("\n") ||
      "Nothing needs review here.",
  );
  outputs[1] = bankMatchSummary(count) + "\n" + outputs[1];
  outputs.push(summary);
  const ids = index === -1 ? [0, 1, 2] : [index];
  const name = index === -1 ? "All agents" : agents[index].name;
  if (
    commit(
      state.rows,
      name +
        " checked " +
        state.rows.length +
        (state.rows.length === 1 ? " record" : " records"),
    )
  )
    show(
      name,
      ids.map((i) => outputs[i]).join("\n\n"),
      ids.map((i) => ({ ...agents[i], output: outputs[i] })),
    );
}
function show(title, text, jobs = []) {
  prepareDraft(jobs);
  $("title").textContent = title;
  $("details").textContent = text;
  $("result").showModal();
}
function table(headers, lines) {
  return (
    "<section><table><thead><tr>" +
    headers.map((h) => "<th>" + h + "</th>").join("") +
    "</tr></thead><tbody>" +
    lines
      .map(
        (line) =>
          "<tr>" +
          line.map((cell) => "<td>" + cell + "</td>").join("") +
          "</tr>",
      )
      .join("") +
    "</tbody></table></section>"
  );
}
function button(label, action, index = 0) {
  return `<button data-action="${action}" data-index="${index}">${label}</button>`;
}
function render() {
  const { rows, log } = state;
  const { metrics, issues, summary } = analyze(rows);
  const flags = issues.flat();
  $("heading").textContent = view;
  $("date").textContent = new Date().toLocaleDateString(undefined, {
    dateStyle: "full",
  });
  document.querySelectorAll("[data-view]").forEach((el) => {
    el.classList.toggle("selected", el.dataset.view === view);
    if (el.dataset.view === "Review")
      el.textContent = "Review (" + flags.length + ")";
  });
  $("actions").innerHTML =
    view === "Transactions"
      ? button("Export CSV", "csv")
      : view === "Reports"
        ? button("Download update", "report")
        : button("Run all agents", "run", -1);
  const cards =
    '<div class="grid metrics">' +
    metrics
      .map(
        ([label, n]) =>
          `<article><small>${label}</small><strong>${money(n)}</strong></article>`,
      )
      .join("") +
    "</div>";
  const reviews = (list) =>
    list.length
      ? table(
          ["Record", "Finding", "Action"],
          list.map(([r, msg]) => {
            const i = rows.indexOf(r);
            return [
              escapeText(describe(r)),
              msg,
              button("Edit", "edit", i) +
                (r.kind === "Invoice" && msg.startsWith("Overdue")
                  ? button("Draft reminder", "draft", i)
                  : ""),
            ];
          }),
        )
      : '<section class="line">Nothing needs review here.</section>';
  const empty =
    '<section class="line">Add your first invoice, bill, expense or bank entry to get started.</section>';
  let html = "";
  if (view === "Overview") {
    html =
      cards +
      '<h2>Your finance team</h2><div class="grid">' +
      agents
        .map(
          ({ name, description }, i) =>
            `<article><b>0${i + 1}</b><h3>${name}</h3><p>${description}</p>${button("Run agent", "run", i)}</article>`,
        )
        .join("") +
      '</div><div class="bar"><h2>Needs review</h2>' +
      button("View all (" + flags.length + ")", "review") +
      "</div>" +
      (rows.length ? reviews(flags.slice(0, 4)) : empty);
  } else if (view === "Review") {
    html =
      "<h2>Overdue and due within 7 days</h2>" +
      reviews(issues[0]) +
      "<h2>Controls</h2><p>Match one paid record to one bank entry by name, reference, amount and direction.</p>" +
      reviews(issues[1]);
  } else if (view === "Transactions") {
    html =
      "<p>Invoices are sales. Bills and expenses are purchases. Bank entries are for matching only.</p>" +
      (rows.length
        ? table(
            ["Date", "Record", "Amount", "Status", "Actions"],
            rows.map((r, i) => [
              r.day,
              escapeText([r.kind, r.party, r.ref].join(" · ")),
              money(r.cents),
              bank(r) ? "Bank" : r.paid ? "Paid" : "Due " + r.due,
              button("Edit", "edit", i) + button("Delete", "delete", i),
            ]),
          )
        : empty);
  } else {
    html =
      cards +
      '<section class="line"><pre>' +
      escapeText(summary) +
      "</pre>Possible duplicates still count toward these totals. Bank entries are only used to match payments.</section><h2>Activity</h2>" +
      log
        .map((item) => '<div class="line">' + escapeText(item) + "</div>")
        .join("");
  }
  $("content").innerHTML = html;
}
const form = $("record"),
  f = form.elements;
function configure() {
  const isBank = bank({ kind: f.kind.value });
  if (isBank) f.paid.checked = true;
  f.docs.parentElement.hidden = f.paid.parentElement.hidden = isBank;
  f.due.required = !f.paid.checked;
  f.due.parentElement.hidden = f.paid.checked;
  f.due.disabled = f.paid.checked;
  f.due.min = f.day.value;
}
function edit(i) {
  editing = i;
  form.reset();
  $("importer").open = false;
  $("importer").hidden = i !== undefined;
  $("feedback").textContent = "";
  const r = state.rows[i];
  for (const name of ["category", "tax"]) f[name].value = r?.[name] || "";
  f.day.value = today();
  if (r) {
    for (const name of ["kind", "party", "ref", "due", "day"])
      f[name].value = r[name];
    f.amount.value = (r.cents / 100).toFixed(2);
    f.docs.checked = r.docs;
    f.paid.checked = r.paid;
  }
  configure();
  $("editor").showModal();
}
form.oninput = configure;
form.onsubmit = (e) => {
  e.preventDefault();
  const r = {
    kind: f.kind.value,
    party: f.party.value.trim(),
    ref: f.ref.value.trim(),
    cents: Math.round(f.amount.value * 100),
    day: f.day.value,
    due: f.paid.checked ? "" : f.due.value,
    paid: f.paid.checked,
    docs: f.docs.checked,
    category: f.category.value.trim(),
    tax: f.tax.value.trim(),
  };
  const rows = state.rows.slice();
  if (editing === undefined) rows.unshift(r);
  else rows[editing] = r;
  if (
    commit(rows, (editing === undefined ? "Added " : "Updated ") + describe(r))
  )
    $("editor").close();
};
$("add").onclick = () => edit();
$("cancel").onclick = () => $("editor").close();
function download(name, data) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([data], { type: "text/plain;charset=utf-8" }),
  );
  a.download = "SHAMIKA.NET-" + today() + name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
function csv() {
  const quote = (v) =>
    '"' +
    String(v)
      .replace(/^([=+@-])/, "'$1")
      .replaceAll('"', '""') +
    '"';
  download(
    ".csv",
    [
      "Type,Party,Reference,USD,Date,Due,Paid,Documentation,Category,Tax note",
      ...state.rows.map((r) =>
        [
          r.kind,
          r.party,
          r.ref,
          (r.cents / 100).toFixed(2),
          r.day,
          r.due,
          r.paid,
          r.docs,
          r.category || "",
          r.tax || "",
        ]
          .map(quote)
          .join(","),
      ),
    ].join("\r\n"),
  );
}
document.addEventListener("click", (e) => {
  const { view: target, action, index } = e.target.dataset;
  const i = Number(index),
    r = state.rows[i];
  if (target || action === "review") {
    view = target || "Review";
    render();
  }
  if (action === "run") run(i);
  if (action === "edit") edit(i);
  if (action === "delete" && confirm("Delete " + describe(r) + "?"))
    commit(
      state.rows.filter((item) => item !== r),
      "Deleted " + describe(r),
    );
  if (action === "draft") show("Payment reminder", paymentReminder(r));
  if (action === "csv") csv();
  if (action === "report") download(".txt", analyze(state.rows).summary);
});
$("backup").onclick = () => download(".json", JSON.stringify(state));
$("restore").onclick = () => $("file").click();
function valid(r) {
  const date = (s) =>
    typeof s === "string" &&
    /^\d{4}-\d\d-\d\d$/.test(s) &&
    new Date(s).toISOString().slice(0, 10) === s;
  return (
    Array.from(f.kind.options).some((o) => o.value === r.kind) &&
    [r.party, r.ref].every(
      (v) => typeof v === "string" && v.trim() === v && v.length,
    ) &&
    Number.isInteger(r.cents) &&
    r.cents > 0 &&
    r.cents <= 99999999999 &&
    date(r.day) &&
    typeof r.docs === "boolean" &&
    typeof r.paid === "boolean" &&
    (r.paid ? r.due === "" : !bank(r) && date(r.due) && r.due >= r.day)
  );
}
$("file").onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (
      !Array.isArray(data.rows) ||
      !data.rows.every(valid) ||
      !Array.isArray(data.log) ||
      !data.log.every((s) => typeof s === "string")
    )
      throw Error();
    if (
      confirm(
        "Replace all records and history with " +
          data.rows.length +
          " backed-up records?",
      )
    ) {
      const old = state;
      state = data;
      if (!commit(data.rows, "Restored backup")) state = old;
    }
  } catch {
    alert("Invalid SHAMIKA.NET backup.");
  }
};
render();
