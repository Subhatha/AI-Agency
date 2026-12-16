const config =
  location.protocol === "file:"
    ? Promise.resolve(null)
    : fetch("/config")
        .then((r) => r.json())
        .catch(() => null);
const launchHelp =
  "Open Start Finance.cmd to enable AI. Use Backup here and Restore in the new window to transfer your records.";
$("settings").onclick = async () => {
  const connection = await config;
  $("provider").textContent = connection
    ? connection.model + " via " + connection.provider
    : launchHelp;
  $("test").disabled = !connection;
  $("setup").showModal();
};
async function ask(task, data) {
  const response = await fetch("/ai", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ task, data }),
  });
  const body = await response.json();
  if (!response.ok) throw Error(body.error || "Request rejected");
  return body.answer;
}
function bindAiButton(id, target, handler) {
  const button = $(id);
  button.onclick = async () => {
    const display = $(target);
    button.disabled = true;
    display.textContent = "";
    try {
      const connection = await config;
      if (!connection) throw Error(launchHelp);
      await handler(connection, display);
    } catch (e) {
      display.textContent = e.message;
    } finally {
      button.disabled = false;
    }
  };
}
bindAiButton("test", "status", async (connection, display) => {
  display.textContent = "Testing connection…";
  await ask("test", "Connection test");
  display.textContent = "Connected. You can now generate drafts.";
});
let draftJobs = [];
function prepareDraft(jobs) {
  draftJobs = jobs;
  $("enhance").hidden = !jobs.length;
  $("draft").textContent = "";
}
function draftInput({ task, output }) {
  if (task !== "operations") return output;
  const expenses = state.rows
    .filter((record) => record.kind === "Expense")
    .map(describe);
  return ["Today " + today(), output, "Expenses", ...expenses].join("\n");
}

bindAiButton("enhance", "draft", async (connection, display) => {
  const jobs = draftJobs;
  const inputs = jobs.map(draftInput);
  const question = `Send the following details to ${connection.provider} for ${connection.model} to review? Check for names, payment references and amounts before continuing.`;
  if (!confirm([question, ...inputs].join("\n\n"))) return;
  let result = "Please check these drafts before sharing them.\n";
  for (const [index, { name, task }] of jobs.entries()) {
    // A different report may have opened while the model was responding.
    if (jobs !== draftJobs || !$("result").open) return;
    display.textContent = result + "\nPreparing " + name + "...";
    try {
      const answer = await ask(task, inputs[index]);
      result += "\n" + name + "\n" + answer + "\n";
    } catch (error) {
      result += "\n" + name + " - " + error.message + "\n";
    }
    if (jobs === draftJobs) display.textContent = result;
  }
});
function draftSnapshot() {
  return JSON.stringify([...new FormData(form), $("source").value.trim()]);
}
bindAiButton("extract", "feedback", async (connection, display) => {
  const text = $("source").value.trim();
  if (!text || bank({ kind: f.kind.value }))
    throw Error(
      "Choose an invoice, bill or expense and paste the document text.",
    );
  if (
    !confirm(
      "Send the pasted text to " +
        connection.provider +
        " for " +
        connection.model +
        " to replace the draft fields?",
    )
  )
    return;
  display.textContent = "Extracting…";
  const snapshot = draftSnapshot();
  let data;
  const answer = await ask("extract", f.kind.value + "\n" + text);
  try {
    data = JSON.parse(
      answer.replace(/^\x60{3}(?:json)?|\x60{3}$/gi, "").trim(),
    );
  } catch {
    throw Error(
      "We couldn't read the reply. Try again or fill in the details yourself.",
    );
  }
  if (!$("editor").open || snapshot !== draftSnapshot())
    throw Error(
      "You changed the form while we were reading the document. Your edits are still here.",
    );
  if (!data || typeof data !== "object" || Array.isArray(data))
    throw Error(
      "We couldn't find the invoice details. Please enter them by hand.",
    );
  for (const name of [
    "party",
    "ref",
    "amount",
    "day",
    "due",
    "tax",
    "category",
  ]) {
    const v = data[name];
    f[name].value = ["string", "number"].includes(typeof v)
      ? String(v).slice(0, 100)
      : "";
  }
  configure();
  display.textContent =
    "Compare the details with the original document before you save. Check the currency, total and dates.";
});
$("editor").addEventListener("close", () => {
  $("source").value = "";
});
