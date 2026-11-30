(function () {
  "use strict";

  const STORAGE_KEY = "pmis-demo-patients-v1";
  const SESSION_STORAGE_KEY = "pmis-demo-session-v1";
  const DB_NAME = "pmis-demo-files-v1";
  const MAX_FILE_BYTES = 25 * 1024 * 1024;
  const ALLOWED_EXTENSIONS = new Set([
    "doc", "docx", "pdf", "xls", "xlsx", "csv",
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
    const today = new Date();
    function daysAgo(days) {
      const date = new Date(today);
      date.setDate(date.getDate() - days);
      return date.toISOString();
    }
    return [
      {
        id: "PT-2026-0001", name: "Amina Rahman", phone: "+880 1712-345678", email: "amina.r@example.test",
        dob: "1989-04-12", createdAt: daysAgo(42),
        entries: [
          { id: "EN-2026-0101", diagnosisId: "DG-2026-0001", date: daysAgo(2), history: "Recurring headaches for the past week, usually worse in the evening.", diagnosis: "Tension headache", createdAt: daysAgo(2), attachments: [] },
          { id: "EN-2026-0084", diagnosisId: "DG-2026-0002", date: daysAgo(18), history: "Routine follow-up. Sleep and hydration have improved.", diagnosis: "Follow-up review", createdAt: daysAgo(18), attachments: [] }
        ]
      },
      {
        id: "PT-2026-0002", name: "Nabil Chowdhury", phone: "+880 1811-234567", email: "nabil.c@example.test",
        dob: "1976-10-03", createdAt: daysAgo(76),
        entries: [
          { id: "EN-2026-0098", diagnosisId: "DG-2026-0003", date: daysAgo(5), history: "Reports increased thirst. Review recent test results at next visit.", diagnosis: "Type 2 diabetes — monitoring", createdAt: daysAgo(5), attachments: [] }
        ]
      },
      {
        id: "PT-2026-0003", name: "Farah Islam", phone: "+880 1912-987654", email: "farah.i@example.test",
        dob: "1995-02-21", createdAt: daysAgo(31),
        entries: [
          { id: "EN-2026-0094", diagnosisId: "DG-2026-0004", date: daysAgo(8), history: "Seasonal symptoms; no breathing difficulty reported.", diagnosis: "Allergic rhinitis", createdAt: daysAgo(8), attachments: [] }
        ]
      },
      {
        id: "PT-2026-0004", name: "Tariq Hasan", phone: "+880 1610-456789", email: "tariq.h@example.test",
        dob: "1968-07-14", createdAt: daysAgo(103),
        entries: [
          { id: "EN-2026-0081", diagnosisId: "DG-2026-0005", date: daysAgo(13), history: "Blood pressure check. Patient reports taking medication consistently.", diagnosis: "Hypertension — follow-up", createdAt: daysAgo(13), attachments: [] }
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
      if (localStorage.getItem(SESSION_STORAGE_KEY) === "doctor") {
        state.user = { name: "Dr. Maya Sen", role: "Healthcare professional" };
      }
    } catch (error) {
      console.error("Could not restore PMIS demo session:", error);
    }
  }

  function saveDemoSession() {
    try {
      localStorage.setItem(SESSION_STORAGE_KEY, "doctor");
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
              <label for="username">User ID or username</label>
              <div class="input-wrap"><span class="input-icon">♙</span><input id="username" name="username" autocomplete="username" placeholder="Enter your user ID" required /></div>
            </div>
            <div class="field">
              <label for="password">Password</label>
              <div class="input-wrap"><span class="input-icon">⌑</span><input id="password" name="password" type="password" autocomplete="current-password" placeholder="Enter your password" required /></div>
            </div>
            <button class="button" type="submit">Sign in <span aria-hidden="true">${svg.arrow}</span></button>
            <div class="demo-note"><strong>Demo sign-in</strong><br />User ID: <code>doctor</code> &nbsp; Password: <code>demo123</code><br />Sample records are fictional and stored only in this browser.</div>
          </form>
        </div>
      </section>`;
    document.getElementById("login-form").addEventListener("submit", async function (event) {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      if (String(data.get("username")).trim().toLowerCase() !== "doctor" || String(data.get("password")) !== "demo123") {
        renderLogin("Those credentials didn't match. Please try again.");
        return;
      }
      let demoError = null;
      try {
        await demoAssetsPromise;
      } catch (error) {
        console.error("Could not prepare PMIS sample attachments:", error);
        demoError = error;
      }
      const sessionSaved = saveDemoSession();
      state.user = { name: "Dr. Maya Sen", role: "Healthcare professional" };
      state.page = "dashboard";
      render();
      if (!sessionSaved) toast("Your sign-in could not be saved in this browser. You may need to sign in again after reloading.", true);
      if (demoError) toast("Demo sample attachments could not be prepared: " + demoError.message, true);
    });
  }

  function shell(content, title) {
    const nav = [
      ["dashboard", svg.home, "Overview"],
      ["patients", svg.patients, "Patients"],
      ["new-patient", svg.plus, "New patient"]
    ];
    app.innerHTML = `
      <div class="app-shell">
        <aside class="sidebar">
          <div class="brand"><img class="brand-logo" src="./assets/orthopedic-oncology-logo.png?v=purple2" alt="" /><span class="brand-copy">Orthopedic Oncology<br />Musculoskeletal Tumor<br />Patient Database</span></div>
          <div class="nav-caption">Workspace</div>
          <nav class="nav-list" aria-label="Main navigation">
            ${nav.map(function (item) { return `<button type="button" class="nav-item ${state.page === item[0] || (state.page === "profile" && item[0] === "patients") ? "active" : ""}" data-page="${item[0]}"><span class="nav-icon">${item[1]}</span>${item[2]}</button>`; }).join("")}
          </nav>
          <div class="sidebar-bottom">
            <div class="local-badge"><strong>Demo data only</strong>Records and files stay in this browser. Do not enter real patient information.</div>
            <div class="user-mini"><span class="avatar">${initials(state.user.name)}</span><span class="user-mini-text">${escapeHtml(state.user.name)}<small>${escapeHtml(state.user.role)}</small></span><button class="logout-button" type="button" data-action="logout" aria-label="Sign out" title="Sign out">${svg.logout}</button></div>
          </div>
        </aside>
        <section class="main-column">
          <header class="topbar">
            <div class="crumbs"><span>Workspace</span><span aria-hidden="true">/</span><strong>${escapeHtml(title)}</strong></div>
            <div class="topbar-right"><span class="quick-search-hint">Quick search <kbd>Ctrl</kbd> <kbd>K</kbd></span><span class="avatar">${initials(state.user.name)}</span></div>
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
        <div class="surface stat-card"><span class="stat-icon">⌕</span><div><div class="stat-label">Search keys</div><div class="stat-number">4</div></div></div>
      </section>
      <section class="surface search-panel">
        <div class="section-title"><div><h2>Find a patient</h2><p>Search by one identifier at a time. Results update as you type.</p></div><span class="pill">${svg.shield} Private demo</span></div>
        <div class="search-modes" role="group" aria-label="Search by">
          ${[["name", "Patient name"], ["patientId", "Patient ID"], ["diagnosisId", "Diagnosis ID"], ["phone", "Phone number"]].map(function (option) {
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
          <div class="recent-patients">${recent.map(function (patient) { return `<button type="button" class="recent-patient" data-open-patient="${escapeHtml(patient.id)}"><span class="avatar">${initials(patient.name)}</span><span class="recent-patient-info">${escapeHtml(patient.name)}<small>${escapeHtml(patient.id)} · ${escapeHtml(patient.phone)}</small></span><span class="muted">${svg.arrow}</span></button>`; }).join("")}</div>
        </div>
        <div class="surface recent-card"><div class="section-title"><div><h2>Latest activity</h2><p>Most recent medical entries</p></div></div>
          ${latestEntries.map(function (entry) { return `<div class="entry-row"><div class="entry-date">${formatDate(entry.date, { day: "numeric", month: "short" })}</div><div class="entry-copy"><strong>${escapeHtml(entry.diagnosis || "Medical entry")}</strong><small>${escapeHtml(entry.patient.name)} · ${escapeHtml(entry.diagnosisId)}</small></div></div>`; }).join("")}
        </div>
      </section>`;
  }

  function searchPlaceholder() {
    return {
      name: "Start typing a patient name…",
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
      if (state.searchMode === "patientId") return patient.id.toLowerCase() === needle.toLowerCase();
      if (state.searchMode === "phone") {
        const phone = patient.phone.replace(/\D/g, "");
        const input = needle.replace(/\D/g, "");
        return input.length > 0 && phone.indexOf(input) !== -1;
      }
      return patient.name.toLowerCase().includes(needle.toLowerCase());
    }).map(function (patient) { return { patient: patient, entry: null }; });
  }

  function renderSearchResults() {
    const query = state.query.trim();
    if (!query) return `<div class="empty-state"><span class="empty-icon">${svg.search}</span><strong>Search all four ways</strong>Choose a search key and enter a name, Patient ID, Diagnosis ID, or phone.</div>`;
    const results = findSearchMatches(query);
    if (!results.length) return `<div class="empty-state"><strong>No matching patient or diagnosis found</strong>Check the search term or clear it to start again.</div>`;
    const diagnosisSearch = state.searchMode === "diagnosisId";
    return `<div class="section-title"><div><h2>Search results</h2><p>${results.length} ${results.length === 1 ? "match" : "matches"}${diagnosisSearch ? " · exact Diagnosis ID" : ""}</p></div></div>
      <div class="table-wrap"><table><thead><tr><th>Patient ID</th><th>Patient name</th><th>Phone</th><th>${diagnosisSearch ? "Matching diagnosis" : "Latest diagnosis"}</th><th>Entry date</th><th>Action</th></tr></thead><tbody>
      ${results.map(function (result) {
        const patient = result.patient;
        const entry = result.entry || patient.entries.slice().sort(function (a, b) { return new Date(b.date) - new Date(a.date); })[0];
        return `<tr><td><span class="id-text">${escapeHtml(patient.id)}</span></td><td><button type="button" class="patient-link" data-open-patient="${escapeHtml(patient.id)}">${escapeHtml(patient.name)}</button></td><td>${escapeHtml(patient.phone)}</td><td>${entry ? `<span class="id-text">${escapeHtml(entry.diagnosisId)}</span><br />${escapeHtml(entry.diagnosis)}` : "No entries"}</td><td>${entry ? formatDate(entry.date) : "—"}</td><td><button type="button" class="table-action" data-open-patient="${escapeHtml(patient.id)}" ${entry && diagnosisSearch ? `data-focus-entry="${escapeHtml(entry.id)}"` : ""}>Open record ${svg.arrow}</button></td></tr>`;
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
      return !query || [patient.name, patient.id, patient.phone].some(function (value) { return value.toLowerCase().includes(query); });
    });
    return `<div class="page-heading"><div><span class="eyebrow">RECORDS</span><h1>Patients</h1><p>Search and open patient records without leaving the list.</p></div><div class="heading-actions"><button class="button" type="button" data-page="new-patient">${svg.plus} New patient</button></div></div>
      <section class="surface search-panel">
        <div class="toolbar"><input id="patient-list-filter" class="search-input" value="${escapeHtml(state.listQuery)}" placeholder="Filter by name, Patient ID or phone…" aria-label="Filter patient list" /><span class="list-count">${filtered.length} ${filtered.length === 1 ? "patient" : "patients"}</span></div>
        ${filtered.length ? `<div class="table-wrap"><table><thead><tr><th>Patient ID</th><th>Patient name</th><th>Phone</th><th>Entries</th><th>Last updated</th><th></th></tr></thead><tbody>${filtered.map(function (patient) {
          const latest = patient.entries.slice().sort(function (a, b) { return new Date(b.date) - new Date(a.date); })[0];
          return `<tr><td><span class="id-text">${escapeHtml(patient.id)}</span></td><td><button type="button" class="patient-link" data-open-patient="${escapeHtml(patient.id)}">${escapeHtml(patient.name)}</button></td><td>${escapeHtml(patient.phone)}</td><td>${patient.entries.length}</td><td>${latest ? formatDate(latest.date) : formatDate(patient.createdAt)}</td><td><button class="table-action" type="button" data-open-patient="${escapeHtml(patient.id)}">Open ${svg.arrow}</button></td></tr>`;
        }).join("")}</tbody></table></div>` : `<div class="empty-state"><strong>No patients found</strong>Try a different search or register a new patient.</div>`}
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
          <div class="field"><label for="patient-phone">Phone number <span class="required">*</span></label><input id="patient-phone" name="phone" required maxlength="32" placeholder="e.g. +880 1712-345678" /></div>
          <div class="field"><label for="patient-email">Email address</label><input id="patient-email" name="email" type="email" maxlength="160" placeholder="name@example.com" /></div>
          <div class="field"><label for="patient-dob">Date of birth</label><input id="patient-dob" name="dob" type="date" /></div>
          <div class="field full"><label for="patient-history">Medical history</label><textarea id="patient-history" name="history" maxlength="3000" placeholder="Relevant history for this visit"></textarea></div>
          <div class="field full"><label for="patient-diagnosis">Diagnosis</label><input id="patient-diagnosis" name="diagnosis" maxlength="500" placeholder="Diagnosis or reason for visit" /></div>
          <div class="field full"><label for="new-files">Documents and media</label><label class="upload-drop" for="new-files"><span><strong>＋ Add files</strong><small>PDF, Word, Excel, images or video · Up to 25 MB per file</small></span></label><input class="file-input" id="new-files" type="file" multiple accept=".doc,.docx,.pdf,.xls,.xlsx,.csv,.jpg,.jpeg,.png,.gif,.bmp,.webp,.mp4,.webm,.mov,.avi" /><div id="selected-files" class="selected-files">No files selected</div></div>
        </div>
        <p class="form-hint">Possible matches will be checked against the name and phone number before creation.</p>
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
      const phone = form.elements.phone.value.replace(/\D/g, "");
      const likely = patients.filter(function (patient) {
        return (name && patient.name.toLowerCase() === name) || (phone.length >= 7 && patient.phone.replace(/\D/g, "") === phone);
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
      const phone = String(data.get("phone")).trim();
      if (!name || !phone) return;
      if (!await validateFiles(state.pendingFiles)) return;
      const patient = {
        id: nextId("patient"), name: name, phone: phone, email: String(data.get("email")).trim(),
        dob: String(data.get("dob")), createdAt: new Date().toISOString(), entries: []
      };
      if (String(data.get("history")).trim() || String(data.get("diagnosis")).trim() || state.pendingFiles.length) {
        const entry = {
          id: nextId("entry"), diagnosisId: nextId("diagnosis"), date: new Date().toISOString(),
          history: String(data.get("history")).trim(), diagnosis: String(data.get("diagnosis")).trim(),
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
        title: entry.diagnosis || "Medical entry",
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
      <section class="surface profile-top"><div class="profile-person"><span class="avatar">${initials(patient.name)}</span><div><h2>${escapeHtml(patient.name)}</h2><p>${escapeHtml(patient.id)} &nbsp;·&nbsp; ${escapeHtml(patient.phone)}</p></div></div><span class="pill">Active record</span></section>
      <section class="profile-meta">
        <div class="surface meta-card"><small>Patient ID</small><strong class="id-text">${escapeHtml(patient.id)}</strong></div>
        <div class="surface meta-card"><small>Phone number</small><strong>${escapeHtml(patient.phone)}</strong></div>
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
          <div class="profile-upload"><label class="upload-drop" for="profile-files"><span><strong>＋ Upload files</strong><small>Files will be linked to this patient</small></span></label><input id="profile-files" class="file-input" type="file" multiple accept=".doc,.docx,.pdf,.xls,.xlsx,.csv,.jpg,.jpeg,.png,.gif,.bmp,.webp,.mp4,.webm,.mov,.avi" /></div>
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
        <span class="timeline-entry-title">${escapeHtml(entry.diagnosis || "Medical entry")}</span>
        <span class="timeline-card-footer"><span>${files.length ? files.length + (files.length === 1 ? " attached file" : " attached files") : "No attached files"}</span><span class="timeline-toggle-label"><span class="timeline-toggle-text">${expanded ? "Hide details & files" : "Show details & files"}</span><span class="timeline-toggle-icon">${expanded ? "−" : "+"}</span></span></span>
      </button>
      <div class="timeline-entry-details" id="${escapeHtml(detailsId)}" ${expanded ? "" : "hidden"}>
        <div class="entry-detail-grid"><span><small>Entry ID</small><strong>${escapeHtml(entry.id)}</strong></span><span><small>Created</small><strong>${formatDate(entry.createdAt, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</strong></span></div>
        <div class="timeline-label">History</div><p>${entry.history ? escapeHtml(entry.history) : "No history recorded for this entry."}</p>
        <div class="timeline-label">Files for this entry</div>
        ${files.length ? `<div class="attachment-list">${files.map(renderAttachment).join("")}</div>` : `<p>No files attached to this diagnosis entry.</p>`}
      </div>
    </article>`;
  }

  function renderAttachment(file) {
    const ext = extension(file.name).toUpperCase();
    const downloadLabel = isVideoFile(file) ? "Download" : "Save";
    return `<div class="attachment-item"><span class="file-type-icon">${escapeHtml(ext.slice(0, 4) || "FILE")}</span><span class="attachment-name"><strong title="${escapeHtml(file.name)}">${escapeHtml(file.name)}</strong><small>${prettySize(file.size)} · Uploaded ${formatDate(file.uploadedAt)}</small></span><span class="attachment-actions"><button type="button" class="mini-action" data-file-action="preview" data-file-id="${escapeHtml(file.id)}">View</button><button type="button" class="mini-action" data-file-action="download" data-file-id="${escapeHtml(file.id)}">${downloadLabel}</button></span></div>`;
  }

  function renderAttachmentGroup(group) {
    const dateLabel = group.date ? formatDate(group.date) : "No upload date recorded";
    const detail = group.diagnosisId ? "Diagnosis ID " + group.diagnosisId : "Not linked to a dated medical entry";
    return `<section class="attachment-date-group"><header class="attachment-date-heading"><span class="attachment-date-icon">${svg.calendar}</span><div class="attachment-date-copy"><time>${dateLabel}</time><strong>${escapeHtml(group.title)}</strong><small>${escapeHtml(detail)}</small></div><span class="pill">${group.files.length} ${group.files.length === 1 ? "file" : "files"}</span></header><div class="attachment-list">${group.files.map(function (file) { return renderAttachment(file); }).join("")}</div></section>`;
  }

  function bindProfile() {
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
      if (!String(data.get("diagnosis")).trim() && !String(data.get("history")).trim() && !state.pendingFiles.length) {
        toast("Add a history, diagnosis or attachment before saving.", true);
        return;
      }
      if (!await validateFiles(state.pendingFiles)) return;
      const entry = {
        id: nextId("entry"), diagnosisId: nextId("diagnosis"),
        date: String(data.get("date")) ? new Date(String(data.get("date")) + "T12:00:00").toISOString() : new Date().toISOString(),
        diagnosis: String(data.get("diagnosis")).trim(), history: String(data.get("history")).trim(),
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
        toast("Unsupported file: " + file.name + ". Choose DOC/DOCX, PDF, Excel/CSV, image, or video.", true);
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
        <div class="field"><label for="entry-date">Entry date</label><input id="entry-date" name="date" type="date" value="${new Date().toISOString().slice(0, 10)}" /></div>
        <div class="field"><label>Diagnosis ID</label><input value="Generated when saved" disabled /></div>
        <div class="field full"><label for="entry-diagnosis">Diagnosis</label><input id="entry-diagnosis" name="diagnosis" maxlength="500" placeholder="Diagnosis or visit summary" /></div>
        <div class="field full"><label for="entry-history">History / notes</label><textarea id="entry-history" name="history" maxlength="3000" placeholder="History and notes for this dated entry"></textarea></div>
        <div class="field full"><label for="entry-files">Attachments</label><label class="upload-drop" for="entry-files"><span><strong>＋ Add files</strong><small>Up to 25 MB per file</small></span></label><input class="file-input" id="entry-files" type="file" multiple accept=".doc,.docx,.pdf,.xls,.xlsx,.csv,.jpg,.jpeg,.png,.gif,.bmp,.webp,.mp4,.webm,.mov,.avi" /><div id="entry-selected-files" class="selected-files">No files selected</div></div>
      </div><div class="form-footer"><button class="button secondary" data-action="close-entry" type="button">Cancel</button><button class="button" type="submit">Save entry</button></div></form></section></div>`;
    }
    if (state.modal.type === "preview") {
      const file = state.modal.file;
      const url = state.modal.url;
      const isVideo = isVideoFile(file);
      let viewer = `<div class="preview-fallback">This format does not preview in this browser. Download the original file to open it with a compatible application.<br /><button type="button" class="button small" data-file-action="download" data-file-id="${escapeHtml(file.id)}">Download original</button></div>`;
      if (file.type === "application/pdf" || extension(file.name) === "pdf") viewer = `<iframe title="Preview ${escapeHtml(file.name)}" src="${url}"></iframe>`;
      else if ((file.type || "").startsWith("image/")) viewer = `<img src="${url}" alt="${escapeHtml(file.name)}" />`;
      else if (file.id === "DEMO-VIDEO-001") viewer = `<div class="demo-video-player"><canvas id="demo-video-canvas" width="720" height="405" aria-label="Animated synthetic video preview"></canvas><div class="demo-video-controls"><span class="pill">Synthetic preview</span><button type="button" class="button secondary small" id="demo-video-toggle">Pause</button></div><p>This animated sample is for testing the video viewer only. It contains no patient footage.</p></div>`;
      else if ((file.type || "").startsWith("video/")) viewer = `<video id="attachment-video" data-file-id="${escapeHtml(file.id)}" src="${url}" controls playsinline></video>`;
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

  function render() {
    if (!state.user) {
      renderLogin();
      return;
    }
    const pages = {
      dashboard: ["Overview", renderDashboard],
      patients: ["Patients", renderPatientList],
      "new-patient": ["New patient", renderNewPatient],
      profile: ["Patient profile", renderProfile]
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
  restoreDemoSession();
  render();
}());
