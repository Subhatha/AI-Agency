# SHAMIKA.NET

Open index.html in Edge or Chrome. Use the same browser profile and file location each time. The workspace starts empty. Previous demo records are separate.

1. Add sales as invoices and purchases as bills or expenses. Enter each purchase once. Edit a record to mark it paid in full.
2. Enter bank credits for receipts and debits for payments. Use the same party, reference and amount as the book entry.
3. Run Finance Operations to check deadlines. Open Review to draft overdue reminders or edit records.
4. Run Reconciliation & Controls to check documentation, repeated references and one-to-one payment matches. Dates are ignored for matching. Verify flags manually.
5. Run Reporting & Chief of Staff for an all-time USD summary. Download it from Reports or export CSV from Transactions.

Checks refresh on edits and page load. Agent runs log activity and display results on demand. AI is optional. No scheduled jobs, bank connections, Google Sheets sync, email sending or payments. No partial payments, attachments or tax calculations. The documentation checkbox records your confirmation only.

Storage is browser-local and unencrypted. Clearing browser data, moving files or switching profiles may make records unavailable. Keep regular JSON backups in a secure location. Restore replaces all records and history. Activity history includes deleted record details. Use a secured backend with authentication and database backups before sharing across users or devices.

## Smoke test

With Node.js, playwright-core and Microsoft Edge installed, run node check.cjs from this folder. The test uses an isolated browser profile.

## Optional AI on Windows

Use Node.js 24. For local inference without a paid API key, double-click Setup Local AI.cmd. If Ollama is missing, the script opens the official download page. Install and start Ollama, then run Setup Local AI.cmd again to download qwen2.5:1.5b. This needs disk space and an internet connection for setup.

For everyday use open Start Finance.cmd. Keep its console open while using the app. Select AI setup and Test connection. Close the console to stop the finance server. The server listens on 127.0.0.1 only.

The local server and index.html have separate browser storage. To move records, click Backup in the old window and Restore in the new one. Restore replaces existing data.

### Custom provider

Create a plain text file named .env beside server.cjs with the following lines, replacing the examples. Use a provider supporting OpenAI-compatible chat completions. Restart the launcher after changes.

    AI_ENDPOINT=https://example.com/v1/chat/completions
    AI_MODEL=provider-model-id
    AI_KEY=your-private-key

Keep .env private. Remove it to use the local defaults. Remote services may charge fees and retain data. Check their terms before using customer information. Only use trusted endpoints.

### AI workflow

- Add record and choose a type. Expand Extract from invoice or receipt, paste one USD document as text and select Extract with AI. This replaces draft fields. Check all suggestions, especially the total, tax note and dates. Save manually. Scanned images and PDFs need text extraction first.
- Run one or all agents. Select Generate AI draft and review the data before confirming. Operations receives due items and expenses, Controls receives flags and match count, Reporting receives the calculated summary. Drafts are temporary. Copy any you want to keep before closing.
- Checks and calculations run locally without a provider. AI suggestions may contain mistakes. They cannot post transactions or send messages.

Run node check-ai.cjs for an isolated browser integration test using a mock API and fake key.
