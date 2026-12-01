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

- Search by patient name, Reg No, exact Patient ID, exact Diagnosis ID, or phone number.
- Register a patient with a hospital registration number, name, gender and contact details; each dated visit records age at visit, diagnosis, plan, bed number and OPD/admission record type.
- View date-ordered medical entries; click an entry tile to expand its details and attached files, grouped by date and Diagnosis ID.
- Save supported documents, spreadsheets, images, and video in this browser; view supported PDFs/images/video and download the original from the patient record or viewer.
- Open the seeded fictional diagnostic report, sample image, and animated video-preview demo on Amina Rahman's profile.
- Use `Ctrl+K` / `Cmd+K` to jump to patient search.

The seeded OPD patient and visit records are imported from the supplied workbook and include identifiable clinical information. The demo report, image, and video are synthetic placeholders. Patient metadata is stored in this browser's local storage and file contents in IndexedDB. This is a UI/workflow prototype, not a production clinical system: it does not provide server-side authentication or authorization, encrypted shared storage, malware scanning, audit logging, backups, or production privacy controls.

## Demo record shape

Patient records keep the generated demo ID separate from the hospital registration number:

```text
Patient: id, registrationNo, name, gender, phone, email, dob, createdAt
Visit:   id, diagnosisId, date, ageAtVisit, recordType, bedNo,
         diagnosis, plan, history, createdAt, attachments[]
File metadata: id, name, type, size, uploadedAt, patientId, entryId, diagnosisId
```

`ageAtVisit` is text so entries such as "6 months" can be represented. File metadata is kept with the patient/visit in local storage; the file blob is stored separately in IndexedDB using the same file ID. Supported attachments can be viewed where the browser supports the format and downloaded from the record. Browser storage is device-specific and can be cleared; it is not a secure or backed-up clinical database.
