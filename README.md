# Orthopedic Oncology & Musculoskeletal Tumor Patient Database demo

A lightweight browser-based prototype of the Patient Management Information System. It has no package or build dependencies.

## Run locally

From this directory, start a static server:

```powershell
python -m http.server 8000
```

Open `http://localhost:8000` in a current desktop browser.

## Online demo

The deployed demo is available at [https://pmis-sooty-nine.vercel.app](https://pmis-sooty-nine.vercel.app). The requested `pmis.vercel.app` hostname was already in use on Vercel.

## Demo sign-in

- User ID: `doctor`
- Password: `demo123`
- The demo remembers sign-in in this browser until you sign out or clear its site data. This is a convenience for the prototype, not secure authentication.

## Included flows

- Search by patient name, exact Patient ID, exact Diagnosis ID, or phone number.
- Register a patient and create generated Patient IDs and Diagnosis IDs.
- View date-ordered medical entries; click an entry tile to expand its details and attached files, grouped by date and Diagnosis ID.
- Upload supported documents, spreadsheets, images, and video; preview supported PDFs/images/video or download the original, including from the video viewer.
- Open the seeded fictional diagnostic report, sample image, and animated video-preview demo on Amina Rahman's profile.
- Use `Ctrl+K` / `Cmd+K` to jump to patient search.

The sample patient records and attachments are synthetic; the report contains placeholders and the animation is not patient footage. Patient metadata is stored in this browser's local storage and file contents in IndexedDB. This is a UI/workflow prototype, not a production clinical system: it does not provide server-side authentication or authorization, encrypted shared storage, malware scanning, audit logging, backups, or production privacy controls. Do not enter real patient data.
