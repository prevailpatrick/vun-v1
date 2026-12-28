# Harbor Desk

A simple web portal built with **HTML, CSS, vanilla JavaScript, and JSON**.

All data lives in browser memory and resets whenever you refresh the page. No real database, email service, or host file access is used.

## Accounts

| Role | Username | Password |
| --- | --- | --- |
| Admin | `admin` | `Admin123!` |
| User | `user1` | `User123!` |
| User | `user2` | `User123!` |

## Files

- `index.html` — Page entry point.
- `static/style.css` — Styling for the sign-in screen and workspace.
- `static/app.js` — Client-side pages, routing, and state handling.
- `static/data.js` — Starter users, shared documents, and status data.
- `static/helpers.js` — Cookie, reset-code, and document lookup helpers.
- `lab_files/seed.json` — Starter user data in JSON format.

## Note

This project is an intentionally flawed educational practice application (excluding XSS). Use it only for learning and authorized testing. All accounts, documents, and configuration entries are fake.
