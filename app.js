(function () {
  "use strict";

  const STORAGE_KEY = "pmis-demo-patients-v2";
  const SESSION_STORAGE_KEY = "pmis-demo-session-v1";
  const USERS_STORAGE_KEY = "pmis-demo-users-v1";
  const DB_NAME = "pmis-demo-files-v1";
  const MAX_FILE_BYTES = 25 * 1024 * 1024;
  const ALLOWED_EXTENSIONS = new Set([
    "doc", "docx", "pdf", "ppt", "pptx", "xls", "xlsx", "csv",
    "jpg", "jpeg", "png", "gif", "bmp", "webp",
    "mp4", "webm", "mov", "avi"
  ]);
  const app = document.getElementById("app");
  const state = {
    user: null,
    page: "dashboard",
    searchMode: "name",
    query: "",
    patientId: null,
    listQuery: "",
    listDateFrom: "",
    listDateTo: "",
    modal: null,
    objectUrls: [],
    pendingFiles: [],
    demoVideoAnimation: null,
    expandedEntryIds: new Set()
  };
  let databasePromise;
  let demoAssetsPromise;
  let searchTimer;

  const svg = {
    search: "⌕", home: "⌂", patients: "♧", plus: "+", calendar: "▦",
    file: "▤", logout: "↪", close: "×", arrow: "→", shield: "◇"
  };

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (char) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
    });
  }

  function initials(name) {
    return String(name || "?").trim().split(/\s+/).slice(0, 2).map(function (part) {
      return part.charAt(0).toUpperCase();
    }).join("");
  }

  function userAvatar(className) {
    return state.user.image
      ? `<img class="${className} avatar-photo" src="${escapeHtml(state.user.image)}" alt="${escapeHtml(state.user.name)} profile photo" />`
      : `<span class="${className}">${initials(state.user.name)}</span>`;
  }

  function formatDate(value, options) {
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return escapeHtml(value);
    return new Intl.DateTimeFormat("en", options || { day: "numeric", month: "short", year: "numeric" }).format(date);
  }

  function prettySize(bytes) {
    if (bytes < 1024 * 1024) return Math.max(1, Math.round(bytes / 1024)) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  }

  function seedPatients() {
    // OPD workbook seed: 285 visits, grouped by registration number.
    return [
      {
            "id": "PT-OPD-0001",
            "registrationNo": "808304",
            "name": "Amena",
            "phone": "01340805977",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0001",
                        "diagnosisId": "DG-OPD-0001",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "48",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Fibrous displacia Rt Proximal femur",
                        "plan": "Curettage with PFN A2",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0058",
                        "diagnosisId": "DG-OPD-0058",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "48",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Fibrous dysplacia Rt proximal femur",
                        "plan": "Curettage PFN A2",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0002",
            "registrationNo": "774208",
            "name": "Abdus Salam",
            "phone": "01304085874",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0002",
                        "diagnosisId": "DG-OPD-0002",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "24",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Chondonixoid Fibroma Lt distal femur",
                        "plan": "CNB, ABC, BM Cement",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0003",
            "registrationNo": "871329",
            "name": "Hujaifa",
            "phone": "01716505170",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0003",
                        "diagnosisId": "DG-OPD-0003",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "10",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Fiborus desplasia (Shaft of Rt Tibia)",
                        "plan": "Contact MRI, CNB",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0053",
                        "diagnosisId": "DG-OPD-0053",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "10",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Fibrous dysplacia (Shaft of Rt tibia)",
                        "plan": "MRI, CNB",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0132",
                        "diagnosisId": "DG-OPD-0132",
                        "date": "2026-09-02T12:00:00.000Z",
                        "ageAtVisit": "10",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Bony Tissue from shaft of Rt tibia ,biopsy",
                        "plan": "1 Month after followup",
                        "createdAt": "2026-09-02T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0004",
            "registrationNo": "871374",
            "name": "Shariatullah",
            "phone": "01862618188",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0004",
                        "diagnosisId": "DG-OPD-0004",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "36",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Osteolatic lesin (Lt femur head)",
                        "plan": "CNB",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0005",
            "registrationNo": "871333",
            "name": "Razia Sultana",
            "phone": "01838626977",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0005",
                        "diagnosisId": "DG-OPD-0005",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "35",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Path # Femur",
                        "plan": "CNB",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0006",
            "registrationNo": "833285",
            "name": "Muzahid",
            "phone": "01720285461",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0006",
                        "diagnosisId": "DG-OPD-0006",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "18",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Exostoris tibia (distal)",
                        "plan": "MRI,CNB",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0057",
                        "diagnosisId": "DG-OPD-0057",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "18",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Exostosis in tibia (Distal)",
                        "plan": "Extra Exision",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0007",
            "registrationNo": "871354",
            "name": "Sazid",
            "phone": "01758419849",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0007",
                        "diagnosisId": "DG-OPD-0007",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "15",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Synovial osteochadlysis (Rt leg)",
                        "plan": "",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0076",
                        "diagnosisId": "DG-OPD-0076",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "15",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Synovial osteochondomatics (Rt Knee)",
                        "plan": "",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0008",
            "registrationNo": "824716",
            "name": "Zihad",
            "phone": "01815323592",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0008",
                        "diagnosisId": "DG-OPD-0008",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "15",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Suspected osteomyehm lt distal Humer",
                        "plan": "3 Months after following",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0047",
                        "diagnosisId": "DG-OPD-0047",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "15",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Suspected osteomyehm Lt distal Humer",
                        "plan": "3 months after following",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0261",
                        "diagnosisId": "DG-OPD-0261",
                        "date": "2026-10-14T12:00:00.000Z",
                        "ageAtVisit": "15",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteolutics of Rt distal humerous",
                        "plan": "X ray",
                        "createdAt": "2026-10-14T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0009",
            "registrationNo": "791371",
            "name": "Sobuj",
            "phone": "01777923240",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0009",
                        "diagnosisId": "DG-OPD-0009",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "15",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Suspected ABC Rt proximal Hurum",
                        "plan": "core- Biopsy",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0054",
                        "diagnosisId": "DG-OPD-0054",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "15",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Suspected ABC Rt Proximal Humer",
                        "plan": "Core Biopsy, Curettage & fibular shaft",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0010",
            "registrationNo": "801756",
            "name": "Tahmida",
            "phone": "01864932862",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0010",
                        "diagnosisId": "DG-OPD-0010",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "5",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "ABC Lt clavicle",
                        "plan": "Curettage with Bone Graft",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0011",
            "registrationNo": "644572",
            "name": "Arafat",
            "phone": "01723351469",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0011",
                        "diagnosisId": "DG-OPD-0011",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "35",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "GCT (lt Proximal humerous)",
                        "plan": "MRI,core Biopsy, GCT",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0012",
            "registrationNo": "871327",
            "name": "Md. Abdul Aziz",
            "phone": "01961931142",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0012",
                        "diagnosisId": "DG-OPD-0012",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "44",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Recurrent chonosarcoma (Rt Proximal Humerous) HPO EPR",
                        "plan": "",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0013",
            "registrationNo": "863555",
            "name": "Shohidul Islam",
            "phone": "01914646187",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0013",
                        "diagnosisId": "DG-OPD-0013",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "55",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Inhamuscla upoma",
                        "plan": "CNB",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0155",
                        "diagnosisId": "DG-OPD-0155",
                        "date": "2026-09-09T12:00:00.000Z",
                        "ageAtVisit": "55",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "swelling in Lt arm",
                        "plan": "CNB",
                        "createdAt": "2026-09-09T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0014",
            "registrationNo": "871403",
            "name": "Kajol",
            "phone": "01743961833",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0014",
                        "diagnosisId": "DG-OPD-0014",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "40",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteolytic lesin on Lt Proximal tibia,",
                        "plan": "CNB",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0015",
            "registrationNo": "857115",
            "name": "Md Nazmul",
            "phone": "01877649851",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0015",
                        "diagnosisId": "DG-OPD-0015",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "30",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Recurrent GCT Rt distal femur with bone cement in leg",
                        "plan": "MRI",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0016",
            "registrationNo": "871391",
            "name": "Riazul Islam",
            "phone": "01707245002",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0016",
                        "diagnosisId": "DG-OPD-0016",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "24",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "High state malignant Rt elbow, indivisual medical epicondyle humerous (Rt)",
                        "plan": "WLE of distal humerous & Proximal Ulna with EPR/ Mid arm Asputation",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0017",
            "registrationNo": "864913",
            "name": "Kulsum",
            "phone": "01743108481",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0017",
                        "diagnosisId": "DG-OPD-0017",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "40",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "GCT distal tibia pathological lt",
                        "plan": "WLE bone hamport Ikzaawv, pt wishes amputatin",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0078",
                        "diagnosisId": "DG-OPD-0078",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "40",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "GCT distal tibia pathological Lt",
                        "plan": "BKA",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0018",
            "registrationNo": "871493",
            "name": "Akul Islam",
            "phone": "01748095466",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0018",
                        "diagnosisId": "DG-OPD-0018",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "26",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "GCT/ABC (Rt femoral head & necle",
                        "plan": "CNB",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0062",
                        "diagnosisId": "DG-OPD-0062",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "26",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "GCT/ABC (Rt Femoral head & nrcle",
                        "plan": "CNB",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0019",
            "registrationNo": "746191",
            "name": "Raihan",
            "phone": "01929093958",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0019",
                        "diagnosisId": "DG-OPD-0019",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "17",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Exostoris in Rt tibia (distal)",
                        "plan": "Exessim syndematri sense",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0020",
            "registrationNo": "825646",
            "name": "Hakimur",
            "phone": "01766538650",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0020",
                        "diagnosisId": "DG-OPD-0020",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "19",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Pavis & swelly Rt Keu",
                        "plan": "Synomal Biopsy",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0117",
                        "diagnosisId": "DG-OPD-0117",
                        "date": "2026-08-12T12:00:00.000Z",
                        "ageAtVisit": "19",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "",
                        "plan": "synoval biopsy",
                        "createdAt": "2026-08-12T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0247",
                        "diagnosisId": "DG-OPD-0247",
                        "date": "2026-10-07T12:00:00.000Z",
                        "ageAtVisit": "19",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Pavn and swelling Rt knee",
                        "plan": "open synonal biopsy",
                        "createdAt": "2026-10-07T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0021",
            "registrationNo": "863645",
            "name": "Mahima",
            "phone": "01960705493",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0021",
                        "diagnosisId": "DG-OPD-0021",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "9",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteolyticlesin on (Lt) Proximal femur",
                        "plan": "CNB",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0022",
            "registrationNo": "841271",
            "name": "Sukkur Ali",
            "phone": "01945135523",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0022",
                        "diagnosisId": "DG-OPD-0022",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "46",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteolytic lesin (Rt Scopola)",
                        "plan": "MRI, CNB",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0023",
            "registrationNo": "822997",
            "name": "Rakib",
            "phone": "01633574563",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0023",
                        "diagnosisId": "DG-OPD-0023",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "22",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Recurrent Newfibron Lt back lt femur and proximal tibia",
                        "plan": "MRI, I AKA",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0061",
                        "diagnosisId": "DG-OPD-0061",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "18",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Recurrent newfibron with Lt back lt femur and proximal tibia",
                        "plan": "MRI, AKA",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0024",
            "registrationNo": "871601",
            "name": "Mostakim",
            "phone": "01732615228",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0024",
                        "diagnosisId": "DG-OPD-0024",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "12",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "swelling in Lt knee",
                        "plan": "MRI, CNB",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0025",
            "registrationNo": "650426",
            "name": "Tarek",
            "phone": "01921125617",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0025",
                        "diagnosisId": "DG-OPD-0025",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "35",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "",
                        "plan": "X-ray",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0026",
            "registrationNo": "759787",
            "name": "Fatema",
            "phone": "01779940871",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0026",
                        "diagnosisId": "DG-OPD-0026",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "13",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "recurrent spinde ccy sarcoma Rt Proximal tibia",
                        "plan": "PET, CNB",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0027",
            "registrationNo": "871326",
            "name": "Khadiza Akter",
            "phone": "01720101800",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0027",
                        "diagnosisId": "DG-OPD-0027",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "43",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Pesiprothetu joint infection",
                        "plan": "Pt wishes AKA",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0082",
                        "diagnosisId": "DG-OPD-0082",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "43",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Peniprolithetee joint infection",
                        "plan": "AKA",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0028",
            "registrationNo": "871456",
            "name": "Mou",
            "phone": "01725690301",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0028",
                        "diagnosisId": "DG-OPD-0028",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "10",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "soft tissue tumer(Lt Posteomedical Ankle)",
                        "plan": "",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0029",
            "registrationNo": "732766",
            "name": "Shohel",
            "phone": "01744694863",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0029",
                        "diagnosisId": "DG-OPD-0029",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "14",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Adamantinoma (shaft of Lt tibia)",
                        "plan": "CNB",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0030",
            "registrationNo": "801582",
            "name": "Habib",
            "phone": "01581749156",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0030",
                        "diagnosisId": "DG-OPD-0030",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "14",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteolytic lession Lt tibia",
                        "plan": "CNB",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0031",
            "registrationNo": "870848",
            "name": "Sukkur Ali",
            "phone": "01793519106",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0031",
                        "diagnosisId": "DG-OPD-0031",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "60",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "multiple osteolytic lesin (Lt humerous, scepula), pathological fracture (Lt humerous)",
                        "plan": "Contact MRI, CNB",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0109",
                        "diagnosisId": "DG-OPD-0109",
                        "date": "2026-08-12T12:00:00.000Z",
                        "ageAtVisit": "60",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Multiple osteolytic lession (Lt humerous, scepule with pathological fracture (Lt humerous)",
                        "plan": "Contact MRI, CNB, Ref to NICRH",
                        "createdAt": "2026-08-12T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0032",
            "registrationNo": "841715",
            "name": "Kakoly Akter",
            "phone": "01336245557",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0032",
                        "diagnosisId": "DG-OPD-0032",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "23",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "soft tissue tumer(Rt Mid Arm)",
                        "plan": "CNB",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0033",
            "registrationNo": "849291",
            "name": "Khadiza Nur",
            "phone": "01839763994",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0033",
                        "diagnosisId": "DG-OPD-0033",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "19",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "chondonixoid Fibroma",
                        "plan": "CNB",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0112",
                        "diagnosisId": "DG-OPD-0112",
                        "date": "2026-08-12T12:00:00.000Z",
                        "ageAtVisit": "19",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "chondonixoid fibourus",
                        "plan": "3 months follow up",
                        "createdAt": "2026-08-12T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0034",
            "registrationNo": "821178",
            "name": "Sohana",
            "phone": "01917143427",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0034",
                        "diagnosisId": "DG-OPD-0034",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "10",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Pathological Rt proximal humerous with osteolutic lesin",
                        "plan": "MRI, CNB",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0111",
                        "diagnosisId": "DG-OPD-0111",
                        "date": "2026-08-12T12:00:00.000Z",
                        "ageAtVisit": "10",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Pathological Rt Proximal Humerous with osteolytic lesion",
                        "plan": "MRI, CNB",
                        "createdAt": "2026-08-12T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0035",
            "registrationNo": "863273",
            "name": "Hasan",
            "phone": "01608811085",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0035",
                        "diagnosisId": "DG-OPD-0035",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "65",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Large softtissue tumer (Lt theigh)",
                        "plan": "CNB",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0036",
            "registrationNo": "866961",
            "name": "Delwar Hossain",
            "phone": "01960672914",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0036",
                        "diagnosisId": "DG-OPD-0036",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "35",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "sarcoma of Rt Theigh",
                        "plan": "AKA",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0037",
            "registrationNo": "841680",
            "name": "Mahmud Hasan",
            "phone": "01686801471",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0037",
                        "diagnosisId": "DG-OPD-0037",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "21",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "OS Rt distal femur",
                        "plan": "CNB",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0038",
            "registrationNo": "849146",
            "name": "Nur Parveen Reshmi",
            "phone": "01788838807",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0038",
                        "diagnosisId": "DG-OPD-0038",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "18",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Recureent GCT (Rt distal tibia)",
                        "plan": "renowal of cement & antibionic washout",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0083",
                        "diagnosisId": "DG-OPD-0083",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "18",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Recurrent GCT (Rt Prox tibia)",
                        "plan": "renewal of cement & antibiotic washout",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0039",
            "registrationNo": "871663",
            "name": "Nazma Begum",
            "phone": "01714776531",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0039",
                        "diagnosisId": "DG-OPD-0039",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "43",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "H/O recurrent soft tissue tumer, excision of tumer elxwhere",
                        "plan": "contact MRI, Incisional Biopsy",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0066",
                        "diagnosisId": "DG-OPD-0066",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "43",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Soft tissue tumer in Rt foot",
                        "plan": "contact MRI, Biopsy",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0119",
                        "diagnosisId": "DG-OPD-0119",
                        "date": "2026-08-12T12:00:00.000Z",
                        "ageAtVisit": "43",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Soft tissue tumer in Rt foot",
                        "plan": "MRI, Incisional Biopsy",
                        "createdAt": "2026-08-12T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0040",
            "registrationNo": "872101",
            "name": "Md. Shadin Sheikh",
            "phone": "01739372124",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0040",
                        "diagnosisId": "DG-OPD-0040",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "36",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteochondosarcoma (Lt distal Femur)",
                        "plan": "Curetrage & BC",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0059",
                        "diagnosisId": "DG-OPD-0059",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "36",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteochondosarcoma (Lt distal femur)",
                        "plan": "Curettage & BC",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0041",
            "registrationNo": "871346",
            "name": "Shahidul Islam",
            "phone": "01991275913",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0041",
                        "diagnosisId": "DG-OPD-0041",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "30",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "GCT",
                        "plan": "Inj: Denosumal",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0042",
            "registrationNo": "871820",
            "name": "Saifa",
            "phone": "01720333344",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0042",
                        "diagnosisId": "DG-OPD-0042",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "3",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteolytic lesin on Lt distal femur",
                        "plan": "open Biopsy",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0043",
            "registrationNo": "866726",
            "name": "Atifa",
            "phone": "01706243130",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0043",
                        "diagnosisId": "DG-OPD-0043",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "16",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteolytic lesion in lt proximal humerous",
                        "plan": "CNB",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0044",
            "registrationNo": "871943",
            "name": "Mostakim",
            "phone": "01732615228",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0044",
                        "diagnosisId": "DG-OPD-0044",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "12",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "suspected osteosarcoma on Lt distal femur",
                        "plan": "",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0045",
            "registrationNo": "517386",
            "name": "Md. Abul Kalam Azad",
            "phone": "01833268131",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-22T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0045",
                        "diagnosisId": "DG-OPD-0045",
                        "date": "2026-07-22T12:00:00.000Z",
                        "ageAtVisit": "40",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteolytic lesion at Rt distal shaft of femur",
                        "plan": "Repeat open biopsy",
                        "createdAt": "2026-07-22T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0046",
            "registrationNo": "875427",
            "name": "Mubassir",
            "phone": "01917642058",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-29T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0046",
                        "diagnosisId": "DG-OPD-0046",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "4",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Exostosis in Lt ulna",
                        "plan": "?Exesion",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0047",
            "registrationNo": "863542",
            "name": "Marufa",
            "phone": "01338760667",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-29T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0048",
                        "diagnosisId": "DG-OPD-0048",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "8",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "PNET/ Ewings sarcoma in Rt foot",
                        "plan": "Imunohistochemistry",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0048",
            "registrationNo": "252225",
            "name": "Tanvir",
            "phone": "01905171998",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-29T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0049",
                        "diagnosisId": "DG-OPD-0049",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "10",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "EPE lt Exostosis CPN palsy",
                        "plan": "TP to dersum",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0049",
            "registrationNo": "841893",
            "name": "Joty Sikder",
            "phone": "01724714214",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-29T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0050",
                        "diagnosisId": "DG-OPD-0050",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "8",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "H/o surgery in Lt leg now H/o pathological lt Pt han LLBS",
                        "plan": "PTB Cont, Core Biopsy",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0203",
                        "diagnosisId": "DG-OPD-0203",
                        "date": "2026-09-23T12:00:00.000Z",
                        "ageAtVisit": "8",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "FD, implant in situ (opusted)",
                        "plan": "Follow up after 1 months",
                        "createdAt": "2026-09-23T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0050",
            "registrationNo": "258493",
            "name": "Shakira",
            "phone": "01832392865",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-29T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0051",
                        "diagnosisId": "DG-OPD-0051",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "11",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Cheruc OM in proximal tibia",
                        "plan": "Curettage / Zneision biopsy",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0051",
            "registrationNo": "796576",
            "name": "Ibrahim Khalil",
            "phone": "01322105861",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-29T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0052",
                        "diagnosisId": "DG-OPD-0052",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "22",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Fibrous dysplacia of tibia - post of",
                        "plan": "injection denosis",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0052",
            "registrationNo": "801656",
            "name": "Rubel",
            "phone": "01781261759",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-29T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0055",
                        "diagnosisId": "DG-OPD-0055",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "27",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Polyosteotic FD involiting lt humerous and sladin",
                        "plan": "Curettage & fibular shaft",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0126",
                        "diagnosisId": "DG-OPD-0126",
                        "date": "2026-09-02T12:00:00.000Z",
                        "ageAtVisit": "27",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Polysteotic FD involbing Lt humerous and sladin",
                        "plan": "Curtetage & Fibular Shaft",
                        "createdAt": "2026-09-02T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0053",
            "registrationNo": "801750",
            "name": "Tahmida",
            "phone": "01864932862",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-29T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0056",
                        "diagnosisId": "DG-OPD-0056",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "5",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "ABC Lt clavicle",
                        "plan": "Curettage with bone graft",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0054",
            "registrationNo": "872551",
            "name": "Sayed",
            "phone": "01788342703",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-29T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0060",
                        "diagnosisId": "DG-OPD-0060",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "55",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "sarcoma of Lt pubis",
                        "plan": "CNB",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0055",
            "registrationNo": "874373",
            "name": "Rumon Islam",
            "phone": "01721273103",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-29T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0063",
                        "diagnosisId": "DG-OPD-0063",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "14",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Ch. Osteomyelihs of femur",
                        "plan": "CNB",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0056",
            "registrationNo": "879323",
            "name": "Abdur Rahman",
            "phone": "01907087141",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-29T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0064",
                        "diagnosisId": "DG-OPD-0064",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "14",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Ewings sarcoma Rt distal tibia",
                        "plan": "chemoterm, MRI of rt distal tibia conlnst",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0057",
            "registrationNo": "879555",
            "name": "Rezowana",
            "phone": "01711388583",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-29T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0065",
                        "diagnosisId": "DG-OPD-0065",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "15",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Exoxtosis Rt distal femur",
                        "plan": "Exision",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0058",
            "registrationNo": "878090",
            "name": "Amin",
            "phone": "01638883271",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-29T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0067",
                        "diagnosisId": "DG-OPD-0067",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "28",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteolytic lesin on RT distal femur",
                        "plan": "CNB",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0059",
            "registrationNo": "879450",
            "name": "Tanjm Sarkar",
            "phone": "01736741097",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-29T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0068",
                        "diagnosisId": "DG-OPD-0068",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "13",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "fiborous dysplacia in Rt humerous",
                        "plan": "CNB",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0060",
            "registrationNo": "979350",
            "name": "Nasir Uddin",
            "phone": "01766343903",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-29T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0069",
                        "diagnosisId": "DG-OPD-0069",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "30",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Recurrent GCT (Rt Prox tibia)",
                        "plan": "CNB",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0061",
            "registrationNo": "878743",
            "name": "Nishad Ahmed Alif",
            "phone": "01999703342",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-29T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0070",
                        "diagnosisId": "DG-OPD-0070",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "13",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Multiple osteochondomatisis (Lt knee) both sholder lt knee",
                        "plan": "Exision of layof one",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0062",
            "registrationNo": "879460",
            "name": "Md Ferdous Hossain",
            "phone": "01894217319",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-29T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0071",
                        "diagnosisId": "DG-OPD-0071",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "24",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteolytic lesin on RT cubaid",
                        "plan": "biopsy",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0063",
            "registrationNo": "879583",
            "name": "Mim",
            "phone": "01318573892",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-29T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0072",
                        "diagnosisId": "DG-OPD-0072",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "6 Mth",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteolytic lesin on RT distal femur",
                        "plan": "CNB",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0064",
            "registrationNo": "879443",
            "name": "Affan",
            "phone": "01748907112",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-29T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0073",
                        "diagnosisId": "DG-OPD-0073",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "6",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Mixed lesinion on shaft of tibia",
                        "plan": "MRI,CNB",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0065",
            "registrationNo": "874561",
            "name": "Sajol",
            "phone": "01350811562",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-29T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0074",
                        "diagnosisId": "DG-OPD-0074",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "12",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Exostosis in Lt Femur",
                        "plan": "Exision",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0066",
            "registrationNo": "879433",
            "name": "Razia",
            "phone": "01735150232",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-29T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0075",
                        "diagnosisId": "DG-OPD-0075",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "32",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Ewings sarcoma Lt Proximal tibia with 7 cycle NACT",
                        "plan": "AKA",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0067",
            "registrationNo": "152954",
            "name": "Taslima",
            "phone": "01781897478",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-29T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0077",
                        "diagnosisId": "DG-OPD-0077",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "17",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "suspected recurrent GCT Lt Distal femur",
                        "plan": "CNB for confermation recurrent",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0068",
            "registrationNo": "872920",
            "name": "Radita",
            "phone": "01706543838",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-29T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0079",
                        "diagnosisId": "DG-OPD-0079",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "18",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteolytic lesin Lt proximal humerous",
                        "plan": "MRI,CNB",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0251",
                        "diagnosisId": "DG-OPD-0251",
                        "date": "2026-10-07T12:00:00.000Z",
                        "ageAtVisit": "18",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Osteolytic lession Rt Proximal Humerous",
                        "plan": "MRI, CNB, Core biopsy",
                        "createdAt": "2026-10-07T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0069",
            "registrationNo": "825156",
            "name": "Yasin",
            "phone": "01813320804",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-29T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0080",
                        "diagnosisId": "DG-OPD-0080",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "53",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "chasic on (Rt Proximal femur), pathological fracture",
                        "plan": "RHA",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0070",
            "registrationNo": "760000",
            "name": "Zihad",
            "phone": "01317111499",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-29T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0081",
                        "diagnosisId": "DG-OPD-0081",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "2",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "non ossifling fiborous Rt distal femur",
                        "plan": "conservative",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0071",
            "registrationNo": "879656",
            "name": "Emon",
            "phone": "",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-29T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0084",
                        "diagnosisId": "DG-OPD-0084",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "30",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "GCT Lt head of 5th metaipwr",
                        "plan": "CNB",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0072",
            "registrationNo": "740563",
            "name": "Abdullah",
            "phone": "01735898220",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-29T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0085",
                        "diagnosisId": "DG-OPD-0085",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "15",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "GCT (Rt 4th MCB",
                        "plan": "MRI",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0073",
            "registrationNo": "762935",
            "name": "Montasir",
            "phone": "01863460654",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-29T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0086",
                        "diagnosisId": "DG-OPD-0086",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "19",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "ABC Of distal ulna",
                        "plan": "curttage Iliac crest bone graft",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0074",
            "registrationNo": "825534",
            "name": "Siam",
            "phone": "01716991103",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-29T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0087",
                        "diagnosisId": "DG-OPD-0087",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "13",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "NOF of Lt tibia",
                        "plan": "Curettage fibular ,ACB4",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0134",
                        "diagnosisId": "DG-OPD-0134",
                        "date": "2026-09-02T12:00:00.000Z",
                        "ageAtVisit": "13",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "NOF Of Lt tibia",
                        "plan": "Curetage fibular craft, ACB4",
                        "createdAt": "2026-09-02T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0075",
            "registrationNo": "876776",
            "name": "Akash",
            "phone": "01304609721",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-29T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0088",
                        "diagnosisId": "DG-OPD-0088",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "21",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Exostosis rt proximal femur",
                        "plan": "Excision",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0076",
            "registrationNo": "878746",
            "name": "Tasfia",
            "phone": "",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-29T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0089",
                        "diagnosisId": "DG-OPD-0089",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "7",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "HME",
                        "plan": "Excision",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0077",
            "registrationNo": "879964",
            "name": "Razia Sultana",
            "phone": "01819499673",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-29T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0090",
                        "diagnosisId": "DG-OPD-0090",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "35",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteosarcoma (shaft of lt femur), pathological febolar(shaft of lt femur)",
                        "plan": "Open Biopsy",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0078",
            "registrationNo": "879990",
            "name": "Tufa",
            "phone": "01776262049",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-29T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0091",
                        "diagnosisId": "DG-OPD-0091",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "20",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "os",
                        "plan": "CNB",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0079",
            "registrationNo": "849919",
            "name": "Saidunnesa",
            "phone": "01745217259",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-29T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0092",
                        "diagnosisId": "DG-OPD-0092",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "65",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Exostis (Lt distal ulna)",
                        "plan": "Excosion",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0160",
                        "diagnosisId": "DG-OPD-0160",
                        "date": "2026-09-09T12:00:00.000Z",
                        "ageAtVisit": "65",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Exostosis in distal ulna",
                        "plan": "Exicion",
                        "createdAt": "2026-09-09T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0080",
            "registrationNo": "760008",
            "name": "Amir Hamza",
            "phone": "01304930318",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-29T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0093",
                        "diagnosisId": "DG-OPD-0093",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "25",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Suspected enchondosarcoma rt MCB",
                        "plan": "CNB",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0139",
                        "diagnosisId": "DG-OPD-0139",
                        "date": "2026-09-02T12:00:00.000Z",
                        "ageAtVisit": "25",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Enchondosarcoma",
                        "plan": "Curetage follow by ABG",
                        "createdAt": "2026-09-02T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0081",
            "registrationNo": "880004",
            "name": "Sanjida Akter",
            "phone": "01704737572",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-29T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0094",
                        "diagnosisId": "DG-OPD-0094",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "14",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "recurrent tumer in Rt Humerous",
                        "plan": "CNB",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0082",
            "registrationNo": "872046",
            "name": "Murad Hossen",
            "phone": "01942416675",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-07-29T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0095",
                        "diagnosisId": "DG-OPD-0095",
                        "date": "2026-07-29T12:00:00.000Z",
                        "ageAtVisit": "13",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteolytic lesin Rt distal tibia",
                        "plan": "CNB",
                        "createdAt": "2026-07-29T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0083",
            "registrationNo": "863536",
            "name": "Abdur Bashed",
            "phone": "01744979499",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-08-12T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0096",
                        "diagnosisId": "DG-OPD-0096",
                        "date": "2026-08-12T12:00:00.000Z",
                        "ageAtVisit": "55",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "pleomorfic sarcoma/undiffentiated sarcoma (Rt)",
                        "plan": "core biopsy,WLE with EPR",
                        "createdAt": "2026-08-12T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0084",
            "registrationNo": "894398",
            "name": "Manik",
            "phone": "01738828668",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-08-12T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0097",
                        "diagnosisId": "DG-OPD-0097",
                        "date": "2026-08-12T12:00:00.000Z",
                        "ageAtVisit": "19",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Exostosis Rt proximal fibula",
                        "plan": "Extrapenostal Exesion",
                        "createdAt": "2026-08-12T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0123",
                        "diagnosisId": "DG-OPD-0123",
                        "date": "2026-09-02T12:00:00.000Z",
                        "ageAtVisit": "19",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Exostosis Rt proximal Fibula",
                        "plan": "Extrapenosted Ex",
                        "createdAt": "2026-09-02T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0149",
                        "diagnosisId": "DG-OPD-0149",
                        "date": "2026-09-02T12:00:00.000Z",
                        "ageAtVisit": "19",
                        "recordType": "Admitted",
                        "bedNo": "701",
                        "history": "",
                        "diagnosis": "Exostosis Rt proximal Fibula",
                        "plan": "Extrapenosted Ex",
                        "createdAt": "2026-09-02T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0085",
            "registrationNo": "889277",
            "name": "Munni Akter",
            "phone": "01710290105",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-08-12T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0098",
                        "diagnosisId": "DG-OPD-0098",
                        "date": "2026-08-12T12:00:00.000Z",
                        "ageAtVisit": "38",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Osteolytic lesion (Rt distal tibia)",
                        "plan": "Biopsy",
                        "createdAt": "2026-08-12T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0086",
            "registrationNo": "849200",
            "name": "Jisan Mia",
            "phone": "01763722584",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-08-12T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0099",
                        "diagnosisId": "DG-OPD-0099",
                        "date": "2026-08-12T12:00:00.000Z",
                        "ageAtVisit": "14",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Osteolytic lesion (Lt shaft tibia)",
                        "plan": "CNB",
                        "createdAt": "2026-08-12T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0087",
            "registrationNo": "846130",
            "name": "Nazma",
            "phone": "01880524679",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-08-12T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0100",
                        "diagnosisId": "DG-OPD-0100",
                        "date": "2026-08-12T12:00:00.000Z",
                        "ageAtVisit": "40",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Newcofisarcoma/fibours histocytone Lt distal tibia",
                        "plan": "cnb",
                        "createdAt": "2026-08-12T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0088",
            "registrationNo": "837192",
            "name": "Sharmin",
            "phone": "01724715992",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-08-12T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0101",
                        "diagnosisId": "DG-OPD-0101",
                        "date": "2026-08-12T12:00:00.000Z",
                        "ageAtVisit": "30",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "suspected recurrent GCT Rt Proximal radar",
                        "plan": "MRI, Core Biopsy",
                        "createdAt": "2026-08-12T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0128",
                        "diagnosisId": "DG-OPD-0128",
                        "date": "2026-09-02T12:00:00.000Z",
                        "ageAtVisit": "30",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Suspected recurrent FD/ABC Rt Proximal radin",
                        "plan": "Core Biopsy, Excision & Bone saft",
                        "createdAt": "2026-09-02T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0089",
            "registrationNo": "885572",
            "name": "Mariom",
            "phone": "01869721489",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-08-12T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0102",
                        "diagnosisId": "DG-OPD-0102",
                        "date": "2026-08-12T12:00:00.000Z",
                        "ageAtVisit": "11",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "ABC (Rt distal tibia)",
                        "plan": "CNB",
                        "createdAt": "2026-08-12T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0090",
            "registrationNo": "894484",
            "name": "Mansura",
            "phone": "01762774991",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-08-12T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0103",
                        "diagnosisId": "DG-OPD-0103",
                        "date": "2026-08-12T12:00:00.000Z",
                        "ageAtVisit": "30",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "suspected GCT Lt Proximal tibia",
                        "plan": "core biopsy",
                        "createdAt": "2026-08-12T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0091",
            "registrationNo": "894470",
            "name": "Arafat Hossain",
            "phone": "01873361690",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-08-12T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0104",
                        "diagnosisId": "DG-OPD-0104",
                        "date": "2026-08-12T12:00:00.000Z",
                        "ageAtVisit": "18",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "small osteosarcma small bacler (Rt distal femur)",
                        "plan": "ref to asthospic for opinion",
                        "createdAt": "2026-08-12T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0092",
            "registrationNo": "894495",
            "name": "Sherin Akter",
            "phone": "01916351357",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-08-12T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0105",
                        "diagnosisId": "DG-OPD-0105",
                        "date": "2026-08-12T12:00:00.000Z",
                        "ageAtVisit": "27",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Recurrentsynovial sarcoma (Rt Elbow)",
                        "plan": "WLE+Frozen section Biopsy",
                        "createdAt": "2026-08-12T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0093",
            "registrationNo": "893160",
            "name": "Rifat",
            "phone": "01995658370",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-08-12T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0106",
                        "diagnosisId": "DG-OPD-0106",
                        "date": "2026-08-12T12:00:00.000Z",
                        "ageAtVisit": "16",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteoclenatic lession in Lt",
                        "plan": "MRI, CNB",
                        "createdAt": "2026-08-12T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0094",
            "registrationNo": "894536",
            "name": "Hanif Islam",
            "phone": "01748539725",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-08-12T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0107",
                        "diagnosisId": "DG-OPD-0107",
                        "date": "2026-08-12T12:00:00.000Z",
                        "ageAtVisit": "38",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Recurrent Pelnic sarcoma (Lt)",
                        "plan": "Ref to NICRH,Mohakhali",
                        "createdAt": "2026-08-12T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0095",
            "registrationNo": "757667",
            "name": "Monzila",
            "phone": "01705914589",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-08-12T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0108",
                        "diagnosisId": "DG-OPD-0108",
                        "date": "2026-08-12T12:00:00.000Z",
                        "ageAtVisit": "24",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "gct rt distal radus pot",
                        "plan": "mri core biopsy",
                        "createdAt": "2026-08-12T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0096",
            "registrationNo": "894450",
            "name": "Shaheda",
            "phone": "01931238905",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-08-12T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0110",
                        "diagnosisId": "DG-OPD-0110",
                        "date": "2026-08-12T12:00:00.000Z",
                        "ageAtVisit": "51",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Painful sweiling",
                        "plan": "MRI, CNB",
                        "createdAt": "2026-08-12T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0097",
            "registrationNo": "894936",
            "name": "Yusara",
            "phone": "01740404063",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-08-12T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0113",
                        "diagnosisId": "DG-OPD-0113",
                        "date": "2026-08-12T12:00:00.000Z",
                        "ageAtVisit": "8",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteolytic lesin (Lt Proximal Humerous), ABC/SBC",
                        "plan": "ABC (Lt Proximal Humerous)",
                        "createdAt": "2026-08-12T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0098",
            "registrationNo": "889535",
            "name": "Hasan",
            "phone": "01943849718",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-08-12T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0114",
                        "diagnosisId": "DG-OPD-0114",
                        "date": "2026-08-12T12:00:00.000Z",
                        "ageAtVisit": "18",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Lesin in Lt Femur",
                        "plan": "CNB",
                        "createdAt": "2026-08-12T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0099",
            "registrationNo": "894722",
            "name": "Rimon",
            "phone": "01891589462",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-08-12T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0115",
                        "diagnosisId": "DG-OPD-0115",
                        "date": "2026-08-12T12:00:00.000Z",
                        "ageAtVisit": "20",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "GCT Lt Proximal femur",
                        "plan": "CNB",
                        "createdAt": "2026-08-12T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0151",
                        "diagnosisId": "DG-OPD-0151",
                        "date": "2026-09-02T12:00:00.000Z",
                        "ageAtVisit": "20",
                        "recordType": "Admitted",
                        "bedNo": "702",
                        "history": "",
                        "diagnosis": "GCT (Lt Proximal Femur)",
                        "plan": "Extended curetage ,DHS, cement",
                        "createdAt": "2026-09-02T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0198",
                        "diagnosisId": "DG-OPD-0198",
                        "date": "2026-09-23T12:00:00.000Z",
                        "ageAtVisit": "20",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "GCT ( Lt Proximal femur)",
                        "plan": "CNB, GCT,curetage Bone shaft",
                        "createdAt": "2026-09-23T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0100",
            "registrationNo": "884431",
            "name": "Sumaiya",
            "phone": "01704093333",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-08-12T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0116",
                        "diagnosisId": "DG-OPD-0116",
                        "date": "2026-08-12T12:00:00.000Z",
                        "ageAtVisit": "14",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteosarcoma (Rt distal femur) pathological fracture",
                        "plan": "CNB",
                        "createdAt": "2026-08-12T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0101",
            "registrationNo": "857426",
            "name": "Antora",
            "phone": "01795543326",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-08-12T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0118",
                        "diagnosisId": "DG-OPD-0118",
                        "date": "2026-08-12T12:00:00.000Z",
                        "ageAtVisit": "23",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "suspected chondosarcoma Lt Proximal Humerous",
                        "plan": "MRI, CNB",
                        "createdAt": "2026-08-12T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0279",
                        "diagnosisId": "DG-OPD-0279",
                        "date": "2026-10-14T12:00:00.000Z",
                        "ageAtVisit": "23",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "suspected chondosarcoma Lt Proximal humerous",
                        "plan": "MRI, CNB",
                        "createdAt": "2026-10-14T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0102",
            "registrationNo": "842029",
            "name": "Akash",
            "phone": "01925950118",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-08-12T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0120",
                        "diagnosisId": "DG-OPD-0120",
                        "date": "2026-08-12T12:00:00.000Z",
                        "ageAtVisit": "20",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Enchondoma RT 3rd MTB",
                        "plan": "CNB",
                        "createdAt": "2026-08-12T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0103",
            "registrationNo": "1861717",
            "name": "Rafi",
            "phone": "01837982318",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-02T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0121",
                        "diagnosisId": "DG-OPD-0121",
                        "date": "2026-09-02T12:00:00.000Z",
                        "ageAtVisit": "7",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Suspected osteosarcoma Rt distal femur",
                        "plan": "MRI, Core Biopsy",
                        "createdAt": "2026-09-02T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0104",
            "registrationNo": "902635",
            "name": "Maria",
            "phone": "01719665325",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-02T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0122",
                        "diagnosisId": "DG-OPD-0122",
                        "date": "2026-09-02T12:00:00.000Z",
                        "ageAtVisit": "10",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "GCT (Rt Proximal Tibia)",
                        "plan": "CNB",
                        "createdAt": "2026-09-02T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0145",
                        "diagnosisId": "DG-OPD-0145",
                        "date": "2026-09-02T12:00:00.000Z",
                        "ageAtVisit": "10",
                        "recordType": "Admitted",
                        "bedNo": "802",
                        "history": "",
                        "diagnosis": "GCT (Rt Proximal Tibia)",
                        "plan": "CNB",
                        "createdAt": "2026-09-02T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0105",
            "registrationNo": "8416130",
            "name": "Nazma (Ad)",
            "phone": "01880524678",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-02T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0124",
                        "diagnosisId": "DG-OPD-0124",
                        "date": "2026-09-02T12:00:00.000Z",
                        "ageAtVisit": "40",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Angiolipoma (Lt distal leg)",
                        "plan": "Excision & Biopsy",
                        "createdAt": "2026-09-02T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0106",
            "registrationNo": "857050",
            "name": "Atifa",
            "phone": "",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-02T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0125",
                        "diagnosisId": "DG-OPD-0125",
                        "date": "2026-09-02T12:00:00.000Z",
                        "ageAtVisit": "15",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Osteolytic lession Lt Proximal Humer",
                        "plan": "MRI, CNB",
                        "createdAt": "2026-09-02T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0107",
            "registrationNo": "753475",
            "name": "Mobarok (Ad)",
            "phone": "01839806957",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-02T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0127",
                        "diagnosisId": "DG-OPD-0127",
                        "date": "2026-09-02T12:00:00.000Z",
                        "ageAtVisit": "8",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Chroni osteonyctiha of Lt ulna (Mid Shaft)",
                        "plan": "Curtetage & sausarization",
                        "createdAt": "2026-09-02T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0108",
            "registrationNo": "902714",
            "name": "Hakim Ali",
            "phone": "01749760802",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-02T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0129",
                        "diagnosisId": "DG-OPD-0129",
                        "date": "2026-09-02T12:00:00.000Z",
                        "ageAtVisit": "85",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Malignant sarcoma (Lt scuple), Chondosarcoma",
                        "plan": "CNB",
                        "createdAt": "2026-09-02T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0109",
            "registrationNo": "1861456",
            "name": "Abu Bakkar",
            "phone": "01979995857",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-02T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0130",
                        "diagnosisId": "DG-OPD-0130",
                        "date": "2026-09-02T12:00:00.000Z",
                        "ageAtVisit": "9 M",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Soft tunis Tumer in Lt theigh",
                        "plan": "CNB",
                        "createdAt": "2026-09-02T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0110",
            "registrationNo": "894958",
            "name": "Anjufa Begum",
            "phone": "01788239368",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-02T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0131",
                        "diagnosisId": "DG-OPD-0131",
                        "date": "2026-09-02T12:00:00.000Z",
                        "ageAtVisit": "50",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteolytic lession Rt Proximal Humer",
                        "plan": "MRI, CNB",
                        "createdAt": "2026-09-02T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0232",
                        "diagnosisId": "DG-OPD-0232",
                        "date": "2026-09-30T12:00:00.000Z",
                        "ageAtVisit": "50",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteolytic lesin in Rt Proximal tibia",
                        "plan": "Mri, CNB",
                        "createdAt": "2026-09-30T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0111",
            "registrationNo": "1861357",
            "name": "Ayesha Siddique (Ad)",
            "phone": "01889117093",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-02T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0133",
                        "diagnosisId": "DG-OPD-0133",
                        "date": "2026-09-02T12:00:00.000Z",
                        "ageAtVisit": "15",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Osteochondosarcoma (Lt Scopula)",
                        "plan": "Excision & Biopsy",
                        "createdAt": "2026-09-02T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0150",
                        "diagnosisId": "DG-OPD-0150",
                        "date": "2026-09-02T12:00:00.000Z",
                        "ageAtVisit": "15",
                        "recordType": "Admitted",
                        "bedNo": "803",
                        "history": "",
                        "diagnosis": "Osteochondosarcoma (Lt Scopula)",
                        "plan": "Excision & Biopsy",
                        "createdAt": "2026-09-02T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0256",
                        "diagnosisId": "DG-OPD-0256",
                        "date": "2026-10-14T12:00:00.000Z",
                        "ageAtVisit": "15",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Osteocondroma Rt Scepula",
                        "plan": "Follow up",
                        "createdAt": "2026-10-14T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0112",
            "registrationNo": "914041",
            "name": "Akash",
            "phone": "01882207724",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-02T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0135",
                        "diagnosisId": "DG-OPD-0135",
                        "date": "2026-09-02T12:00:00.000Z",
                        "ageAtVisit": "17",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteoid osteoma Lt tibia",
                        "plan": "Exicision of Nidus",
                        "createdAt": "2026-09-02T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0113",
            "registrationNo": "355391",
            "name": "Jubayer",
            "phone": "01992357392",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-02T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0136",
                        "diagnosisId": "DG-OPD-0136",
                        "date": "2026-09-02T12:00:00.000Z",
                        "ageAtVisit": "14",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Osteolytic lession (Lt Calcarum)",
                        "plan": "CNB",
                        "createdAt": "2026-09-02T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0114",
            "registrationNo": "1861701",
            "name": "Asadul  (Ad)",
            "phone": "01742803834",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-02T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0137",
                        "diagnosisId": "DG-OPD-0137",
                        "date": "2026-09-02T12:00:00.000Z",
                        "ageAtVisit": "17",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Osteochondosarcoma (Lt distal femur)",
                        "plan": "Excision",
                        "createdAt": "2026-09-02T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0115",
            "registrationNo": "1861954",
            "name": "Riyad",
            "phone": "01738941969",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-02T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0138",
                        "diagnosisId": "DG-OPD-0138",
                        "date": "2026-09-02T12:00:00.000Z",
                        "ageAtVisit": "4",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Swelling in Rt Theigh",
                        "plan": "CNB",
                        "createdAt": "2026-09-02T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0116",
            "registrationNo": "1862430",
            "name": "Monowara",
            "phone": "01823428063",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-02T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0140",
                        "diagnosisId": "DG-OPD-0140",
                        "date": "2026-09-02T12:00:00.000Z",
                        "ageAtVisit": "52",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "GCT",
                        "plan": "MRI",
                        "createdAt": "2026-09-02T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0117",
            "registrationNo": "902752",
            "name": "Farzana",
            "phone": "01743433042",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-02T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0141",
                        "diagnosisId": "DG-OPD-0141",
                        "date": "2026-09-02T12:00:00.000Z",
                        "ageAtVisit": "25",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteolytic lessin",
                        "plan": "CNB",
                        "createdAt": "2026-09-02T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0118",
            "registrationNo": "913778",
            "name": "Nargis Begum",
            "phone": "",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-02T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0142",
                        "diagnosisId": "DG-OPD-0142",
                        "date": "2026-09-02T12:00:00.000Z",
                        "ageAtVisit": "33",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "",
                        "plan": "",
                        "createdAt": "2026-09-02T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0119",
            "registrationNo": "1862490",
            "name": "Imran",
            "phone": "",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-02T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0143",
                        "diagnosisId": "DG-OPD-0143",
                        "date": "2026-09-02T12:00:00.000Z",
                        "ageAtVisit": "14",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteolytic (Lt femur)",
                        "plan": "curetage sausarization",
                        "createdAt": "2026-09-02T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0120",
            "registrationNo": "902901",
            "name": "Tawsufur rahman BN :",
            "phone": "",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-02T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0144",
                        "diagnosisId": "DG-OPD-0144",
                        "date": "2026-09-02T12:00:00.000Z",
                        "ageAtVisit": "12",
                        "recordType": "Admitted",
                        "bedNo": "GH-24",
                        "history": "",
                        "diagnosis": "Multiple horidity Exostosis (Lt humerous ,Rt plates, both elbow, distal radious, both knee, Rt proximal Femur",
                        "plan": "Exicision over pubic Bone",
                        "createdAt": "2026-09-02T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0121",
            "registrationNo": "833440",
            "name": "Sumi Akter",
            "phone": "",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-02T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0146",
                        "diagnosisId": "DG-OPD-0146",
                        "date": "2026-09-02T12:00:00.000Z",
                        "ageAtVisit": "22",
                        "recordType": "Admitted",
                        "bedNo": "801",
                        "history": "",
                        "diagnosis": "Fiborous Desplacia(Shaft of Rt Humrous)",
                        "plan": "MRI, CNB, Curetage",
                        "createdAt": "2026-09-02T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0122",
            "registrationNo": "746190",
            "name": "Raihan",
            "phone": "01929093958",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-02T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0147",
                        "diagnosisId": "DG-OPD-0147",
                        "date": "2026-09-02T12:00:00.000Z",
                        "ageAtVisit": "17",
                        "recordType": "Admitted",
                        "bedNo": "706",
                        "history": "",
                        "diagnosis": "Exostosis Rt distal tibia",
                        "plan": "Excision synodesmatly sense",
                        "createdAt": "2026-09-02T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0123",
            "registrationNo": "809706",
            "name": "Babu",
            "phone": "01685808360",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-02T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0148",
                        "diagnosisId": "DG-OPD-0148",
                        "date": "2026-09-02T12:00:00.000Z",
                        "ageAtVisit": "32",
                        "recordType": "Admitted",
                        "bedNo": "703",
                        "history": "",
                        "diagnosis": "GCT/ABC (Rt 2nd MTB)",
                        "plan": "WLE of post of 3rd MTB with fibular",
                        "createdAt": "2026-09-02T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0124",
            "registrationNo": "1872936",
            "name": "Fahad",
            "phone": "01619414149",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-09T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0152",
                        "diagnosisId": "DG-OPD-0152",
                        "date": "2026-09-09T12:00:00.000Z",
                        "ageAtVisit": "14",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Adqmatrauma (Rt Distal Tibia)",
                        "plan": "CNB",
                        "createdAt": "2026-09-09T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0125",
            "registrationNo": "1861243",
            "name": "Abbas",
            "phone": "",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-09T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0153",
                        "diagnosisId": "DG-OPD-0153",
                        "date": "2026-09-09T12:00:00.000Z",
                        "ageAtVisit": "60",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteolytic lession Rt distal tibia",
                        "plan": "MRI, CNB",
                        "createdAt": "2026-09-09T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0126",
            "registrationNo": "913078",
            "name": "Sinha",
            "phone": "",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-09T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0154",
                        "diagnosisId": "DG-OPD-0154",
                        "date": "2026-09-09T12:00:00.000Z",
                        "ageAtVisit": "11",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "ABC (Lt distal Fibula)",
                        "plan": "CNB",
                        "createdAt": "2026-09-09T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0127",
            "registrationNo": "894767",
            "name": "Ismail",
            "phone": "1786189172",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-09T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0156",
                        "diagnosisId": "DG-OPD-0156",
                        "date": "2026-09-09T12:00:00.000Z",
                        "ageAtVisit": "9",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Fibromatosis Rt sole",
                        "plan": "CNB",
                        "createdAt": "2026-09-09T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0128",
            "registrationNo": "1871265",
            "name": "Alauddin",
            "phone": "01789211999",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-09T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0157",
                        "diagnosisId": "DG-OPD-0157",
                        "date": "2026-09-09T12:00:00.000Z",
                        "ageAtVisit": "65",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "saeral chondomc",
                        "plan": "CNB",
                        "createdAt": "2026-09-09T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0129",
            "registrationNo": "1873113",
            "name": "Siam",
            "phone": "01799014981",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-09T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0158",
                        "diagnosisId": "DG-OPD-0158",
                        "date": "2026-09-09T12:00:00.000Z",
                        "ageAtVisit": "17",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteocladul lession (Lt Proximal tibia)",
                        "plan": "CNB",
                        "createdAt": "2026-09-09T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0130",
            "registrationNo": "1022265",
            "name": "Ramu Ds",
            "phone": "01868581445",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-09T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0159",
                        "diagnosisId": "DG-OPD-0159",
                        "date": "2026-09-09T12:00:00.000Z",
                        "ageAtVisit": "3.5",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Familiar Heriditery Multiple Exostosis",
                        "plan": "",
                        "createdAt": "2026-09-09T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0131",
            "registrationNo": "1871625",
            "name": "Abdur Rahman",
            "phone": "01730692656",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-09T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0161",
                        "diagnosisId": "DG-OPD-0161",
                        "date": "2026-09-09T12:00:00.000Z",
                        "ageAtVisit": "45",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "ABC Lt Proximal tibia",
                        "plan": "CNB",
                        "createdAt": "2026-09-09T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0285",
                        "diagnosisId": "DG-OPD-0285",
                        "date": "2026-10-14T12:00:00.000Z",
                        "ageAtVisit": "6",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "ABC Lt Proximal tibia",
                        "plan": "CNB",
                        "createdAt": "2026-10-14T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0132",
            "registrationNo": "1808138",
            "name": "Hafsaa",
            "phone": "01608918139",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-09T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0162",
                        "diagnosisId": "DG-OPD-0162",
                        "date": "2026-09-09T12:00:00.000Z",
                        "ageAtVisit": "15",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "chronic knee swelly",
                        "plan": "Synovial biopsy",
                        "createdAt": "2026-09-09T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0133",
            "registrationNo": "1022509",
            "name": "Artho Baroi",
            "phone": "01788775733",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-09T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0163",
                        "diagnosisId": "DG-OPD-0163",
                        "date": "2026-09-09T12:00:00.000Z",
                        "ageAtVisit": "14",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Osteolytic lession in proximal shaft of 2nd MCB",
                        "plan": "CNB",
                        "createdAt": "2026-09-09T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0134",
            "registrationNo": "1022826",
            "name": "Shamima Chowdhury",
            "phone": "01673586591",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-09T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0164",
                        "diagnosisId": "DG-OPD-0164",
                        "date": "2026-09-09T12:00:00.000Z",
                        "ageAtVisit": "46",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteolytic lession in middle phlancs of rt 3rd toe",
                        "plan": "MRI",
                        "createdAt": "2026-09-09T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0135",
            "registrationNo": "1873420",
            "name": "Jahid hossain",
            "phone": "01886666679",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-09T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0165",
                        "diagnosisId": "DG-OPD-0165",
                        "date": "2026-09-09T12:00:00.000Z",
                        "ageAtVisit": "52",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "calcified bursa in Lt knee",
                        "plan": "MRI",
                        "createdAt": "2026-09-09T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0136",
            "registrationNo": "1867893",
            "name": "Amin Sheikh",
            "phone": "01679044320",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-09T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0166",
                        "diagnosisId": "DG-OPD-0166",
                        "date": "2026-09-09T12:00:00.000Z",
                        "ageAtVisit": "52",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteolytic lession Lt tibia",
                        "plan": "MRI, CNB",
                        "createdAt": "2026-09-09T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0137",
            "registrationNo": "1862747",
            "name": "Zihad",
            "phone": "01570255294",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-09T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0167",
                        "diagnosisId": "DG-OPD-0167",
                        "date": "2026-09-09T12:00:00.000Z",
                        "ageAtVisit": "24",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteolytic lession Lt distal ulna",
                        "plan": "MRI, CNB",
                        "createdAt": "2026-09-09T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0138",
            "registrationNo": "1873834",
            "name": "Nipa",
            "phone": "01738055823",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-09T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0168",
                        "diagnosisId": "DG-OPD-0168",
                        "date": "2026-09-09T12:00:00.000Z",
                        "ageAtVisit": "26",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Recurrent GCT Lt proximal tibia",
                        "plan": "Inj denosis follow by EPR",
                        "createdAt": "2026-09-09T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0139",
            "registrationNo": "1874113",
            "name": "Mamun",
            "phone": "01903421501",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-09T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0169",
                        "diagnosisId": "DG-OPD-0169",
                        "date": "2026-09-09T12:00:00.000Z",
                        "ageAtVisit": "15",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Pain swelling with estimited movement in Lt elbow 2OD",
                        "plan": "MRI",
                        "createdAt": "2026-09-09T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0140",
            "registrationNo": "1873684",
            "name": "Saiful",
            "phone": "01623164863",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-09T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0170",
                        "diagnosisId": "DG-OPD-0170",
                        "date": "2026-09-09T12:00:00.000Z",
                        "ageAtVisit": "28",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteolytic lesion on Rt octabirum",
                        "plan": "MRI",
                        "createdAt": "2026-09-09T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0141",
            "registrationNo": "1872878",
            "name": "Kamrun Nahar",
            "phone": "01778694996",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-09T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0171",
                        "diagnosisId": "DG-OPD-0171",
                        "date": "2026-09-09T12:00:00.000Z",
                        "ageAtVisit": "15",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "D/D, FD",
                        "plan": "CNB",
                        "createdAt": "2026-09-09T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0240",
                        "diagnosisId": "DG-OPD-0240",
                        "date": "2026-10-07T12:00:00.000Z",
                        "ageAtVisit": "15",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Fibure dysplacia",
                        "plan": "curettage with TENS",
                        "createdAt": "2026-10-07T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0142",
            "registrationNo": "1872925",
            "name": "Hira Moni",
            "phone": "01810844165",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-16T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0172",
                        "diagnosisId": "DG-OPD-0172",
                        "date": "2026-09-16T12:00:00.000Z",
                        "ageAtVisit": "10",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Fiborous Displacia Rt Proximal Humar",
                        "plan": "MRI, CNB",
                        "createdAt": "2026-09-16T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0143",
            "registrationNo": "767878",
            "name": "Ali Hosen",
            "phone": "01816857746",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-16T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0173",
                        "diagnosisId": "DG-OPD-0173",
                        "date": "2026-09-16T12:00:00.000Z",
                        "ageAtVisit": "29",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Tissue from rt Knee, Biopsy",
                        "plan": "Immunohistochemistry",
                        "createdAt": "2026-09-16T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0144",
            "registrationNo": "1883569",
            "name": "Mobasser",
            "phone": "01840726030",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-16T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0174",
                        "diagnosisId": "DG-OPD-0174",
                        "date": "2026-09-16T12:00:00.000Z",
                        "ageAtVisit": "23",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Osteolytic lession Lt Proximal Humer",
                        "plan": "CNB, 14.10.26",
                        "createdAt": "2026-09-16T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0145",
            "registrationNo": "1883596",
            "name": "Rabeya Akter",
            "phone": "01408797002",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-16T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0175",
                        "diagnosisId": "DG-OPD-0175",
                        "date": "2026-09-16T12:00:00.000Z",
                        "ageAtVisit": "22",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteochondoma Lt  Humer",
                        "plan": "Observation",
                        "createdAt": "2026-09-16T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0146",
            "registrationNo": "757007",
            "name": "Monjila",
            "phone": "01705914589",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-16T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0176",
                        "diagnosisId": "DG-OPD-0176",
                        "date": "2026-09-16T12:00:00.000Z",
                        "ageAtVisit": "24",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Rt distal Femur",
                        "plan": "X-ray",
                        "createdAt": "2026-09-16T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0147",
            "registrationNo": "355201",
            "name": "Morium",
            "phone": "01982659106",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-16T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0177",
                        "diagnosisId": "DG-OPD-0177",
                        "date": "2026-09-16T12:00:00.000Z",
                        "ageAtVisit": "20",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "fibor displacia",
                        "plan": "Follow up",
                        "createdAt": "2026-09-16T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0148",
            "registrationNo": "1883630",
            "name": "MD Saidur",
            "phone": "01881286430",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-16T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0178",
                        "diagnosisId": "DG-OPD-0178",
                        "date": "2026-09-16T12:00:00.000Z",
                        "ageAtVisit": "20",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "GCT RT Distal ulna",
                        "plan": "MRI, CNB",
                        "createdAt": "2026-09-16T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0209",
                        "diagnosisId": "DG-OPD-0209",
                        "date": "2026-09-23T12:00:00.000Z",
                        "ageAtVisit": "26",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "GCT , RT distal ulna",
                        "plan": "MRI, CNB",
                        "createdAt": "2026-09-23T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0228",
                        "diagnosisId": "DG-OPD-0228",
                        "date": "2026-09-30T12:00:00.000Z",
                        "ageAtVisit": "26",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "GCT RT Distal ulna",
                        "plan": "MRI, CNB",
                        "createdAt": "2026-09-30T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0262",
                        "diagnosisId": "DG-OPD-0262",
                        "date": "2026-10-14T12:00:00.000Z",
                        "ageAtVisit": "20",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "GCT Rt distal ulna",
                        "plan": "MRI, CNB",
                        "createdAt": "2026-10-14T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0149",
            "registrationNo": "1868180",
            "name": "Khokon",
            "phone": "01725615315",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-16T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0179",
                        "diagnosisId": "DG-OPD-0179",
                        "date": "2026-09-16T12:00:00.000Z",
                        "ageAtVisit": "45",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteomelisis Rt Leg",
                        "plan": "CNB, 28.10.26",
                        "createdAt": "2026-09-16T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0150",
            "registrationNo": "1878242",
            "name": "Abul Hasnat",
            "phone": "01928919877",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-16T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0180",
                        "diagnosisId": "DG-OPD-0180",
                        "date": "2026-09-16T12:00:00.000Z",
                        "ageAtVisit": "31",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "GCT LT Proximal tibia",
                        "plan": "CNB, 28.10.26",
                        "createdAt": "2026-09-16T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0205",
                        "diagnosisId": "DG-OPD-0205",
                        "date": "2026-09-23T12:00:00.000Z",
                        "ageAtVisit": "31",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "GCT (2) Lt Proxiaml tibia",
                        "plan": "Extasss curetage & BC",
                        "createdAt": "2026-09-23T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0151",
            "registrationNo": "1873230",
            "name": "Arman",
            "phone": "01910250770",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-16T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0181",
                        "diagnosisId": "DG-OPD-0181",
                        "date": "2026-09-16T12:00:00.000Z",
                        "ageAtVisit": "22",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Osteolutic Lession NOF",
                        "plan": "MRI, CNB",
                        "createdAt": "2026-09-16T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0152",
            "registrationNo": "841215",
            "name": "Faria",
            "phone": "01835185351",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-16T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0182",
                        "diagnosisId": "DG-OPD-0182",
                        "date": "2026-09-16T12:00:00.000Z",
                        "ageAtVisit": "12",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Recurrent Lt ABC",
                        "plan": "",
                        "createdAt": "2026-09-16T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0153",
            "registrationNo": "1874767",
            "name": "Kolpona",
            "phone": "01721934375",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-16T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0183",
                        "diagnosisId": "DG-OPD-0183",
                        "date": "2026-09-16T12:00:00.000Z",
                        "ageAtVisit": "33",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Bone tumer Rt Proximal Femur",
                        "plan": "",
                        "createdAt": "2026-09-16T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0154",
            "registrationNo": "1883436",
            "name": "Kulsum",
            "phone": "01842138781",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-16T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0184",
                        "diagnosisId": "DG-OPD-0184",
                        "date": "2026-09-16T12:00:00.000Z",
                        "ageAtVisit": "35",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Recurrent GCT Rt Distal tibia",
                        "plan": "MRI",
                        "createdAt": "2026-09-16T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0212",
                        "diagnosisId": "DG-OPD-0212",
                        "date": "2026-09-23T12:00:00.000Z",
                        "ageAtVisit": "35",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Recurrent GCT Rt distal tibia",
                        "plan": "WLEP Ilizanov Bone transplant",
                        "createdAt": "2026-09-23T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0155",
            "registrationNo": "1809210",
            "name": "Md Raju",
            "phone": "01712092872",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-16T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0185",
                        "diagnosisId": "DG-OPD-0185",
                        "date": "2026-09-16T12:00:00.000Z",
                        "ageAtVisit": "13",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Osteolytic lession Rt hand",
                        "plan": "MRI, CNB",
                        "createdAt": "2026-09-16T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0156",
            "registrationNo": "1883604",
            "name": "Abir Ahmed",
            "phone": "01716951534",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-16T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0186",
                        "diagnosisId": "DG-OPD-0186",
                        "date": "2026-09-16T12:00:00.000Z",
                        "ageAtVisit": "22",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "GCT Lt Distal Femur",
                        "plan": "MRI, CNB",
                        "createdAt": "2026-09-16T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0223",
                        "diagnosisId": "DG-OPD-0223",
                        "date": "2026-09-30T12:00:00.000Z",
                        "ageAtVisit": "22",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "GCT Lt Distal Femur",
                        "plan": "MRI, CNB",
                        "createdAt": "2026-09-30T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0157",
            "registrationNo": "1873046",
            "name": "Abir Hossen",
            "phone": "01782249494",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-16T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0187",
                        "diagnosisId": "DG-OPD-0187",
                        "date": "2026-09-16T12:00:00.000Z",
                        "ageAtVisit": "10",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "suspected ABC Rt NOF",
                        "plan": "MRI, CNB",
                        "createdAt": "2026-09-16T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0158",
            "registrationNo": "1883786",
            "name": "Sakib",
            "phone": "01761340652",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-16T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0188",
                        "diagnosisId": "DG-OPD-0188",
                        "date": "2026-09-16T12:00:00.000Z",
                        "ageAtVisit": "28",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Osteolytic lession on Rt tibia",
                        "plan": "MRI, Recurrent GCT",
                        "createdAt": "2026-09-16T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0159",
            "registrationNo": "1879034",
            "name": "Rihab",
            "phone": "01681576645",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-16T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0189",
                        "diagnosisId": "DG-OPD-0189",
                        "date": "2026-09-16T12:00:00.000Z",
                        "ageAtVisit": "4",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Lystic Lession Lt distal tibia",
                        "plan": "MRI, CNB",
                        "createdAt": "2026-09-16T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0160",
            "registrationNo": "1883760",
            "name": "Salman",
            "phone": "01870233453",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-16T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0190",
                        "diagnosisId": "DG-OPD-0190",
                        "date": "2026-09-16T12:00:00.000Z",
                        "ageAtVisit": "17",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Ewings sarcoma Rt distal femur",
                        "plan": "MRI, NICEH for chemo",
                        "createdAt": "2026-09-16T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0161",
            "registrationNo": "1883834",
            "name": "Nijhum",
            "phone": "01716479459",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-16T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0191",
                        "diagnosisId": "DG-OPD-0191",
                        "date": "2026-09-16T12:00:00.000Z",
                        "ageAtVisit": "9",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "X- ray in knee joint",
                        "plan": "",
                        "createdAt": "2026-09-16T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0162",
            "registrationNo": "1883885",
            "name": "Shompa",
            "phone": "01408588473",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-16T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0192",
                        "diagnosisId": "DG-OPD-0192",
                        "date": "2026-09-16T12:00:00.000Z",
                        "ageAtVisit": "20",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Enchondoma Lt Little finger",
                        "plan": "MRI, CNB",
                        "createdAt": "2026-09-16T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0163",
            "registrationNo": "1884112",
            "name": "Sumaya Akter",
            "phone": "01940592712",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-16T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0193",
                        "diagnosisId": "DG-OPD-0193",
                        "date": "2026-09-16T12:00:00.000Z",
                        "ageAtVisit": "16",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Osteolytic lession Lt 4r MC",
                        "plan": "",
                        "createdAt": "2026-09-16T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0214",
                        "diagnosisId": "DG-OPD-0214",
                        "date": "2026-09-23T12:00:00.000Z",
                        "ageAtVisit": "16",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteolytic lesin on Lt 4R MC",
                        "plan": "CNB",
                        "createdAt": "2026-09-23T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0164",
            "registrationNo": "1884444",
            "name": "Bilkis",
            "phone": "01717264485",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-16T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0194",
                        "diagnosisId": "DG-OPD-0194",
                        "date": "2026-09-16T12:00:00.000Z",
                        "ageAtVisit": "30",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteolytic lession Rt 4th MC",
                        "plan": "MRI",
                        "createdAt": "2026-09-16T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0165",
            "registrationNo": "1884286",
            "name": "Nurjahan",
            "phone": "01619183398",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-16T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0195",
                        "diagnosisId": "DG-OPD-0195",
                        "date": "2026-09-16T12:00:00.000Z",
                        "ageAtVisit": "21",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "GCT Lt Distal Femur",
                        "plan": "CNB",
                        "createdAt": "2026-09-16T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0166",
            "registrationNo": "1902943",
            "name": "Ayesha",
            "phone": "01884120651",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-23T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0196",
                        "diagnosisId": "DG-OPD-0196",
                        "date": "2026-09-23T12:00:00.000Z",
                        "ageAtVisit": "60",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "tumer",
                        "plan": "Ref to NICRH",
                        "createdAt": "2026-09-23T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0167",
            "registrationNo": "1902944",
            "name": "Subahan Mursalin",
            "phone": "01881286331",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-23T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0197",
                        "diagnosisId": "DG-OPD-0197",
                        "date": "2026-09-23T12:00:00.000Z",
                        "ageAtVisit": "55",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "GCT (Postnia element of lu vatesa)",
                        "plan": "Loy sement stalilization+ position decompresia",
                        "createdAt": "2026-09-23T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0168",
            "registrationNo": "1888419",
            "name": "Liton",
            "phone": "01998613097",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-23T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0199",
                        "diagnosisId": "DG-OPD-0199",
                        "date": "2026-09-23T12:00:00.000Z",
                        "ageAtVisit": "50",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Osteosarcoma (Lt tibia)",
                        "plan": "CNB",
                        "createdAt": "2026-09-23T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0230",
                        "diagnosisId": "DG-OPD-0230",
                        "date": "2026-09-30T12:00:00.000Z",
                        "ageAtVisit": "50",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteosarcoma (Lt tibia)",
                        "plan": "CNB",
                        "createdAt": "2026-09-30T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0169",
            "registrationNo": "1879890",
            "name": "Mukta",
            "phone": "01940500271",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-23T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0200",
                        "diagnosisId": "DG-OPD-0200",
                        "date": "2026-09-23T12:00:00.000Z",
                        "ageAtVisit": "20",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "S/p PFN  due to Pathological fracture",
                        "plan": "MRI, CNB",
                        "createdAt": "2026-09-23T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0170",
            "registrationNo": "1903026",
            "name": "Noyon",
            "phone": "",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-23T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0201",
                        "diagnosisId": "DG-OPD-0201",
                        "date": "2026-09-23T12:00:00.000Z",
                        "ageAtVisit": "35",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Path Lt distal femur, cement in stu",
                        "plan": "",
                        "createdAt": "2026-09-23T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0171",
            "registrationNo": "1902955",
            "name": "Md. Iraj",
            "phone": "01309613328",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-23T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0202",
                        "diagnosisId": "DG-OPD-0202",
                        "date": "2026-09-23T12:00:00.000Z",
                        "ageAtVisit": "42",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "spinal call sarcoma(Lt femur)",
                        "plan": "Hip diastculation (Lt)",
                        "createdAt": "2026-09-23T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0216",
                        "diagnosisId": "DG-OPD-0216",
                        "date": "2026-09-30T12:00:00.000Z",
                        "ageAtVisit": "42",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Spindle call sarcoma (Lt Femur) Mets to 1st tharacic",
                        "plan": "Hip diarteculation (Lt)",
                        "createdAt": "2026-09-30T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0172",
            "registrationNo": "1903005",
            "name": "Selim Mia",
            "phone": "01942735874",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-23T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0204",
                        "diagnosisId": "DG-OPD-0204",
                        "date": "2026-09-23T12:00:00.000Z",
                        "ageAtVisit": "36",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteolytic lesin (Lt ilhr )",
                        "plan": "MRI, CNB",
                        "createdAt": "2026-09-23T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0218",
                        "diagnosisId": "DG-OPD-0218",
                        "date": "2026-09-30T12:00:00.000Z",
                        "ageAtVisit": "36",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteolytic lesin (Lt il )",
                        "plan": "MRI, CT ,Core biopsy",
                        "createdAt": "2026-09-30T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0173",
            "registrationNo": "1903003",
            "name": "Shipon Khan",
            "phone": "01673650250",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-23T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0206",
                        "diagnosisId": "DG-OPD-0206",
                        "date": "2026-09-23T12:00:00.000Z",
                        "ageAtVisit": "25",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteolytic lesin, Lt hip ilium",
                        "plan": "MRI",
                        "createdAt": "2026-09-23T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0174",
            "registrationNo": "1903103",
            "name": "Marium",
            "phone": "01784612675",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-23T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0207",
                        "diagnosisId": "DG-OPD-0207",
                        "date": "2026-09-23T12:00:00.000Z",
                        "ageAtVisit": "47",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteolytic lession Rt illium actaburimam and pubic burn",
                        "plan": "Extended curttage  ,cement",
                        "createdAt": "2026-09-23T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0175",
            "registrationNo": "1902186",
            "name": "Mofiz uddin",
            "phone": "01797940239",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-23T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0208",
                        "diagnosisId": "DG-OPD-0208",
                        "date": "2026-09-23T12:00:00.000Z",
                        "ageAtVisit": "50",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Recurrent osteosarcoma (shaft of Rt tibia)",
                        "plan": "WLE+ iligason exfix",
                        "createdAt": "2026-09-23T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0176",
            "registrationNo": "1903107",
            "name": "Shahida",
            "phone": "01913324065",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-23T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0210",
                        "diagnosisId": "DG-OPD-0210",
                        "date": "2026-09-23T12:00:00.000Z",
                        "ageAtVisit": "19",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteolytic lession in Rt proximal femur",
                        "plan": "4.11.26 file joma debe",
                        "createdAt": "2026-09-23T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0177",
            "registrationNo": "1902147",
            "name": "Adnan",
            "phone": "01614754980",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-23T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0211",
                        "diagnosisId": "DG-OPD-0211",
                        "date": "2026-09-23T12:00:00.000Z",
                        "ageAtVisit": "9",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "small osteolytic lession Rt distal femur",
                        "plan": "MRI",
                        "createdAt": "2026-09-23T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0178",
            "registrationNo": "1903475",
            "name": "Junaed",
            "phone": "01700819145",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-23T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0213",
                        "diagnosisId": "DG-OPD-0213",
                        "date": "2026-09-23T12:00:00.000Z",
                        "ageAtVisit": "12",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Exostosis Rt Shaft A humer",
                        "plan": "Experimental excision",
                        "createdAt": "2026-09-23T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0217",
                        "diagnosisId": "DG-OPD-0217",
                        "date": "2026-09-30T12:00:00.000Z",
                        "ageAtVisit": "11",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Exostosis Rt Shaft Lt Humer",
                        "plan": "Extraperiosteal Excision",
                        "createdAt": "2026-09-30T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0179",
            "registrationNo": "1903405",
            "name": "Rupali Das",
            "phone": "01737788964",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-23T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0215",
                        "diagnosisId": "DG-OPD-0215",
                        "date": "2026-09-23T12:00:00.000Z",
                        "ageAtVisit": "42",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Recurrent ABC/GCT (Shaft of Lt radiup)",
                        "plan": "MRI, Incisinal Biopsy",
                        "createdAt": "2026-09-23T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0180",
            "registrationNo": "1863712",
            "name": "Sabbir",
            "phone": "01740472978",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-30T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0219",
                        "diagnosisId": "DG-OPD-0219",
                        "date": "2026-09-30T12:00:00.000Z",
                        "ageAtVisit": "10",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Osteolytic lesin in Rt Distal tibia",
                        "plan": "MRI",
                        "createdAt": "2026-09-30T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0181",
            "registrationNo": "1912591",
            "name": "Rahima",
            "phone": "01716254096",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-30T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0220",
                        "diagnosisId": "DG-OPD-0220",
                        "date": "2026-09-30T12:00:00.000Z",
                        "ageAtVisit": "17",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "GCT (Lt Proximal Humerous) Pathological fructure",
                        "plan": "CNB",
                        "createdAt": "2026-09-30T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0182",
            "registrationNo": "1861646",
            "name": "Muslima",
            "phone": "",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-30T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0221",
                        "diagnosisId": "DG-OPD-0221",
                        "date": "2026-09-30T12:00:00.000Z",
                        "ageAtVisit": "14",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Fiborus Displacia Rt Radius",
                        "plan": "CNB",
                        "createdAt": "2026-09-30T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0183",
            "registrationNo": "1912389",
            "name": "Hujaifa",
            "phone": "01716505170",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-30T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0222",
                        "diagnosisId": "DG-OPD-0222",
                        "date": "2026-09-30T12:00:00.000Z",
                        "ageAtVisit": "10",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "FD (Shaft of Rt Tibia",
                        "plan": "Biopsy",
                        "createdAt": "2026-09-30T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0184",
            "registrationNo": "1883703",
            "name": "Kajol",
            "phone": "01989187442",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-30T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0224",
                        "diagnosisId": "DG-OPD-0224",
                        "date": "2026-09-30T12:00:00.000Z",
                        "ageAtVisit": "46",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "ill defined osteolytic lesin on Lt Elbow joint",
                        "plan": "CNB",
                        "createdAt": "2026-09-30T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0185",
            "registrationNo": "1912490",
            "name": "Moriom",
            "phone": "01710050702",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-30T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0225",
                        "diagnosisId": "DG-OPD-0225",
                        "date": "2026-09-30T12:00:00.000Z",
                        "ageAtVisit": "11",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Osteolytic lesin in Lt distal femur",
                        "plan": "CNB",
                        "createdAt": "2026-09-30T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0186",
            "registrationNo": "1912550",
            "name": "Alauddin",
            "phone": "01969155109",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-30T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0226",
                        "diagnosisId": "DG-OPD-0226",
                        "date": "2026-09-30T12:00:00.000Z",
                        "ageAtVisit": "20",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "On tender swelling in rt Proximal former",
                        "plan": "Open Biopsy",
                        "createdAt": "2026-09-30T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0187",
            "registrationNo": "902661",
            "name": "Belayet",
            "phone": "01811269201",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-30T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0227",
                        "diagnosisId": "DG-OPD-0227",
                        "date": "2026-09-30T12:00:00.000Z",
                        "ageAtVisit": "50",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Swelling in back Lt Heal",
                        "plan": "CNB",
                        "createdAt": "2026-09-30T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0188",
            "registrationNo": "1912474",
            "name": "Arif Mahmud",
            "phone": "01720319621",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-30T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0229",
                        "diagnosisId": "DG-OPD-0229",
                        "date": "2026-09-30T12:00:00.000Z",
                        "ageAtVisit": "25",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Malignant bone tumer/os",
                        "plan": "Core biopsy",
                        "createdAt": "2026-09-30T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0189",
            "registrationNo": "914305",
            "name": "Shimra Rani",
            "phone": "",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-30T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0231",
                        "diagnosisId": "DG-OPD-0231",
                        "date": "2026-09-30T12:00:00.000Z",
                        "ageAtVisit": "20",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "GCT, Osteomyellhi",
                        "plan": "CNB",
                        "createdAt": "2026-09-30T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0190",
            "registrationNo": "909243",
            "name": "Shagor",
            "phone": "0198376717",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-30T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0233",
                        "diagnosisId": "DG-OPD-0233",
                        "date": "2026-09-30T12:00:00.000Z",
                        "ageAtVisit": "27",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Multiple metaphysical displacia",
                        "plan": "MRI, Core biopsy",
                        "createdAt": "2026-09-30T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0281",
                        "diagnosisId": "DG-OPD-0281",
                        "date": "2026-10-14T12:00:00.000Z",
                        "ageAtVisit": "27",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "multiple metaphyseal dysplacia tumer",
                        "plan": "MRI, excision of Lt proximal tibia",
                        "createdAt": "2026-10-14T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0191",
            "registrationNo": "1912897",
            "name": "Sirajum muntasir",
            "phone": "",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-30T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0234",
                        "diagnosisId": "DG-OPD-0234",
                        "date": "2026-09-30T12:00:00.000Z",
                        "ageAtVisit": "17",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Exostosis distal ulna",
                        "plan": "Extraperiosteal Excision",
                        "createdAt": "2026-09-30T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0192",
            "registrationNo": "1862386",
            "name": "Borno",
            "phone": "",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-30T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0235",
                        "diagnosisId": "DG-OPD-0235",
                        "date": "2026-09-30T12:00:00.000Z",
                        "ageAtVisit": "21",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Osteochondosarcoma Lt iliacm",
                        "plan": "EPE",
                        "createdAt": "2026-09-30T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0193",
            "registrationNo": "7781173",
            "name": "Nurul nobi",
            "phone": "",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-30T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0236",
                        "diagnosisId": "DG-OPD-0236",
                        "date": "2026-09-30T12:00:00.000Z",
                        "ageAtVisit": "30",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Bilatemal AVN both hip Rt is more pain fr",
                        "plan": "Rt",
                        "createdAt": "2026-09-30T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0194",
            "registrationNo": "1907264",
            "name": "Moyna",
            "phone": "01676518694",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-30T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0237",
                        "diagnosisId": "DG-OPD-0237",
                        "date": "2026-09-30T12:00:00.000Z",
                        "ageAtVisit": "90",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Soft tissue tumer Lt distal leg",
                        "plan": "MRI, Core biopsy",
                        "createdAt": "2026-09-30T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0195",
            "registrationNo": "1906514",
            "name": "Samim",
            "phone": "01910667394",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-30T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0238",
                        "diagnosisId": "DG-OPD-0238",
                        "date": "2026-09-30T12:00:00.000Z",
                        "ageAtVisit": "32",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Lession Lt Knee suspesous of Malia",
                        "plan": "Core needle biopsy",
                        "createdAt": "2026-09-30T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0242",
                        "diagnosisId": "DG-OPD-0242",
                        "date": "2026-10-07T12:00:00.000Z",
                        "ageAtVisit": "32",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Lession Lt knee suspling og malignant",
                        "plan": "Core Nidle Biopsy",
                        "createdAt": "2026-10-07T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0196",
            "registrationNo": "1912511",
            "name": "Tamim",
            "phone": "",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-09-30T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0239",
                        "diagnosisId": "DG-OPD-0239",
                        "date": "2026-09-30T12:00:00.000Z",
                        "ageAtVisit": "14",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "suspected osteosarcoma Lt Proximal humerous",
                        "plan": "CNB",
                        "createdAt": "2026-09-30T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0197",
            "registrationNo": "735599",
            "name": "Asiya Khatun",
            "phone": "01791734148",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-10-07T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0241",
                        "diagnosisId": "DG-OPD-0241",
                        "date": "2026-10-07T12:00:00.000Z",
                        "ageAtVisit": "24",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "",
                        "plan": "6 Months Follow up",
                        "createdAt": "2026-10-07T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0198",
            "registrationNo": "902673",
            "name": "Tasfia",
            "phone": "01939090501",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-10-07T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0243",
                        "diagnosisId": "DG-OPD-0243",
                        "date": "2026-10-07T12:00:00.000Z",
                        "ageAtVisit": "8",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "External Hemipelvictory",
                        "plan": "2 cycle NACT",
                        "createdAt": "2026-10-07T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0199",
            "registrationNo": "98149586797",
            "name": "Md jahidul islam",
            "phone": "01990975125",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-10-07T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0244",
                        "diagnosisId": "DG-OPD-0244",
                        "date": "2026-10-07T12:00:00.000Z",
                        "ageAtVisit": "23",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Osteolytic lesin in Rt 1st MCB",
                        "plan": "MRI, CNB",
                        "createdAt": "2026-10-07T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0200",
            "registrationNo": "1917069",
            "name": "Md Ali",
            "phone": "01763314611",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-10-07T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0245",
                        "diagnosisId": "DG-OPD-0245",
                        "date": "2026-10-07T12:00:00.000Z",
                        "ageAtVisit": "11",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Pain in swelling of Rt ancle",
                        "plan": "",
                        "createdAt": "2026-10-07T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0201",
            "registrationNo": "1917236",
            "name": "Sajib",
            "phone": "01890968992",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-10-07T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0246",
                        "diagnosisId": "DG-OPD-0246",
                        "date": "2026-10-07T12:00:00.000Z",
                        "ageAtVisit": "17",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "ABC",
                        "plan": "MRI",
                        "createdAt": "2026-10-07T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0266",
                        "diagnosisId": "DG-OPD-0266",
                        "date": "2026-10-14T12:00:00.000Z",
                        "ageAtVisit": "25",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Recurrent GCT Rt Humer",
                        "plan": "CNB",
                        "createdAt": "2026-10-14T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0202",
            "registrationNo": "892554",
            "name": "Bristy",
            "phone": "01823701622",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-10-07T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0248",
                        "diagnosisId": "DG-OPD-0248",
                        "date": "2026-10-07T12:00:00.000Z",
                        "ageAtVisit": "23",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "X-ray Lt Theigh Bone",
                        "plan": "",
                        "createdAt": "2026-10-07T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0203",
            "registrationNo": "1921634",
            "name": "Abdullah",
            "phone": "01746364728",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-10-07T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0249",
                        "diagnosisId": "DG-OPD-0249",
                        "date": "2026-10-07T12:00:00.000Z",
                        "ageAtVisit": "10",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Osteolytic lesin in Rt proximal humerous",
                        "plan": "MRI",
                        "createdAt": "2026-10-07T12:00:00.000Z",
                        "attachments": []
                  },
                  {
                        "id": "EN-OPD-0257",
                        "diagnosisId": "DG-OPD-0257",
                        "date": "2026-10-14T12:00:00.000Z",
                        "ageAtVisit": "10",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Osteolytic lesion in Rt Proximal humerous",
                        "plan": "MRI, CNB",
                        "createdAt": "2026-10-14T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0204",
            "registrationNo": "1921843",
            "name": "Nazrul Islam",
            "phone": "01714687224",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-10-07T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0250",
                        "diagnosisId": "DG-OPD-0250",
                        "date": "2026-10-07T12:00:00.000Z",
                        "ageAtVisit": "53",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Osleolytic lessin gap in side implant in situ",
                        "plan": "CT Guided CNB",
                        "createdAt": "2026-10-07T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0205",
            "registrationNo": "1921724",
            "name": "Beauty Begum",
            "phone": "01779690497",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-10-07T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0252",
                        "diagnosisId": "DG-OPD-0252",
                        "date": "2026-10-07T12:00:00.000Z",
                        "ageAtVisit": "45",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Osteolytic lession LT patilla",
                        "plan": "CNB",
                        "createdAt": "2026-10-07T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0206",
            "registrationNo": "1921776",
            "name": "Babu",
            "phone": "01924798657",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-10-07T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0253",
                        "diagnosisId": "DG-OPD-0253",
                        "date": "2026-10-07T12:00:00.000Z",
                        "ageAtVisit": "17",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "",
                        "plan": "lTRCT chest",
                        "createdAt": "2026-10-07T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0207",
            "registrationNo": "1921816",
            "name": "Shariful Islam",
            "phone": "01902972763",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-10-07T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0254",
                        "diagnosisId": "DG-OPD-0254",
                        "date": "2026-10-07T12:00:00.000Z",
                        "ageAtVisit": "22",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "duplex study of Rt foot vessels",
                        "plan": "",
                        "createdAt": "2026-10-07T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0208",
            "registrationNo": "1921417",
            "name": "Md. Gazi Khan",
            "phone": "01326612570",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-10-07T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0255",
                        "diagnosisId": "DG-OPD-0255",
                        "date": "2026-10-07T12:00:00.000Z",
                        "ageAtVisit": "80",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Pain in the Lt theigh",
                        "plan": "MRI",
                        "createdAt": "2026-10-07T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0209",
            "registrationNo": "1930518",
            "name": "Shahidul",
            "phone": "",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-10-14T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0258",
                        "diagnosisId": "DG-OPD-0258",
                        "date": "2026-10-14T12:00:00.000Z",
                        "ageAtVisit": "37",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "suspicious of liposarcoma Rt theigh",
                        "plan": "CNB",
                        "createdAt": "2026-10-14T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0210",
            "registrationNo": "1930562",
            "name": "Mizanur Rahman",
            "phone": "01726979340",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-10-14T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0259",
                        "diagnosisId": "DG-OPD-0259",
                        "date": "2026-10-14T12:00:00.000Z",
                        "ageAtVisit": "53",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Painable swelling over lt ankel",
                        "plan": "6 cycle NACT",
                        "createdAt": "2026-10-14T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0211",
            "registrationNo": "19305777",
            "name": "Rakib",
            "phone": "01943045315",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-10-14T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0260",
                        "diagnosisId": "DG-OPD-0260",
                        "date": "2026-10-14T12:00:00.000Z",
                        "ageAtVisit": "18",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Osteochondroma HME Rt distal femur",
                        "plan": "X ray",
                        "createdAt": "2026-10-14T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0212",
            "registrationNo": "1921684",
            "name": "Falani begum",
            "phone": "01757809619",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-10-14T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0263",
                        "diagnosisId": "DG-OPD-0263",
                        "date": "2026-10-14T12:00:00.000Z",
                        "ageAtVisit": "19",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "FD Lt tibia",
                        "plan": "Follow up 2 months",
                        "createdAt": "2026-10-14T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0213",
            "registrationNo": "1930087",
            "name": "Babla",
            "phone": "01300442700",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-10-14T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0264",
                        "diagnosisId": "DG-OPD-0264",
                        "date": "2026-10-14T12:00:00.000Z",
                        "ageAtVisit": "10",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Suspected osteosarcoma Rt distal femur",
                        "plan": "Incision Biopsy",
                        "createdAt": "2026-10-14T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0214",
            "registrationNo": "1916232",
            "name": "Zannatul",
            "phone": "01750910880",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-10-14T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0265",
                        "diagnosisId": "DG-OPD-0265",
                        "date": "2026-10-14T12:00:00.000Z",
                        "ageAtVisit": "4",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Osteolytic lesion on Lt distal SOF, Ewing Sarcoma",
                        "plan": "CNB",
                        "createdAt": "2026-10-14T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0215",
            "registrationNo": "1925443",
            "name": "Chadni",
            "phone": "01953557666",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-10-14T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0267",
                        "diagnosisId": "DG-OPD-0267",
                        "date": "2026-10-14T12:00:00.000Z",
                        "ageAtVisit": "25",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Garns sclenosy osteolytic",
                        "plan": "core biopsy, duplex",
                        "createdAt": "2026-10-14T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0216",
            "registrationNo": "1927466",
            "name": "Falani begum",
            "phone": "01768811391",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-10-14T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0268",
                        "diagnosisId": "DG-OPD-0268",
                        "date": "2026-10-14T12:00:00.000Z",
                        "ageAtVisit": "40",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteolytic lession on Rt distal radious",
                        "plan": "MRI",
                        "createdAt": "2026-10-14T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0217",
            "registrationNo": "1930902",
            "name": "Bithi",
            "phone": "01712675210",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-10-14T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0269",
                        "diagnosisId": "DG-OPD-0269",
                        "date": "2026-10-14T12:00:00.000Z",
                        "ageAtVisit": "21",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Pain in Right sholder",
                        "plan": "CTG Guided CNB, GCT",
                        "createdAt": "2026-10-14T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0218",
            "registrationNo": "1917431",
            "name": "Alal",
            "phone": "01712429120",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-10-14T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0270",
                        "diagnosisId": "DG-OPD-0270",
                        "date": "2026-10-14T12:00:00.000Z",
                        "ageAtVisit": "44",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "FD RT Femur",
                        "plan": "MRI, CNB",
                        "createdAt": "2026-10-14T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0219",
            "registrationNo": "1930802",
            "name": "Roni",
            "phone": "01943577260",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-10-14T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0271",
                        "diagnosisId": "DG-OPD-0271",
                        "date": "2026-10-14T12:00:00.000Z",
                        "ageAtVisit": "30",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Suspected Malignant tumer Lt femur",
                        "plan": "CNB",
                        "createdAt": "2026-10-14T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0220",
            "registrationNo": "1931051",
            "name": "Dalim",
            "phone": "01301112829",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-10-14T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0272",
                        "diagnosisId": "DG-OPD-0272",
                        "date": "2026-10-14T12:00:00.000Z",
                        "ageAtVisit": "23",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Pain swelling on Rt arm",
                        "plan": "CNB",
                        "createdAt": "2026-10-14T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0221",
            "registrationNo": "1930983",
            "name": "Ajim",
            "phone": "01827118271",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-10-14T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0273",
                        "diagnosisId": "DG-OPD-0273",
                        "date": "2026-10-14T12:00:00.000Z",
                        "ageAtVisit": "30",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "TB Rt distal femur",
                        "plan": "CNB",
                        "createdAt": "2026-10-14T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0222",
            "registrationNo": "188304",
            "name": "Abir Ahmed",
            "phone": "01716951534",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-10-14T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0274",
                        "diagnosisId": "DG-OPD-0274",
                        "date": "2026-10-14T12:00:00.000Z",
                        "ageAtVisit": "22",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "GCT Lt Distal Femur",
                        "plan": "MRI, CNB",
                        "createdAt": "2026-10-14T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0223",
            "registrationNo": "858646",
            "name": "Murad",
            "phone": "01986042256",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-10-14T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0275",
                        "diagnosisId": "DG-OPD-0275",
                        "date": "2026-10-14T12:00:00.000Z",
                        "ageAtVisit": "19",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "osteolytic lession Rt tibia",
                        "plan": "MRI, CNB",
                        "createdAt": "2026-10-14T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0224",
            "registrationNo": "1930978",
            "name": "Raisha",
            "phone": "01977041734",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-10-14T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0276",
                        "diagnosisId": "DG-OPD-0276",
                        "date": "2026-10-14T12:00:00.000Z",
                        "ageAtVisit": "7",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Swelling in Left popliteal region -4 Months",
                        "plan": "MRI",
                        "createdAt": "2026-10-14T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0225",
            "registrationNo": "1921601",
            "name": "Munni",
            "phone": "",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-10-14T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0277",
                        "diagnosisId": "DG-OPD-0277",
                        "date": "2026-10-14T12:00:00.000Z",
                        "ageAtVisit": "31",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "custic lession Rt Calcanium",
                        "plan": "curettage bone shaft",
                        "createdAt": "2026-10-14T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0226",
            "registrationNo": "1883801",
            "name": "Sojib",
            "phone": "01720625748",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-10-14T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0278",
                        "diagnosisId": "DG-OPD-0278",
                        "date": "2026-10-14T12:00:00.000Z",
                        "ageAtVisit": "29",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "ulerated lession Lt proximal thus dermatotibosarcoma podtobera",
                        "plan": "external hemipelytic free flus",
                        "createdAt": "2026-10-14T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0227",
            "registrationNo": "1951024",
            "name": "Bahadur",
            "phone": "01731922448",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-10-14T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0280",
                        "diagnosisId": "DG-OPD-0280",
                        "date": "2026-10-14T12:00:00.000Z",
                        "ageAtVisit": "12",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "bone bump medial end Lt clavical",
                        "plan": "CNB",
                        "createdAt": "2026-10-14T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0228",
            "registrationNo": "1921970",
            "name": "Nupur",
            "phone": "01611391069",
            "gender": "Female",
            "email": "",
            "dob": "",
            "createdAt": "2026-10-14T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0282",
                        "diagnosisId": "DG-OPD-0282",
                        "date": "2026-10-14T12:00:00.000Z",
                        "ageAtVisit": "15",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Neoadjurent chemo+osteosarcoma, 6 cycle NACT",
                        "plan": "lole, Endoprosthesis",
                        "createdAt": "2026-10-14T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0229",
            "registrationNo": "1929878",
            "name": "Osama",
            "phone": "",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-10-14T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0283",
                        "diagnosisId": "DG-OPD-0283",
                        "date": "2026-10-14T12:00:00.000Z",
                        "ageAtVisit": "2",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "iosteolytic lession Rt Radin",
                        "plan": "CNB",
                        "createdAt": "2026-10-14T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      },
      {
            "id": "PT-OPD-0230",
            "registrationNo": "1930500",
            "name": "Samour",
            "phone": "01762552136",
            "gender": "Male",
            "email": "",
            "dob": "",
            "createdAt": "2026-10-14T12:00:00.000Z",
            "entries": [
                  {
                        "id": "EN-OPD-0284",
                        "diagnosisId": "DG-OPD-0284",
                        "date": "2026-10-14T12:00:00.000Z",
                        "ageAtVisit": "3.6",
                        "recordType": "OPD",
                        "bedNo": "",
                        "history": "",
                        "diagnosis": "Suspected osteosarcoma physical injur Lt distal femur",
                        "plan": "CNB",
                        "createdAt": "2026-10-14T12:00:00.000Z",
                        "attachments": []
                  }
            ]
      }
];
  }

  function loadPatients() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) return parsed;
      }
      const seeded = seedPatients();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    } catch (error) {
      console.error("Could not load local PMIS data:", error);
      return seedPatients();
    }
  }

  let patients = loadPatients();

  function savePatients() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(patients));
    } catch (error) {
      console.error("Could not save local PMIS data:", error);
      toast("Local storage is full or unavailable. Your changes could not be saved.", true);
      throw error;
    }
  }

  function fileDatabase() {
    if (!window.indexedDB) return Promise.reject(new Error("This browser does not support local file storage."));
    if (!databasePromise) {
      databasePromise = new Promise(function (resolve, reject) {
        const request = indexedDB.open(DB_NAME, 1);
        request.onupgradeneeded = function () {
          const db = request.result;
          if (!db.objectStoreNames.contains("files")) db.createObjectStore("files", { keyPath: "id" });
        };
        request.onsuccess = function () { resolve(request.result); };
        request.onerror = function () { reject(request.error || new Error("Could not open local file storage.")); };
      });
    }
    return databasePromise;
  }

  async function storeFile(id, file) {
    const db = await fileDatabase();
    return new Promise(function (resolve, reject) {
      const transaction = db.transaction("files", "readwrite");
      transaction.objectStore("files").put({ id: id, blob: file, name: file.name || id, type: file.type });
      transaction.oncomplete = function () { resolve(); };
      transaction.onerror = function () { reject(transaction.error || new Error("Could not store the file.")); };
    });
  }

  async function getFile(id) {
    const db = await fileDatabase();
    return new Promise(function (resolve, reject) {
      const request = db.transaction("files", "readonly").objectStore("files").get(id);
      request.onsuccess = function () { resolve(request.result || null); };
      request.onerror = function () { reject(request.error || new Error("Could not load the file.")); };
    });
  }

  function makeDemoReport() {
    const reportLines = [
      "BT",
      "/F1 20 Tf",
      "50 740 Td (ORTHOPEDIC ONCOLOGY DEMO DIAGNOSTIC REPORT) Tj",
      "/F1 12 Tf",
      "0 -32 Td (SYNTHETIC TEST FILE - NOT FOR CLINICAL USE) Tj",
      "0 -42 Td (Patient: Amina Rahman) Tj",
      "0 -20 Td (Patient ID: PT-2026-0001) Tj",
      "0 -20 Td (Diagnosis ID: DG-2026-0099) Tj",
      "0 -20 Td (Report date: " + new Date().toISOString().slice(0, 10) + ") Tj",
      "0 -36 Td (DEMO SECTIONS) Tj",
      "0 -22 Td (Panel A: SAMPLE-001) Tj",
      "0 -20 Td (Panel B: SAMPLE-002) Tj",
      "0 -20 Td (Panel C: SAMPLE-003) Tj",
      "0 -40 Td (All values are placeholders. No tests were performed.) Tj",
      "0 -20 Td (This report contains no clinical findings or treatment advice.) Tj",
      "ET"
    ].join("\n");
    const objects = [
      "<< /Type /Catalog /Pages 2 0 R >>",
      "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
      "<< /Length " + reportLines.length + " >>\nstream\n" + reportLines + "\nendstream"
    ];
    let pdf = "%PDF-1.4\n";
    const offsets = [0];
    objects.forEach(function (object, index) {
      offsets.push(pdf.length);
      pdf += (index + 1) + " 0 obj\n" + object + "\nendobj\n";
    });
    const xrefOffset = pdf.length;
    pdf += "xref\n0 " + (objects.length + 1) + "\n0000000000 65535 f \n";
    offsets.slice(1).forEach(function (offset) {
      pdf += String(offset).padStart(10, "0") + " 00000 n \n";
    });
    pdf += "trailer\n<< /Size " + (objects.length + 1) + " /Root 1 0 R >>\nstartxref\n" + xrefOffset + "\n%%EOF";
    return new Blob([pdf], { type: "application/pdf" });
  }

  function makeDemoImage() {
    return new Promise(function (resolve, reject) {
      const canvas = document.createElement("canvas");
      canvas.width = 720;
      canvas.height = 460;
      const context = canvas.getContext("2d");
      if (!context) {
        reject(new Error("Could not create the sample image."));
        return;
      }
      context.fillStyle = "#f4f8f8";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = "#087f8c";
      context.fillRect(0, 0, canvas.width, 72);
      context.fillStyle = "#ffffff";
      context.font = "700 24px sans-serif";
      context.fillText("SYNTHETIC TEST IMAGE", 28, 43);
      context.fillStyle = "#263b40";
      context.font = "18px sans-serif";
      context.fillText("Illustrative preview only - not a medical image", 28, 112);
      context.strokeStyle = "#c5dddd";
      context.lineWidth = 1;
      for (let x = 35; x <= 685; x += 50) {
        context.beginPath();
        context.moveTo(x, 150);
        context.lineTo(x, 360);
        context.stroke();
      }
      for (let y = 160; y <= 360; y += 40) {
        context.beginPath();
        context.moveTo(35, y);
        context.lineTo(685, y);
        context.stroke();
      }
      context.strokeStyle = "#087f8c";
      context.lineWidth = 4;
      context.beginPath();
      for (let x = 38; x <= 682; x += 4) {
        const y = 265 + Math.sin(x / 28) * 26 + (x % 170 < 12 ? -48 : 0);
        if (x === 38) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      context.stroke();
      context.fillStyle = "#607579";
      context.font = "14px sans-serif";
      context.fillText("DEMO DATA / NOT FOR CLINICAL USE", 28, 420);
      canvas.toBlob(function (blob) {
        if (blob) resolve(blob);
        else reject(new Error("Could not render the sample image."));
      }, "image/png");
    });
  }

  function makeDemoVideo() {
    return new Promise(function (resolve, reject) {
      if (!HTMLCanvasElement.prototype.captureStream || !window.MediaRecorder) {
        reject(new Error("This browser cannot create the synthetic video preview."));
        return;
      }
      const canvas = document.createElement("canvas");
      canvas.width = 480;
      canvas.height = 270;
      const context = canvas.getContext("2d");
      if (!context) {
        reject(new Error("Could not create the sample video."));
        return;
      }
      const stream = canvas.captureStream(5);
      const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp8") ? "video/webm;codecs=vp8" : "video/webm";
      let recorder;
      try {
        recorder = new MediaRecorder(stream, { mimeType: mimeType, videoBitsPerSecond: 180000 });
      } catch (error) {
        stream.getTracks().forEach(function (track) { track.stop(); });
        reject(error);
        return;
      }
      const chunks = [];
      let timer;
      let frame = 0;
      function draw() {
        context.fillStyle = "#e7f6f3";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.fillStyle = "#087f8c";
        context.fillRect(0, 0, canvas.width, 56);
        context.fillStyle = "#fff";
        context.font = "700 20px sans-serif";
        context.fillText("SYNTHETIC DEMO VIDEO", 22, 36);
        context.fillStyle = "#263b40";
        context.font = "15px sans-serif";
        context.fillText("Illustrative test media - not a clinical record", 22, 91);
        context.strokeStyle = "#087f8c";
        context.lineWidth = 4;
        context.beginPath();
        context.moveTo(20, 184);
        for (let x = 20; x < 460; x += 5) {
          const y = 172 + Math.sin((x + frame * 10) / 18) * 15 + (x % 105 < 8 ? -34 : 0);
          context.lineTo(x, y);
        }
        context.stroke();
        context.fillStyle = "#72868a";
        context.font = "13px sans-serif";
        context.fillText("Playback sample / no patient footage", 22, 236);
      }
      recorder.ondataavailable = function (event) {
        if (event.data.size) chunks.push(event.data);
      };
      recorder.onerror = function (event) {
        if (timer) window.clearInterval(timer);
        stream.getTracks().forEach(function (track) { track.stop(); });
        reject(event.error || new Error("Could not record the sample video."));
      };
      recorder.onstop = function () {
        stream.getTracks().forEach(function (track) { track.stop(); });
        const video = new Blob(chunks, { type: "video/webm" });
        if (!video.size) {
          reject(new Error("The browser produced an empty sample video."));
          return;
        }
        resolve(video);
      };
      draw();
      recorder.start();
      timer = window.setInterval(function () {
        frame += 1;
        draw();
        if (frame >= 8) {
          window.clearInterval(timer);
          recorder.stop();
        }
      }, 200);
    });
  }

  async function ensureDemoAttachments() {
    const patient = patients.find(function (item) { return item.id === "PT-2026-0001"; });
    if (!patient) return;
    const definitions = [
      { id: "DEMO-REPORT-001", name: "sample-diagnostic-report.pdf", type: "application/pdf", create: makeDemoReport },
      { id: "DEMO-IMAGE-001", name: "sample-test-image.png", type: "image/png", create: makeDemoImage },
      { id: "DEMO-VIDEO-001", name: "sample-demo-video.webm", type: "video/webm", create: makeDemoVideo }
    ];
    const samples = [];
    for (const definition of definitions) {
      let stored = await getFile(definition.id);
      if (!stored) {
        const blob = await definition.create();
        await storeFile(definition.id, blob);
        stored = { blob: blob };
      }
      samples.push(Object.assign({}, definition, { size: stored.blob.size }));
    }

    let entry = patient.entries.find(function (item) { return item.id === "EN-DEMO-0001"; });
    let changed = false;
    if (!entry) {
      entry = {
        id: "EN-DEMO-0001",
        diagnosisId: "DG-2026-0099",
        date: new Date().toISOString(),
        history: "Fictional demo entry. Its attachments are synthetic previews for testing the viewer only.",
        diagnosis: "Diagnostic report and media (demo)",
        createdAt: new Date().toISOString(),
        attachments: []
      };
      patient.entries.unshift(entry);
      changed = true;
    }
    samples.forEach(function (sample) {
      if (!entry.attachments.some(function (file) { return file.id === sample.id; })) {
        entry.attachments.push({
          id: sample.id,
          name: sample.name,
          type: sample.type,
          size: sample.size,
          uploadedAt: entry.date,
          patientId: patient.id,
          entryId: entry.id,
          diagnosisId: entry.diagnosisId
        });
        changed = true;
      }
    });
    if (changed) savePatients();
  }

  function toast(message, error) {
    const region = document.getElementById("toast-region");
    const element = document.createElement("div");
    element.className = "toast" + (error ? " error" : "");
    element.textContent = message;
    region.appendChild(element);
    window.setTimeout(function () { element.remove(); }, 4200);
  }

  function restoreDemoSession() {
    try {
      const saved = localStorage.getItem(SESSION_STORAGE_KEY);
      if (saved && saved !== "doctor") {
        const user = getUsers().find(function (item) { return item.id === saved; });
        if (user) state.user = { id: user.id, name: user.name, role: user.role, email: user.email, image: user.image };
      }
    } catch (error) { console.error("Could not restore PMIS session:", error); }
  }  function saveDemoSession() {
    try {
      localStorage.setItem(SESSION_STORAGE_KEY, state.user && state.user.id ? state.user.id : "");
      return true;
    } catch (error) {
      console.error("Could not save PMIS demo session:", error);
      return false;
    }
  }

  function clearDemoSession() {
    try {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      return true;
    } catch (error) {
      console.error("Could not clear PMIS demo session:", error);
      return false;
    }
  }

  function getUsers() { try { return JSON.parse(localStorage.getItem(USERS_STORAGE_KEY) || "[]"); } catch (error) { return []; } }
  function saveUsers(users) { localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users)); }
  function seedInitialAdmin() {
    const email = "admin@oomptd.com";
    const users = getUsers();
    const existing = users.find(function (item) { return item.email === email; });
    const account = { id: existing ? existing.id : "oomptd-initial-admin", name: "Admin", email: email, role: "Administrator", salt: "oomptd-initial-admin-v1", passwordHash: "773578b81604747abd63c34bfbc055b1ed40206719b16289791de38de5429fdc", image: existing ? existing.image : "", createdAt: existing ? existing.createdAt : new Date().toISOString() };
    if (existing) users[users.indexOf(existing)] = account;
    else users.push(account);
    saveUsers(users);
  }
  function hashPassword(password, salt) {
    const encoder = new TextEncoder();
    return crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]).then(function (key) {
      return crypto.subtle.deriveBits({ name: "PBKDF2", salt: encoder.encode(salt), iterations: 120000, hash: "SHA-256" }, key, 256);
    }).then(function (bits) { return Array.from(new Uint8Array(bits)).map(function (n) { return n.toString(16).padStart(2, "0"); }).join(""); });
  }
  function renderLogin(errorMessage) {
    state.user = null;
    app.innerHTML = `
      <section class="login-page">
        <div class="login-art">
          <div class="brand"><img class="brand-logo" src="./assets/orthopedic-oncology-logo.png?v=purple2" alt="Orthopedic Oncology and Musculoskeletal Tumor Patient Database logo" /><span class="brand-copy">Orthopedic Oncology<br />Musculoskeletal Tumor<br />Patient Database</span></div>
          <div class="login-art-copy">
            <span class="eyebrow" style="color:#b9efea">PATIENT MANAGEMENT</span>
            <h1>Better care starts with a clearer picture.</h1>
            <p>Find the right record quickly. Keep every visit and attachment together, right where your team needs it.</p>
            <div class="art-tags"><span>Quick patient search</span><span>One connected history</span><span>Files in context</span></div>
          </div>
          <div class="login-foot">Orthopedic Oncology & Musculoskeletal Tumor Patient Database · Demo workspace</div>
        </div>
        <div class="login-panel">
          <form id="login-form" class="login-form">
            <span class="eyebrow">WELCOME BACK</span>
            <h2>Sign in</h2>
            <p>Enter your workspace credentials to continue.</p>
            ${errorMessage ? `<div class="login-error" role="alert">${escapeHtml(errorMessage)}</div>` : ""}
            <div class="field">
              <label for="username">Email</label>
              <div class="input-wrap"><span class="input-icon">♙</span><input id="username" name="username" autocomplete="username" type="email" placeholder="name@example.com" required /></div>
            </div>
            <div class="field">
              <label for="password">Password</label>
              <div class="input-wrap"><span class="input-icon">⌑</span><input id="password" name="password" type="password" autocomplete="current-password" placeholder="Enter your password" required /></div>
            </div>
            <button class="button" type="submit">Sign in <span aria-hidden="true">${svg.arrow}</span></button>

          </form>
        </div>
      </section>`;
    document.getElementById("login-form").addEventListener("submit", async function (event) {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const email = String(data.get("username")).trim().toLowerCase();
      const password = String(data.get("password"));
      const user = getUsers().find(function (item) { return item.email === email; });
      const valid = !!user && await hashPassword(password, user.salt) === user.passwordHash;
      if (!valid) { renderLogin("Those credentials didn't match. Please try again."); return; }
      if (user) state.user = { id: user.id, name: user.name, role: user.role, email: user.email, image: user.image };
      let demoError = null;
      try {
        await demoAssetsPromise;
      } catch (error) {
        console.error("Could not prepare PMIS sample attachments:", error);
        demoError = error;
      }
      const sessionSaved = saveDemoSession();
      state.page = "dashboard";
      render();
      if (!sessionSaved) toast("Your sign-in could not be saved in this browser. You may need to sign in again after reloading.", true);
      if (demoError) toast("Demo sample attachments could not be prepared: " + demoError.message, true);
    });
  }

  function shell(content, title) {
    const nav = [
      ["dashboard", svg.home, "Home"],
      ["patients", svg.patients, "Patients"],
      ["new-patient", svg.plus, "New patient"]
    ];
    if (state.user.role === "Administrator") nav.push(["admin-users", "♙", "Manage users"]);
    app.innerHTML = `
      <div class="app-shell">
        <aside class="sidebar">
          <div class="brand"><img class="brand-logo" src="./assets/orthopedic-oncology-logo.png?v=purple2" alt="" /><span class="brand-copy">Orthopedic Oncology<br />Musculoskeletal Tumor<br />Patient Database</span></div>
          <div class="nav-caption">Workspace</div>
          <nav class="nav-list" aria-label="Main navigation">
            ${nav.map(function (item) { return `<button type="button" class="nav-item ${state.page === item[0] || (state.page === "profile" && item[0] === "patients") ? "active" : ""}" data-page="${item[0]}"><span class="nav-icon">${item[1]}</span>${item[2]}</button>`; }).join("")}
          </nav>
          <div class="sidebar-bottom">

            <div class="user-mini">${userAvatar("avatar")}<span class="user-mini-text">${escapeHtml(state.user.name)}<small>${escapeHtml(state.user.role)}</small></span><button class="logout-button" type="button" data-action="logout" aria-label="Sign out" title="Sign out">${svg.logout}</button></div>
          </div>
        </aside>
        <section class="main-column">
          <header class="topbar">
            <div class="crumbs"><span>Workspace</span><span aria-hidden="true">/</span><strong>${escapeHtml(title)}</strong></div>
            <div class="topbar-right"><span class="quick-search-hint">Quick search <kbd>Ctrl</kbd> <kbd>K</kbd></span>${userAvatar("avatar")}</div>
          </header>
          <main class="main-content">${content}</main>
        </section>
      </div>
      ${state.modal ? renderModal() : ""}`;
    app.querySelector('[data-action="logout"]').addEventListener("click", function () {
      const sessionCleared = clearDemoSession();
      state.user = null;
      state.page = "dashboard";
      renderLogin();
      if (!sessionCleared) toast("Could not clear the saved sign-in from this browser.", true);
    });
    bindGlobalActions();
    bindVideoFallback();
    bindDemoVideoPlayer();
    if (state.page === "dashboard") bindDashboard();
    if (state.page === "patients") bindPatientList();
    if (state.page === "new-patient") bindNewPatient();
    if (state.page === "profile") bindProfile();
    if (state.page === "admin-users") bindAdminUsers();
  }

  function renderDashboard() {
    const totalEntries = patients.reduce(function (count, patient) { return count + patient.entries.length; }, 0);
    const recent = patients.slice().sort(function (a, b) { return new Date(b.createdAt) - new Date(a.createdAt); }).slice(0, 4);
    const latestEntries = patients.flatMap(function (patient) {
      return patient.entries.map(function (entry) { return Object.assign({ patient: patient }, entry); });
    }).sort(function (a, b) { return new Date(b.date) - new Date(a.date); }).slice(0, 4);
    return `
      <section class="welcome-strip">
        <div class="welcome-copy"><span class="eyebrow">YOUR CLINICAL WORKSPACE</span><h1>Good day, ${escapeHtml(state.user.name.split(" ")[1] || "Doctor")}.</h1><p>Search a patient or diagnosis and get straight to the record you need.</p></div>
        <div class="welcome-actions"><button class="button" type="button" data-page="new-patient">${svg.plus} Add patient</button><button class="button secondary" type="button" data-page="patients">View patient list ${svg.arrow}</button></div>
      </section>
      <section class="stats-grid" aria-label="Workspace statistics">
        <div class="surface stat-card"><span class="stat-icon">♧</span><div><div class="stat-label">Total patients</div><div class="stat-number">${patients.length}</div></div></div>
        <div class="surface stat-card"><span class="stat-icon">▦</span><div><div class="stat-label">Medical entries</div><div class="stat-number">${totalEntries}</div></div></div>
        <div class="surface stat-card"><span class="stat-icon">▤</span><div><div class="stat-label">Attachments</div><div class="stat-number">${countAttachments()}</div></div></div>
        <div class="surface stat-card"><span class="stat-icon">⌕</span><div><div class="stat-label">Search keys</div><div class="stat-number">5</div></div></div>
      </section>
      <section class="surface search-panel">
        <div class="section-title"><div><h2>Find a patient</h2><p>Search by one identifier at a time. Results update as you type.</p></div><span class="pill">${svg.shield} Demo only</span></div>
        <div class="search-modes" role="group" aria-label="Search by">
          ${[["name", "Patient name"], ["registrationNo", "Reg No"], ["patientId", "Patient ID"], ["diagnosisId", "Diagnosis ID"], ["phone", "Phone number"]].map(function (option) {
            return `<button class="search-mode ${state.searchMode === option[0] ? "active" : ""}" type="button" data-search-mode="${option[0]}">${option[1]}</button>`;
          }).join("")}
        </div>
        <form id="search-form" class="search-row">
          <div class="search-input-row"><span class="input-icon">${svg.search}</span><input id="patient-search" class="search-input" value="${escapeHtml(state.query)}" placeholder="${searchPlaceholder()}" autocomplete="off" aria-label="Search ${escapeHtml(state.searchMode)}" /></div>
          <button class="button" type="submit">${svg.search} Search</button><button class="button secondary" type="button" data-action="clear-search">Clear</button>
        </form>
        <div id="search-results" class="results-wrap">${renderSearchResults()}</div>
      </section>
      <section class="recent-grid">
        <div class="surface recent-card"><div class="section-title"><div><h2>Recently added</h2><p>Quick access to recent patient records</p></div><button class="table-action" type="button" data-page="patients">All patients ${svg.arrow}</button></div>
          <div class="recent-patients">${recent.map(function (patient) { return `<button type="button" class="recent-patient" data-open-patient="${escapeHtml(patient.id)}"><span class="avatar">${initials(patient.name)}</span><span class="recent-patient-info">${escapeHtml(patient.name)}<small>${escapeHtml(patient.registrationNo || patient.id)}${patient.phone ? " · " + escapeHtml(patient.phone) : ""}</small></span><span class="muted">${svg.arrow}</span></button>`; }).join("")}</div>
        </div>
        <div class="surface recent-card"><div class="section-title"><div><h2>Latest activity</h2><p>Most recent medical entries</p></div></div>
          ${latestEntries.map(function (entry) { return `<div class="entry-row"><div class="entry-date">${formatDate(entry.date, { day: "numeric", month: "short" })}</div><div class="entry-copy"><strong>${escapeHtml(entry.diagnosis || entry.plan || "Medical entry")}</strong><small>${escapeHtml(entry.patient.name)} · ${escapeHtml(entry.diagnosisId)}</small></div></div>`; }).join("")}
        </div>
      </section>`;
  }

  function searchPlaceholder() {
    return {
      name: "Start typing a patient name…",
      registrationNo: "Enter the exact Reg No…",
      patientId: "Enter the exact Patient ID…",
      diagnosisId: "Enter the exact Diagnosis ID…",
      phone: "Type a phone number…"
    }[state.searchMode];
  }

  function countAttachments() {
    return patients.reduce(function (total, patient) {
      return total + patient.entries.reduce(function (sum, entry) { return sum + (entry.attachments || []).length; }, 0) + (patient.attachments || []).length;
    }, 0);
  }

  function findSearchMatches(query) {
    const needle = query.trim();
    if (!needle) return [];
    if (state.searchMode === "diagnosisId") {
      return patients.flatMap(function (patient) {
        return patient.entries.filter(function (entry) { return entry.diagnosisId.toLowerCase() === needle.toLowerCase(); }).map(function (entry) {
          return { patient: patient, entry: entry };
        });
      });
    }
    return patients.filter(function (patient) {
      if (state.searchMode === "registrationNo") return String(patient.registrationNo || "").toLowerCase() === needle.toLowerCase();
      if (state.searchMode === "patientId") return patient.id.toLowerCase() === needle.toLowerCase();
      if (state.searchMode === "phone") {
        const phone = String(patient.phone || "").replace(/\D/g, "");
        const input = needle.replace(/\D/g, "");
        return input.length > 0 && phone.indexOf(input) !== -1;
      }
      return String(patient.name || "").toLowerCase().includes(needle.toLowerCase());
    }).map(function (patient) { return { patient: patient, entry: null }; });
  }

  function renderSearchResults() {
    const query = state.query.trim();
    if (!query) return `<div class="empty-state"><span class="empty-icon">${svg.search}</span><strong>Search by five keys</strong>Choose a search key and enter a name, Reg No, Patient ID, Diagnosis ID, or phone.</div>`;
    const results = findSearchMatches(query);
    if (!results.length) return `<div class="empty-state"><strong>No matching patient or diagnosis found</strong>Check the search term or clear it to start again.</div>`;
    const diagnosisSearch = state.searchMode === "diagnosisId";
    return `<div class="section-title"><div><h2>Search results</h2><p>${results.length} ${results.length === 1 ? "match" : "matches"}${diagnosisSearch ? " · exact Diagnosis ID" : ""}</p></div></div>
      <div class="table-wrap"><table><thead><tr><th>Patient ID</th><th>Reg No</th><th>Patient name</th><th>Phone</th><th>${diagnosisSearch ? "Matching diagnosis" : "Latest diagnosis"}</th><th>Entry date</th><th>Action</th></tr></thead><tbody>
      ${results.map(function (result) {
        const patient = result.patient;
        const entry = result.entry || patient.entries.slice().sort(function (a, b) { return new Date(b.date) - new Date(a.date); })[0];
        return `<tr><td><span class="id-text">${escapeHtml(patient.id)}</span></td><td>${escapeHtml(patient.registrationNo || "—")}</td><td><button type="button" class="patient-link" data-open-patient="${escapeHtml(patient.id)}">${escapeHtml(patient.name)}</button></td><td>${escapeHtml(patient.phone || "—")}</td><td>${entry ? `<span class="id-text">${escapeHtml(entry.diagnosisId)}</span><br />${escapeHtml(entry.diagnosis || entry.plan || "Medical entry")}` : "No entries"}</td><td>${entry ? formatDate(entry.date) : "—"}</td><td><button type="button" class="table-action" data-open-patient="${escapeHtml(patient.id)}" ${entry && diagnosisSearch ? `data-focus-entry="${escapeHtml(entry.id)}"` : ""}>Open record ${svg.arrow}</button></td></tr>`;
      }).join("")}</tbody></table></div>`;
  }

  function bindDashboard() {
    app.querySelectorAll("[data-search-mode]").forEach(function (button) {
      button.addEventListener("click", function () {
        state.searchMode = button.dataset.searchMode;
        state.query = "";
        render();
        document.getElementById("patient-search").focus();
      });
    });
    const input = document.getElementById("patient-search");
    input.addEventListener("input", function () {
      state.query = input.value;
      window.clearTimeout(searchTimer);
      searchTimer = window.setTimeout(function () {
        const results = document.getElementById("search-results");
        if (results) results.innerHTML = renderSearchResults();
        bindOpenPatientButtons();
      }, 120);
    });
    document.getElementById("search-form").addEventListener("submit", function (event) {
      event.preventDefault();
      state.query = input.value;
      document.getElementById("search-results").innerHTML = renderSearchResults();
      bindOpenPatientButtons();
    });
    app.querySelector('[data-action="clear-search"]').addEventListener("click", function () {
      state.query = "";
      render();
      document.getElementById("patient-search").focus();
    });
    bindOpenPatientButtons();
  }

  function renderPatientList() {
    const query = state.listQuery.trim().toLowerCase();
    const filtered = patients.filter(function (patient) {
      const textMatches = !query || [patient.name, patient.registrationNo, patient.id, patient.phone].some(function (value) {
        return String(value || "").toLowerCase().includes(query);
      });
      const latest = patient.entries.slice().sort(function (a, b) { return new Date(b.date) - new Date(a.date); })[0];
      const updatedDate = String(latest ? latest.date : patient.createdAt || "").slice(0, 10);
      const afterStart = !state.listDateFrom || updatedDate >= state.listDateFrom;
      const beforeEnd = !state.listDateTo || updatedDate <= state.listDateTo;
      return textMatches && afterStart && beforeEnd;
    });
    return `<div class="page-heading"><div><span class="eyebrow">RECORDS</span><h1>Patients</h1><p>Search and open patient records without leaving the list.</p></div><div class="heading-actions"><button class="button" type="button" data-page="new-patient">${svg.plus} New patient</button></div></div>
      <section class="surface search-panel">
        <div class="toolbar patient-list-toolbar"><input id="patient-list-filter" class="search-input" value="${escapeHtml(state.listQuery)}" placeholder="Filter by name, Reg No, Patient ID or phone…" aria-label="Filter patient list" /><label class="date-filter-field" for="patient-date-from"><span>From</span><input id="patient-date-from" class="search-input" type="date" value="${escapeHtml(state.listDateFrom)}" aria-label="Updated from date" /></label><label class="date-filter-field" for="patient-date-to"><span>To</span><input id="patient-date-to" class="search-input" type="date" value="${escapeHtml(state.listDateTo)}" aria-label="Updated to date" /></label><span class="list-count">${filtered.length} ${filtered.length === 1 ? "patient" : "patients"}</span></div>
        ${filtered.length ? `<div class="table-wrap"><table><thead><tr><th>Patient ID</th><th>Reg No</th><th>Patient name</th><th>Phone</th><th>Entries</th><th>Last updated</th><th></th></tr></thead><tbody>${filtered.map(function (patient) {
          const latest = patient.entries.slice().sort(function (a, b) { return new Date(b.date) - new Date(a.date); })[0];
          return `<tr><td><span class="id-text">${escapeHtml(patient.id)}</span></td><td>${escapeHtml(patient.registrationNo || "—")}</td><td><button type="button" class="patient-link" data-open-patient="${escapeHtml(patient.id)}">${escapeHtml(patient.name)}</button></td><td>${escapeHtml(patient.phone || "—")}</td><td>${patient.entries.length}</td><td>${latest ? formatDate(latest.date) : formatDate(patient.createdAt)}</td><td><button class="table-action" type="button" data-open-patient="${escapeHtml(patient.id)}">Open ${svg.arrow}</button></td></tr>`;
        }).join("")}</tbody></table></div>` : `<div class="empty-state"><strong>No patients found</strong>Try different search terms or dates, or register a new patient.</div>`}
      </section>`;
  }

  function bindPatientList() {
    const input = document.getElementById("patient-list-filter");
    input.addEventListener("input", function () {
      state.listQuery = input.value;
      const cursor = input.selectionStart;
      render();
      const next = document.getElementById("patient-list-filter");
      next.focus();
      next.setSelectionRange(cursor, cursor);
    });
    ["patient-date-from", "patient-date-to"].forEach(function (id) {
      const dateInput = document.getElementById(id);
      dateInput.addEventListener("change", function () {
        state.listDateFrom = document.getElementById("patient-date-from").value;
        state.listDateTo = document.getElementById("patient-date-to").value;
        render();
      });
    });
    bindOpenPatientButtons();
  }

  function nextId(kind) {
    const max = patients.reduce(function (highest, patient) {
      const ids = kind === "patient" ? [patient.id] : patient.entries.map(function (entry) { return entry[kind === "diagnosis" ? "diagnosisId" : "id"]; });
      ids.forEach(function (id) {
        const match = String(id || "").match(/(\d+)$/);
        if (match) highest = Math.max(highest, Number(match[1]));
      });
      return highest;
    }, 0);
    const prefix = kind === "patient" ? "PT" : kind === "diagnosis" ? "DG" : "EN";
    return prefix + "-" + new Date().getFullYear() + "-" + String(max + 1).padStart(4, "0");
  }

  function renderNewPatient() {
    return `<div class="page-heading"><div><span class="eyebrow">REGISTRATION</span><h1>New patient</h1><p>Create a patient record and add the first dated medical entry.</p></div></div>
      <form id="new-patient-form" class="surface form-card">
        <div class="section-title"><div><h2>Patient information</h2><p>Patient ID and creation time are generated when you save.</p></div></div>
        <div class="form-grid">
          <div class="field"><label for="patient-name">Patient name <span class="required">*</span></label><input id="patient-name" name="name" required maxlength="120" placeholder="Enter full name" /></div>
          <div class="field full"><label for="patient-photo-new">Patient profile picture</label><input id="patient-photo-new" type="file" accept="image/*" /><small class="muted">JPG, PNG, GIF or WebP · Up to 5 MB</small></div>
          <div class="field"><label for="patient-registration">Registration number</label><input id="patient-registration" name="registrationNo" maxlength="40" placeholder="Hospital registration number" /></div>
          <div class="field"><label for="patient-nid">NID number</label><input id="patient-nid" name="nidNumber" maxlength="40" placeholder="National ID number" /></div>
          <div class="field"><label for="patient-health-card">Health Card Number</label><input id="patient-health-card" name="healthCardNumber" maxlength="60" placeholder="Health card number" /></div>
          <div class="field"><label for="patient-phone">Phone number</label><input id="patient-phone" name="phone" maxlength="32" placeholder="e.g. +880 1712-345678" /></div>
          <div class="field"><label for="patient-gender">Gender</label><select id="patient-gender" name="gender"><option value="">Not specified</option><option>Female</option><option>Male</option><option>Other</option></select></div>
          <div class="field"><label for="patient-email">Email address</label><input id="patient-email" name="email" type="email" maxlength="160" placeholder="name@example.com" /></div>
          <div class="field"><label for="patient-dob">Date of birth</label><input id="patient-dob" name="dob" type="date" /></div>
          <div class="field"><label for="patient-age">Age</label><input id="patient-age" name="ageAtVisit" maxlength="32" placeholder="e.g. 10 or 6 months" /></div>
          <div class="field"><label for="patient-entry-date">Visit date</label><input id="patient-entry-date" name="date" type="date" value="${new Date().toISOString().slice(0, 10)}" /></div>
          <div class="field"><label for="patient-record-type">Record type</label><select id="patient-record-type" name="recordType"><option>OPD</option><option>Admitted</option></select></div>
          <div class="field"><label for="patient-bed-no">Bed number</label><input id="patient-bed-no" name="bedNo" maxlength="40" /></div>
          <div class="field full"><label for="patient-history">Medical history</label><textarea id="patient-history" name="history" maxlength="3000" placeholder="Relevant history for this visit"></textarea></div>
          <div class="field full"><label for="patient-treatment-history">Treatment History</label><textarea id="patient-treatment-history" name="treatmentHistory" maxlength="3000" placeholder="Previous and current treatment history"></textarea></div>
          <div class="field full"><label for="patient-operation-note">Operation Note</label><textarea id="patient-operation-note" name="operationNote" maxlength="3000" placeholder="Operation details and notes"></textarea></div>
          <div class="field full"><label for="patient-diagnosis">Diagnosis</label><input id="patient-diagnosis" name="diagnosis" maxlength="500" placeholder="Diagnosis or reason for visit" /></div>
          <div class="field full"><label for="patient-plan">Plan</label><textarea id="patient-plan" name="plan" maxlength="3000" placeholder="Investigation, treatment or follow-up plan"></textarea></div>
          <div class="field full"><label for="new-files">Documents and media</label><label class="upload-drop" for="new-files"><span><strong>＋ Add files</strong><small>PDF, Word, PowerPoint, Excel, images or video · Up to 25 MB per file</small></span></label><input class="file-input" id="new-files" type="file" multiple accept=".doc,.docx,.pdf,.ppt,.pptx,.xls,.xlsx,.csv,.jpg,.jpeg,.png,.gif,.bmp,.webp,.mp4,.webm,.mov,.avi" /><div id="selected-files" class="selected-files">No files selected</div></div>
        </div>
        <p class="form-hint">Possible matches are checked by name, registration number and phone number. Patient ID is generated by this demo.</p>
        <div id="duplicate-warning"></div>
        <div class="form-footer"><button class="button secondary" type="button" data-page="dashboard">Cancel</button><button class="button" type="submit">Save patient ${svg.arrow}</button></div>
      </form>`;
  }

  function bindNewPatient() {
    const fileInput = document.getElementById("new-files");
    fileInput.addEventListener("change", function () {
      state.pendingFiles = Array.from(fileInput.files);
      document.getElementById("selected-files").textContent = state.pendingFiles.length ? state.pendingFiles.map(function (file) { return file.name + " (" + prettySize(file.size) + ")"; }).join(" · ") : "No files selected";
    });
    const form = document.getElementById("new-patient-form");
    form.addEventListener("input", function () {
      const name = form.elements.name.value.trim().toLowerCase();
      const registrationNo = form.elements.registrationNo.value.trim().toLowerCase();
      const phone = form.elements.phone.value.replace(/\D/g, "");
      const likely = patients.filter(function (patient) {
        return (name && patient.name.toLowerCase() === name) ||
          (registrationNo && String(patient.registrationNo || "").toLowerCase() === registrationNo) ||
          (phone.length >= 7 && String(patient.phone || "").replace(/\D/g, "") === phone);
      });
      const warning = document.getElementById("duplicate-warning");
      warning.innerHTML = likely.length ? `<div class="detail-note" role="status"><strong>Possible existing record:</strong> ${likely.map(function (patient) { return `<button type="button" class="table-action" data-open-patient="${escapeHtml(patient.id)}">${escapeHtml(patient.name)} · ${escapeHtml(patient.id)}</button>`; }).join("")} Confirm this is a different patient before saving.</div>` : "";
      warning.querySelectorAll("[data-open-patient]").forEach(function (button) {
        button.addEventListener("click", function () {
          state.patientId = button.dataset.openPatient;
          state.page = "profile";
          render();
        });
      });
    });
    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      const data = new FormData(form);
      const name = String(data.get("name")).trim();
      const phone = String(data.get("phone") || "").trim();
      if (!name) return;
      const photoFile = document.getElementById("patient-photo-new").files[0] || null;
      if (photoFile && (!photoFile.type.startsWith("image/") || photoFile.size > 5 * 1024 * 1024)) {
        toast("Choose an image file up to 5 MB for the profile picture.", true);
        return;
      }
      if (!await validateFiles(state.pendingFiles)) return;
      const patient = {
        id: nextId("patient"), registrationNo: String(data.get("registrationNo") || "").trim(),
        nidNumber: String(data.get("nidNumber") || "").trim(), healthCardNumber: String(data.get("healthCardNumber") || "").trim(),
        name: name, phone: phone, gender: String(data.get("gender") || ""),
        email: String(data.get("email") || "").trim(), dob: String(data.get("dob") || ""),
        createdAt: new Date().toISOString(), entries: []
      };
      if (photoFile) {
        patient.photoId = "patient-photo-" + patient.id;
        try { await storeFile(patient.photoId, photoFile); } catch (error) { toast("Could not save the profile picture: " + error.message, true); return; }
      }
      if (String(data.get("history")).trim() || String(data.get("treatmentHistory")).trim() || String(data.get("operationNote")).trim() || String(data.get("diagnosis")).trim() ||
          String(data.get("plan")).trim() || String(data.get("bedNo")).trim() ||
          String(data.get("ageAtVisit")).trim() || String(data.get("recordType")) !== "OPD" ||
          state.pendingFiles.length) {
        const entry = {
          id: nextId("entry"), diagnosisId: nextId("diagnosis"),
          date: String(data.get("date")) ? new Date(String(data.get("date")) + "T12:00:00").toISOString() : new Date().toISOString(),
          ageAtVisit: String(data.get("ageAtVisit") || "").trim(),
          recordType: String(data.get("recordType") || "OPD"),
          bedNo: String(data.get("bedNo") || "").trim(),
          history: String(data.get("history")).trim(), treatmentHistory: String(data.get("treatmentHistory")).trim(), operationNote: String(data.get("operationNote")).trim(), diagnosis: String(data.get("diagnosis")).trim(),
          plan: String(data.get("plan") || "").trim(),
          createdAt: new Date().toISOString(), attachments: []
        };
        patient.entries.push(entry);
        try {
          entry.attachments = await persistFiles(state.pendingFiles, patient, entry);
        } catch (error) {
          toast("Could not save attachments: " + error.message, true);
          return;
        }
      }
      patients.unshift(patient);
      savePatients();
      state.pendingFiles = [];
      state.patientId = patient.id;
      state.page = "profile";
      render();
      toast("Patient record " + patient.id + " created.");
    });
  }

  function renderProfile() {
    const patient = patients.find(function (item) { return item.id === state.patientId; });
    if (!patient) {
      state.page = "patients";
      return renderPatientList();
    }
    const entries = patient.entries.slice().sort(function (a, b) { return new Date(b.date) - new Date(a.date); });
    const attachmentGroups = entries.map(function (entry) {
      return {
        date: entry.date,
        diagnosisId: entry.diagnosisId,
        title: entry.diagnosis || entry.plan || "Medical entry",
        files: entry.attachments || []
      };
    }).filter(function (group) { return group.files.length > 0; });
    const patientFilesByDate = new Map();
    (patient.attachments || []).forEach(function (file) {
      const parsedDate = file.uploadedAt ? new Date(file.uploadedAt) : null;
      const dateKey = parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate.toISOString().slice(0, 10) : "";
      const key = dateKey || "undated";
      if (!patientFilesByDate.has(key)) patientFilesByDate.set(key, []);
      patientFilesByDate.get(key).push(file);
    });
    patientFilesByDate.forEach(function (files, dateKey) {
      attachmentGroups.push({
        date: dateKey === "undated" ? "" : dateKey,
        diagnosisId: "",
        title: "Patient files · not linked to a visit",
        files: files
      });
    });
    attachmentGroups.sort(function (a, b) { return new Date(b.date || 0) - new Date(a.date || 0); });
    const attachmentCount = attachmentGroups.reduce(function (total, group) { return total + group.files.length; }, 0);
    return `<div class="page-heading"><div><span class="eyebrow">PATIENT RECORD</span><h1>Patient profile</h1><p>History, diagnoses and files stay connected to this patient.</p></div><div class="heading-actions"><button class="button secondary" type="button" data-page="patients">← Patient list</button><button class="button" type="button" data-action="add-entry">${svg.plus} Add medical entry</button></div></div>
      <section class="surface profile-top"><div class="profile-person"><span class="avatar profile-avatar" data-profile-avatar>${initials(patient.name)}<img data-profile-photo alt="" hidden /></span><div><h2>${escapeHtml(patient.name)}</h2><p>${escapeHtml(patient.id)}${patient.registrationNo ? " · Reg No " + escapeHtml(patient.registrationNo) : ""}${patient.phone ? " · " + escapeHtml(patient.phone) : ""}</p></div></div><div class="profile-header-actions"><label class="button secondary small" for="patient-photo">Upload photo</label><input id="patient-photo" class="file-input" type="file" accept="image/*" /><span class="pill">Active record</span></div></section>
      <section class="profile-meta">
        <div class="surface meta-card"><small>Patient ID</small><strong class="id-text">${escapeHtml(patient.id)}</strong></div>
        <div class="surface meta-card"><small>Registration number</small><strong>${escapeHtml(patient.registrationNo || "Not provided")}</strong></div>
        <div class="surface meta-card"><small>NID number</small><strong>${escapeHtml(patient.nidNumber || "Not provided")}</strong></div>
        <div class="surface meta-card"><small>Health Card Number</small><strong>${escapeHtml(patient.healthCardNumber || "Not provided")}</strong></div>
        <div class="surface meta-card"><small>Phone number</small><strong>${escapeHtml(patient.phone || "Not provided")}</strong></div>
        <div class="surface meta-card"><small>Gender</small><strong>${escapeHtml(patient.gender || "Not provided")}</strong></div>
        <div class="surface meta-card"><small>Email address</small><strong>${escapeHtml(patient.email || "Not provided")}</strong></div>
        <div class="surface meta-card"><small>Date of birth</small><strong>${patient.dob ? formatDate(patient.dob) : "Not provided"}</strong></div>
        <div class="surface meta-card"><small>Created</small><strong>${formatDate(patient.createdAt, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</strong></div>
        <div class="surface meta-card"><small>Medical entries</small><strong>${patient.entries.length}</strong></div>
      </section>
      <section class="profile-columns">
        <div class="surface content-card"><div class="section-title"><div><h2>Medical history</h2><p>${entries.length ? "Newest first · click an entry to see its details and files" : "Add a dated entry to start the patient history."}</p></div><button class="button small" type="button" data-action="add-entry">${svg.plus} Add entry</button></div>
          ${entries.length ? `<div class="timeline-wrap"><div class="timeline">${entries.map(renderTimelineEntry).join("")}</div></div>` : `<div class="empty-state"><span class="empty-icon">▦</span><strong>No medical entries yet</strong>New dated entries will be kept here without replacing history.</div>`}
        </div>
        <div class="surface content-card"><div class="section-title"><div><h2>Documents & media</h2><p>${attachmentCount} ${attachmentCount === 1 ? "file" : "files"} · grouped by entry date and Diagnosis ID</p></div></div>
          ${attachmentGroups.length ? `<div class="attachment-date-groups">${attachmentGroups.map(function (group) { return renderAttachmentGroup(group); }).join("")}</div>` : `<div class="empty-state"><span class="empty-icon">▤</span><strong>No files attached</strong>Upload a document or media file to keep it with this record.</div>`}
          <div class="profile-upload"><label class="upload-drop" for="profile-files"><span><strong>＋ Upload files</strong><small>Files will be linked to this patient</small></span></label><input id="profile-files" class="file-input" type="file" multiple accept=".doc,.docx,.pdf,.ppt,.pptx,.xls,.xlsx,.csv,.jpg,.jpeg,.png,.gif,.bmp,.webp,.mp4,.webm,.mov,.avi" /></div>
          <p class="detail-note" style="margin-top:11px">PDFs, images and supported video can preview in the browser. Other formats can be downloaded. Files stay in this browser demo only.</p>
        </div>
      </section>`;
  }

  function renderTimelineEntry(entry) {
    const files = entry.attachments || [];
    const expanded = state.expandedEntryIds.has(entry.id);
    const detailsId = "entry-details-" + entry.id;
    return `<article class="timeline-item" id="entry-${escapeHtml(entry.id)}">
      <button class="timeline-card-toggle" type="button" data-entry-toggle="${escapeHtml(entry.id)}" aria-controls="${escapeHtml(detailsId)}" aria-expanded="${expanded}">
        <span class="timeline-head"><span class="id-text">${escapeHtml(entry.diagnosisId)}</span><time>${formatDate(entry.date, { day: "numeric", month: "short", year: "numeric" })}</time></span>
        <span class="timeline-entry-title">${escapeHtml(entry.diagnosis || entry.plan || "Medical entry")}</span>
        <span class="timeline-card-footer"><span>${files.length ? files.length + (files.length === 1 ? " attached file" : " attached files") : "No attached files"}</span><span class="timeline-toggle-label"><span class="timeline-toggle-text">${expanded ? "Hide details & files" : "Show details & files"}</span><span class="timeline-toggle-icon">${expanded ? "−" : "+"}</span></span></span>
      </button>
      <div class="timeline-entry-details" id="${escapeHtml(detailsId)}" ${expanded ? "" : "hidden"}>
        <div class="entry-detail-grid"><span><small>Entry ID</small><strong>${escapeHtml(entry.id)}</strong></span><span><small>Age</small><strong>${escapeHtml(entry.ageAtVisit || "Not recorded")}</strong></span><span><small>Record type</small><strong>${escapeHtml(entry.recordType || "Not recorded")}</strong></span><span><small>Bed number</small><strong>${escapeHtml(entry.bedNo || "Not recorded")}</strong></span><span><small>Created</small><strong>${formatDate(entry.createdAt, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</strong></span></div>
        <div class="timeline-label">History</div><p>${entry.history ? escapeHtml(entry.history) : "No history recorded for this entry."}</p>
        <div class="timeline-label">Treatment History</div><p>${entry.treatmentHistory ? escapeHtml(entry.treatmentHistory) : "No treatment history recorded for this entry."}</p>
        <div class="timeline-label">Operation Note</div><p>${entry.operationNote ? escapeHtml(entry.operationNote) : "No operation note recorded for this entry."}</p>
        <div class="timeline-label">Plan</div><p>${entry.plan ? escapeHtml(entry.plan) : "No plan recorded for this entry."}</p>
        <div class="timeline-label">Files for this entry</div>
        ${files.length ? `<div class="attachment-list">${files.map(renderAttachment).join("")}</div>` : `<p>No files attached to this diagnosis entry.</p>`}
      </div>
    </article>`;
  }

  function renderAttachment(file) {
    const ext = extension(file.name).toUpperCase();
    return `<div class="attachment-item"><span class="file-type-icon">${escapeHtml(ext.slice(0, 4) || "FILE")}</span><span class="attachment-name"><strong title="${escapeHtml(file.name)}">${escapeHtml(file.name)}</strong><small>${prettySize(file.size)} · Uploaded ${formatDate(file.uploadedAt)}</small></span><span class="attachment-actions"><button type="button" class="mini-action" data-file-action="preview" data-file-id="${escapeHtml(file.id)}">View</button><button type="button" class="mini-action" data-file-action="download" data-file-id="${escapeHtml(file.id)}">Download</button></span></div>`;
  }

  function renderAttachmentGroup(group) {
    const dateLabel = group.date ? formatDate(group.date) : "No upload date recorded";
    const detail = group.diagnosisId ? "Diagnosis ID " + group.diagnosisId : "Not linked to a dated medical entry";
    return `<section class="attachment-date-group"><header class="attachment-date-heading"><span class="attachment-date-icon">${svg.calendar}</span><div class="attachment-date-copy"><time>${dateLabel}</time><strong>${escapeHtml(group.title)}</strong><small>${escapeHtml(detail)}</small></div><span class="pill">${group.files.length} ${group.files.length === 1 ? "file" : "files"}</span></header><div class="attachment-list">${group.files.map(function (file) { return renderAttachment(file); }).join("")}</div></section>`;
  }

  function bindProfile() {
    const patient = patients.find(function (item) { return item.id === state.patientId; });
    const photoInput = document.getElementById("patient-photo");
    if (patient && photoInput) {
      photoInput.addEventListener("change", async function () {
        const photo = photoInput.files[0];
        if (!photo) return;
        if (!photo.type.startsWith("image/") || photo.size > 5 * 1024 * 1024) {
          toast("Choose an image file up to 5 MB for the profile picture.", true);
          photoInput.value = "";
          return;
        }
        try {
          patient.photoId = patient.photoId || "patient-photo-" + patient.id;
          await storeFile(patient.photoId, photo);
          savePatients();
          render();
          toast("Patient profile picture updated.");
        } catch (error) {
          toast("Could not save the profile picture: " + error.message, true);
        }
      });
      if (patient.photoId) getFile(patient.photoId).then(function (record) {
        const image = document.querySelector("[data-profile-photo]");
        if (!record || !image || !record.blob) return;
        image.src = URL.createObjectURL(record.blob);
        image.hidden = false;
        document.querySelector("[data-profile-avatar]").classList.add("has-photo");
      }).catch(function (error) { console.error("Could not load patient profile picture:", error); });
    }
    const input = document.getElementById("profile-files");
    input.addEventListener("change", async function () {
      const files = Array.from(input.files);
      if (!files.length || !await validateFiles(files)) return;
      const patient = patients.find(function (item) { return item.id === state.patientId; });
      if (!patient) return;
      const target = patient.entries.length ? patient.entries.slice().sort(function (a, b) { return new Date(b.date) - new Date(a.date); })[0] : null;
      try {
        const attachments = await persistFiles(files, patient, target);
        if (target) target.attachments = (target.attachments || []).concat(attachments);
        else patient.attachments = (patient.attachments || []).concat(attachments);
        savePatients();
        render();
        toast(files.length + (files.length === 1 ? " file added" : " files added") + " to " + patient.name + ".");
      } catch (error) {
        toast("Could not save attachments: " + error.message, true);
      }
    });
    bindFileActions();
  }

  function openEntryModal() {
    state.pendingFiles = [];
    state.modal = { type: "entry" };
    render();
    const form = document.getElementById("entry-form");
    const filesInput = document.getElementById("entry-files");
    filesInput.addEventListener("change", function () {
      state.pendingFiles = Array.from(filesInput.files);
      document.getElementById("entry-selected-files").textContent = state.pendingFiles.length ? state.pendingFiles.map(function (file) { return file.name + " (" + prettySize(file.size) + ")"; }).join(" · ") : "No files selected";
    });
    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      const data = new FormData(form);
      if (!String(data.get("diagnosis")).trim() && !String(data.get("history")).trim() &&
          !String(data.get("plan")).trim() && !String(data.get("bedNo")).trim() &&
          !String(data.get("ageAtVisit")).trim() && String(data.get("recordType")) === "OPD" &&
          !state.pendingFiles.length) {
        toast("Add a diagnosis, history, plan or attachment before saving.", true);
        return;
      }
      if (!await validateFiles(state.pendingFiles)) return;
      const entry = {
        id: nextId("entry"), diagnosisId: nextId("diagnosis"),
        date: String(data.get("date")) ? new Date(String(data.get("date")) + "T12:00:00").toISOString() : new Date().toISOString(),
        ageAtVisit: String(data.get("ageAtVisit") || "").trim(),
        recordType: String(data.get("recordType") || "OPD"),
        bedNo: String(data.get("bedNo") || "").trim(),
        diagnosis: String(data.get("diagnosis")).trim(), history: String(data.get("history")).trim(),
        plan: String(data.get("plan") || "").trim(),
        createdAt: new Date().toISOString(), attachments: []
      };
      const patient = patients.find(function (item) { return item.id === state.patientId; });
      if (!patient) return;
      try {
        entry.attachments = await persistFiles(state.pendingFiles, patient, entry);
        patient.entries.push(entry);
        savePatients();
        state.modal = null;
        state.pendingFiles = [];
        render();
        toast("Medical entry " + entry.diagnosisId + " saved.");
      } catch (error) {
        toast("Could not save the entry: " + error.message, true);
      }
    });
    app.querySelectorAll('[data-action="close-entry"]').forEach(function (button) {
      button.addEventListener("click", function () { state.modal = null; render(); });
    });
  }

  async function persistFiles(files, patient, entry) {
    const attachments = [];
    for (const file of files) {
      const id = "FILE-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 9);
      await storeFile(id, file);
      attachments.push({
        id: id, name: file.name, type: file.type || mimeForExtension(extension(file.name)),
        size: file.size, uploadedAt: new Date().toISOString(), patientId: patient.id,
        entryId: entry ? entry.id : null, diagnosisId: entry ? entry.diagnosisId : null
      });
    }
    return attachments;
  }

  function extension(filename) {
    const parts = String(filename).toLowerCase().split(".");
    return parts.length > 1 ? parts.pop() : "";
  }

  function isVideoFile(file) {
    return (file.type || "").startsWith("video/") || ["mp4", "webm", "mov", "avi"].includes(extension(file.name));
  }

  function mimeForExtension(ext) {
    const types = {
      pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png",
      gif: "image/gif", bmp: "image/bmp", webp: "image/webp", mp4: "video/mp4",
      webm: "video/webm", mov: "video/quicktime", avi: "video/x-msvideo"
    };
    return types[ext] || "application/octet-stream";
  }

  async function validateFiles(files) {
    for (const file of files) {
      const ext = extension(file.name);
      if (!ALLOWED_EXTENSIONS.has(ext)) {
        toast("Unsupported file: " + file.name + ". Choose DOC/DOCX, PDF, PowerPoint, Excel/CSV, image, or video.", true);
        return false;
      }
      if (file.size > MAX_FILE_BYTES) {
        toast(file.name + " exceeds the 25 MB per-file demo limit.", true);
        return false;
      }
      if (file.size === 0) {
        toast(file.name + " is empty and cannot be uploaded.", true);
        return false;
      }
      const expected = mimeForExtension(ext);
      if (file.type && expected !== "application/octet-stream" && file.type !== expected && !(file.type === "image/jpg" && expected === "image/jpeg")) {
        toast(file.name + " has a file type that does not match its extension.", true);
        return false;
      }
    }
    return true;
  }

  function renderModal() {
    if (!state.modal) return "";
    if (state.modal.type === "entry") {
      return `<div class="modal-backdrop" role="presentation"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><header class="modal-header"><h2 id="modal-title">Add medical entry</h2><button class="icon-button" data-action="close-entry" type="button" aria-label="Close">${svg.close}</button></header><form id="entry-form" class="modal-body"><div class="form-grid">
        <div class="field"><label for="entry-date">Visit date</label><input id="entry-date" name="date" type="date" value="${new Date().toISOString().slice(0, 10)}" /></div>
        <div class="field"><label for="entry-age">Age at visit</label><input id="entry-age" name="ageAtVisit" maxlength="32" placeholder="e.g. 10 or 6 months" /></div>
        <div class="field"><label for="entry-record-type">Record type</label><select id="entry-record-type" name="recordType"><option>OPD</option><option>Admitted</option></select></div>
        <div class="field"><label for="entry-bed-no">Bed number</label><input id="entry-bed-no" name="bedNo" maxlength="40" /></div>
        <div class="field"><label>Diagnosis ID</label><input value="Generated when saved" disabled /></div>
        <div class="field full"><label for="entry-diagnosis">Diagnosis</label><input id="entry-diagnosis" name="diagnosis" maxlength="500" placeholder="Diagnosis or visit summary" /></div>
        <div class="field full"><label for="entry-plan">Plan</label><textarea id="entry-plan" name="plan" maxlength="3000" placeholder="Investigation, treatment or follow-up plan"></textarea></div>
        <div class="field full"><label for="entry-history">History / notes</label><textarea id="entry-history" name="history" maxlength="3000" placeholder="History and notes for this dated entry"></textarea></div>
        <div class="field full"><label for="entry-files">Attachments</label><label class="upload-drop" for="entry-files"><span><strong>＋ Add files</strong><small>Up to 25 MB per file</small></span></label><input class="file-input" id="entry-files" type="file" multiple accept=".doc,.docx,.pdf,.ppt,.pptx,.xls,.xlsx,.csv,.jpg,.jpeg,.png,.gif,.bmp,.webp,.mp4,.webm,.mov,.avi" /><div id="entry-selected-files" class="selected-files">No files selected</div></div>
      </div><div class="form-footer"><button class="button secondary" data-action="close-entry" type="button">Cancel</button><button class="button" type="submit">Save entry</button></div></form></section></div>`;
    }
    if (state.modal.type === "preview") {
      const file = state.modal.file;
      const url = state.modal.url;
      const mimeType = file.type || mimeForExtension(extension(file.name));
      const isVideo = isVideoFile(file);
      let viewer = `<div class="preview-fallback">This format does not preview in this browser. Download the original file to open it with a compatible application.<br /><button type="button" class="button small" data-file-action="download" data-file-id="${escapeHtml(file.id)}">Download original</button></div>`;
      if (mimeType === "application/pdf" || extension(file.name) === "pdf") viewer = `<iframe title="Preview ${escapeHtml(file.name)}" src="${url}"></iframe>`;
      else if (mimeType.startsWith("image/")) viewer = `<img src="${url}" alt="${escapeHtml(file.name)}" />`;
      else if (file.id === "DEMO-VIDEO-001") viewer = `<div class="demo-video-player"><canvas id="demo-video-canvas" width="720" height="405" aria-label="Animated synthetic video preview"></canvas><div class="demo-video-controls"><span class="pill">Synthetic preview</span><button type="button" class="button secondary small" id="demo-video-toggle">Pause</button></div><p>This animated sample is for testing the video viewer only. It contains no patient footage.</p></div>`;
      else if (isVideo) viewer = `<video id="attachment-video" data-file-id="${escapeHtml(file.id)}" src="${url}" controls playsinline></video>`;
      const downloadButton = isVideo ? `<div class="preview-actions"><a class="button secondary small" href="${url}" download="${escapeHtml(file.name)}">Download video</a></div>` : "";
      return `<div class="modal-backdrop" role="presentation"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><header class="modal-header"><div><h2 id="modal-title">${escapeHtml(file.name)}</h2><small class="muted">${prettySize(file.size)} · ${escapeHtml(file.context || "Patient attachment")}</small></div><button class="icon-button" type="button" data-action="close-modal" aria-label="Close">${svg.close}</button></header><div class="modal-body">${viewer}${downloadButton}</div></section></div>`;
    }
    return "";
  }

  async function handleFileAction(button) {
    const fileId = button.dataset.fileId;
    const fileInfo = locateAttachment(fileId);
    if (!fileInfo) {
      toast("This file is not linked to the current demo records.", true);
      return;
    }
    try {
      const stored = await getFile(fileId);
      if (!stored) {
        toast("File content is unavailable in this browser. It may have been cleared.", true);
        return;
      }
      if (button.dataset.fileAction === "download") {
        const url = URL.createObjectURL(stored.blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = fileInfo.file.name;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        return;
      }
      stopDemoVideo();
      state.objectUrls.forEach(function (url) { URL.revokeObjectURL(url); });
      state.objectUrls = [];
      const url = URL.createObjectURL(stored.blob);
      state.objectUrls.push(url);
      state.modal = { type: "preview", file: Object.assign({}, fileInfo.file, { context: fileInfo.context }), url: url };
      render();
    } catch (error) {
      toast("Could not open the file: " + error.message, true);
    }
  }

  function locateAttachment(id) {
    for (const patient of patients) {
      for (const file of patient.attachments || []) {
        if (file.id === id) return { file: file, context: patient.name + " · " + patient.id };
      }
      for (const entry of patient.entries) {
        for (const file of entry.attachments || []) {
          if (file.id === id) return { file: file, context: patient.name + " · " + entry.diagnosisId + " · " + formatDate(entry.date) };
        }
      }
    }
    return null;
  }

  function bindFileActions() {
    app.querySelectorAll("[data-file-action]").forEach(function (button) {
      button.addEventListener("click", function () { handleFileAction(button); });
    });
  }

  function bindEntryToggles() {
    app.querySelectorAll("[data-entry-toggle]").forEach(function (button) {
      button.addEventListener("click", function () {
        const entryId = button.dataset.entryToggle;
        const expanded = !state.expandedEntryIds.has(entryId);
        const details = document.getElementById(button.getAttribute("aria-controls"));
        if (!details) return;
        if (expanded) state.expandedEntryIds.add(entryId);
        else state.expandedEntryIds.delete(entryId);
        details.hidden = !expanded;
        button.setAttribute("aria-expanded", String(expanded));
        button.querySelector(".timeline-toggle-text").textContent = expanded ? "Hide details & files" : "Show details & files";
        button.querySelector(".timeline-toggle-icon").textContent = expanded ? "−" : "+";
      });
    });
  }

  function stopDemoVideo() {
    if (state.demoVideoAnimation !== null) {
      window.cancelAnimationFrame(state.demoVideoAnimation);
      state.demoVideoAnimation = null;
    }
  }

  function bindDemoVideoPlayer() {
    if (!state.modal || state.modal.type !== "preview" || state.modal.file.id !== "DEMO-VIDEO-001") return;
    const canvas = document.getElementById("demo-video-canvas");
    const context = canvas && canvas.getContext("2d");
    if (!canvas || !context) return;
    let frame = 0;
    let playing = true;
    const toggle = document.getElementById("demo-video-toggle");
    toggle.addEventListener("click", function () {
      playing = !playing;
      toggle.textContent = playing ? "Pause" : "Play";
    });
    function draw() {
      context.fillStyle = "#e7f6f3";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = "#087f8c";
      context.fillRect(0, 0, canvas.width, 72);
      context.fillStyle = "#fff";
      context.font = "700 27px sans-serif";
      context.fillText("SYNTHETIC DEMO VIDEO", 30, 47);
      context.fillStyle = "#263b40";
      context.font = "20px sans-serif";
      context.fillText("Illustrative test media - not a clinical record", 30, 125);
      context.strokeStyle = "#087f8c";
      context.lineWidth = 5;
      context.beginPath();
      context.moveTo(30, 270);
      for (let x = 30; x < 690; x += 6) {
        const y = 256 + Math.sin((x + frame) / 25) * 23 + (x % 150 < 10 ? -52 : 0);
        context.lineTo(x, y);
      }
      context.stroke();
      context.fillStyle = "#72868a";
      context.font = "17px sans-serif";
      context.fillText("Playback sample / no patient footage", 30, 350);
      if (playing) frame += 3;
      state.demoVideoAnimation = window.requestAnimationFrame(draw);
    }
    stopDemoVideo();
    state.demoVideoAnimation = window.requestAnimationFrame(draw);
  }

  function bindVideoFallback() {
    const video = document.getElementById("attachment-video");
    if (!video) return;
    video.addEventListener("error", function () {
      const fallback = document.createElement("div");
      fallback.className = "preview-fallback";
      const message = document.createElement("p");
      message.textContent = "This video cannot be played in the current browser. Download the original file to open it in a compatible player.";
      const button = document.createElement("button");
      button.type = "button";
      button.className = "button small";
      button.textContent = "Download original";
      button.addEventListener("click", function () {
        button.dataset.fileAction = "download";
        button.dataset.fileId = video.dataset.fileId;
        handleFileAction(button);
      });
      fallback.appendChild(message);
      fallback.appendChild(button);
      video.replaceWith(fallback);
    }, { once: true });
  }

  function bindOpenPatientButtons() {
    app.querySelectorAll("[data-open-patient]").forEach(function (button) {
      button.addEventListener("click", function () {
        state.patientId = button.dataset.openPatient;
        state.page = "profile";
        state.modal = null;
        render();
        const entryId = button.dataset.focusEntry;
        if (entryId) {
          const entry = document.getElementById("entry-" + CSS.escape(entryId));
          if (entry) entry.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      });
    });
  }

  function bindGlobalActions() {
    bindOpenPatientButtons();
    bindFileActions();
    bindEntryToggles();
    app.querySelectorAll('[data-action="close-modal"]').forEach(function (button) {
      button.addEventListener("click", function () {
        stopDemoVideo();
        state.objectUrls.forEach(function (url) { URL.revokeObjectURL(url); });
        state.objectUrls = [];
        state.modal = null;
        render();
      });
    });
    app.querySelectorAll('[data-action="clear-search"]').forEach(function (button) {
      button.addEventListener("click", function () {
        state.query = "";
        render();
        document.getElementById("patient-search").focus();
      });
    });
    app.querySelectorAll("[data-page]").forEach(function (button) {
      button.addEventListener("click", function () {
        state.page = button.dataset.page;
        state.patientId = null;
        state.modal = null;
        render();
      });
    });
    app.querySelectorAll('[data-action="add-entry"]').forEach(function (button) {
      button.addEventListener("click", openEntryModal);
    });
  }

  function renderAdminUsers() {
    const users = getUsers();
    return `<div class="page-heading"><div><span class="eyebrow">ADMINISTRATION</span><h1>Manage users</h1><p>Create accounts for people who need access to this workspace.</p></div></div>
      <div class="admin-grid"><section class="surface admin-form-card"><h2>Add a user</h2><p class="muted">Email and password let this user sign in.</p><form id="user-form" class="form-grid">
        <div class="field"><label for="new-name">Name</label><input id="new-name" name="name" required maxlength="100" placeholder="Full name" /></div>
        <div class="field"><label for="new-email">Email</label><input id="new-email" name="email" type="email" required maxlength="254" placeholder="name@example.com" /></div>
        <div class="field"><label for="new-password">Password</label><input id="new-password" name="password" type="password" minlength="8" required autocomplete="new-password" placeholder="At least 8 characters" /></div>
        <div class="field"><label for="new-role">Role</label><select id="new-role" name="role"><option value="User">User</option><option value="Administrator">Administrator</option></select></div>
        <div class="field"><label for="new-image">Profile image <span class="muted">(optional)</span></label><input id="new-image" name="image" type="file" accept="image/png,image/jpeg,image/webp" /></div>
        <div class="admin-notice">Accounts and profile images are stored in this browser only. Administrator accounts can manage users.</div>
        <div><button class="button" type="submit">Create user</button></div>
      </form></section><section class="surface admin-form-card"><div class="section-title"><div><h2>Workspace users</h2><p>${users.length} ${users.length === 1 ? "account" : "accounts"}</p></div></div>
        ${users.length ? `<div class="user-list">${users.map(function (user) { const role = user.role === "Administrator" ? "Administrator" : "User"; const isSelf = user.id === state.user.id; return `<div class="user-row">${user.image ? `<img class="user-picture" src="${escapeHtml(user.image)}" alt="" />` : `<span class="avatar">${initials(user.name)}</span>`}<div class="user-row-copy"><strong>${escapeHtml(user.name)}</strong><span>${escapeHtml(user.email)}</span></div><div class="user-role-control">${isSelf ? `<span class="pill">${role} · You</span>` : `<select aria-label="Role for ${escapeHtml(user.name)}" data-role-select="${escapeHtml(user.id)}"><option value="User" ${role === "User" ? "selected" : ""}>User</option><option value="Administrator" ${role === "Administrator" ? "selected" : ""}>Administrator</option></select><button class="button secondary small" type="button" data-action="save-user-role" data-user-id="${escapeHtml(user.id)}">Save</button>`}</div></div>`; }).join("")}</div>` : `<div class="empty-state"><h3>No accounts yet</h3><p>Newly created users will appear here.</p></div>`}
      </section></div>`;
  }

  function bindAdminUsers() {
    const form = document.getElementById("user-form");
    if (!form || state.user.role !== "Administrator") return;
    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (!window.isSecureContext || !window.crypto || !window.crypto.subtle) {
        toast("Secure password hashing is unavailable on this connection. Enable SSL and open the site with https://, then try again.", true);
        return;
      }
      const data = new FormData(form);
      const name = String(data.get("name")).trim();
      const email = String(data.get("email")).trim().toLowerCase();
      const password = String(data.get("password"));
      const role = data.get("role") === "Administrator" ? "Administrator" : "User";
      const users = getUsers();
      if (email === "admin@oomptd.com" || users.some(function (user) { return user.email === email; })) { toast("An account with that email already exists.", true); return; }
      const file = form.elements.image.files[0];
      if (file && (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 500000)) { toast("Choose a PNG, JPEG, or WebP image smaller than 500 KB.", true); return; }
      let image = "";
      try { if (file) image = await new Promise(function (resolve, reject) { const reader = new FileReader(); reader.onload = function () { resolve(reader.result); }; reader.onerror = reject; reader.readAsDataURL(file); });
        const salt = crypto.randomUUID();
        const passwordHash = await hashPassword(password, salt);
        users.push({ id: crypto.randomUUID(), name: name, email: email, role: role, salt: salt, passwordHash: passwordHash, image: image, createdAt: new Date().toISOString() });
        saveUsers(users);
        toast("User account created.");
        render();
      } catch (error) {
        console.error("Could not create PMIS user:", error);
        if (error && error.name === "QuotaExceededError") toast("Browser storage is full. Choose a smaller image or clear this site's stored data.", true);
        else toast("Could not create this account. Confirm the site is open over HTTPS and browser storage is available.", true);
      }
    });
    app.querySelectorAll('[data-action="save-user-role"]').forEach(function (button) {
      button.addEventListener("click", function () {
        const userId = button.dataset.userId;
        if (userId === state.user.id) return;
        const select = app.querySelector('[data-role-select="' + CSS.escape(userId) + '"]');
        const users = getUsers();
        const user = users.find(function (item) { return item.id === userId; });
        if (!user || !select || (select.value !== "User" && select.value !== "Administrator")) return;
        user.role = select.value;
        try { saveUsers(users); toast("User role updated."); render(); }
        catch (error) { toast("Could not save the role in this browser.", true); }
      });
    });
  }
  function render() {
    if (!state.user) {
      renderLogin();
      return;
    }
    const pages = {
      dashboard: ["Overview", renderDashboard],
      patients: ["Patients", renderPatientList],
      "new-patient": ["New patient", renderNewPatient],
      profile: ["Patient profile", renderProfile],
      "admin-users": ["Manage users", state.user.role === "Administrator" ? renderAdminUsers : renderDashboard]
    };
    const page = pages[state.page] || pages.dashboard;
    shell(page[1](), page[0]);
  }

  document.addEventListener("keydown", function (event) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      if (state.user) {
        state.page = "dashboard";
        render();
        document.getElementById("patient-search").focus();
      }
    }
    if (event.key === "Escape" && state.modal) {
      stopDemoVideo();
      state.objectUrls.forEach(function (url) { URL.revokeObjectURL(url); });
      state.objectUrls = [];
      state.modal = null;
      render();
    }
  });

  demoAssetsPromise = ensureDemoAttachments();
  try {
    seedInitialAdmin();
    restoreDemoSession();
    render();
  } catch (error) {
    console.error("Could not initialize PMIS accounts:", error);
    renderLogin("Could not initialize browser storage. Enable storage for this site and reload.");
  }
}());
