# Consent WhatsApp Web Sender

A safe, user-controlled Chrome Extension (Manifest V3) for sending WhatsApp Web messages to your own saved or consent-based contacts from a CSV file. It runs only on `https://web.whatsapp.com/*`, uses local browser storage, and does not use a backend, paid API, contact scraping, CAPTCHA bypassing, QR-login bypassing, or rate-limit circumvention.

> Use this tool only for contacts who have given consent. Avoid bulk spam. Excessive sending may restrict your WhatsApp account.

## Folder structure

```text
whatsend/
├── manifest.json
├── popup.html
├── popup.css
├── popup.js
├── content.js
└── README.md
```

## Features

- CSV import with `name`, `phone`, and `message` columns.
- International phone validation requiring E.164-style numbers such as `+923001234567`.
- Message templates with `{name}`, `{phone}`, and `{message}` variables.
- Default message fallback when the CSV `message` value is empty.
- Manual Start button and confirmation modal before any sending begins.
- Minimum 15-second delay between messages, with recommended 30–90 seconds.
- Optional random extra delay.
- Pause, Resume, and Stop controls.
- Live progress counters for total, pending, sent, failed, and skipped records.
- Sending report table and CSV export.
- Duplicate phone numbers are skipped within the same sending session.
- Optional user-controlled daily sending limit.
- Settings are saved in `localStorage`.

## CSV format

```csv
name,phone,message
Ali,+923001234567,Hello Ali
Ahmed,+923331234567,Hello Ahmed
```

Notes:

- Phone numbers must include a leading `+` and country code.
- The extension does not scrape WhatsApp contacts.
- Keep your list limited to contacts who have explicitly opted in.

## Install and run

1. Download or clone this folder.
2. Open Google Chrome and go to `chrome://extensions`.
3. Enable **Developer Mode**.
4. Click **Load unpacked**.
5. Select this project folder.
6. Open `https://web.whatsapp.com/` in Chrome and complete the normal QR login manually.
7. Click the extension icon, import your CSV, review settings, and click **Start**.
8. Confirm the consent warning in the modal to begin.

## Testing instructions

1. Load the extension with **Developer Mode > Load unpacked**.
2. Open WhatsApp Web and make sure you are logged in with the QR code.
3. Prepare a small CSV with one or two consent-based contacts.
4. Use a delay of at least 30 seconds for safer behavior.
5. Click **Start**, confirm the modal, then test **Pause**, **Resume**, and **Stop**.
6. Confirm the report table updates and **Export Report** downloads a CSV.

## Safety and limitations

This extension intentionally keeps everything user-controlled. It opens WhatsApp Web chats using phone numbers, waits for the chat UI, inserts the message, and clicks the normal WhatsApp Web send button. It does not bypass WhatsApp protections and cannot guarantee delivery status because WhatsApp Web UI and account restrictions are controlled by WhatsApp.

If WhatsApp Web changes its page structure, selectors in `content.js` may need updates.
