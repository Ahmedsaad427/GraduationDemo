let BASE_URL = localStorage.getItem("backend_url") || "http://127.0.0.1:8000";
const logs = [];
const webcamVideo = document.getElementById("webcamVideo");
const startLiveBtn = document.getElementById("startLive");
const stopLiveBtn = document.getElementById("stopLive");
const chunkSecondsSel = document.getElementById("chunkSeconds");
const liveStatusEl = document.getElementById("liveStatus");
const fileInput = document.getElementById("fileInput");
const uploadBtn = document.getElementById("uploadBtn");
const uploadStatusEl = document.getElementById("uploadStatus");
const logsTableBody = document.querySelector("#logsTable tbody");
const alertBanner = document.getElementById("alertBanner");
const backendUrlInput = document.getElementById("backendUrl");
const saveBackendUrlBtn = document.getElementById("saveBackendUrl");
const testBackendBtn = document.getElementById("testBackend");
const connStatusEl = document.getElementById("connStatus");
const modelStatusEl = document.getElementById("modelStatus");
const codecInfoEl = document.getElementById("codecInfo");
const downloadCsvBtn = document.getElementById("downloadCsv");
const csvFieldChecks = Array.from(document.querySelectorAll(".csv-field"));
let mediaStream = null;
let recorder = null;
let recording = false;
let sending = false;

function nowIso() {
  return new Date().toISOString();
}

function setConn(ok) {
  connStatusEl.textContent = ok ? "Connected" : "Disconnected";
  connStatusEl.classList.toggle("ok", !!ok);
  connStatusEl.classList.toggle("bad", !ok);
}

async function testBackend() {
  try {
    const r = await fetch(`${BASE_URL}/video/model/status`, { headers: { "Accept": "application/json" } });
    if (r.ok) {
      const js = await r.json();
      setConn(true);
      modelStatusEl.textContent = js.loaded ? `Model: loaded (${js.model_path || ""})` : "Model: not loaded";
      return;
    }
    const r2 = await fetch(`${BASE_URL}/video/test`);
    setConn(r2.ok);
    modelStatusEl.textContent = r2.ok ? "Model: status unknown (test ok)" : "Model: status unknown (test failed)";
  } catch {
    setConn(false);
    modelStatusEl.textContent = "Model: status unknown";
  }
}

function initBackendUrl() {
  backendUrlInput.value = BASE_URL;
  saveBackendUrlBtn.addEventListener("click", () => {
    const v = backendUrlInput.value.trim();
    if (v) {
      BASE_URL = v;
      localStorage.setItem("backend_url", v);
      testBackend();
    }
  });
  testBackendBtn.addEventListener("click", () => testBackend());
  testBackend();
}

function pickMime() {
  // Prefer H264 MP4 if available
  const candidates = [
    "video/mp4;codecs=avc1",
    "video/mp4",
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm"
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c)) return c;
  }
  return "video/webm";
}

function extFromMime(mime) {
  return mime.includes("mp4") ? "mp4" : "webm";
}

async function predictFile(file, filenameLabel) {
  const fd = new FormData();
  fd.append("video", file, filenameLabel || file.name || "video.webm");
  const res = await fetch(`${BASE_URL}/video/predict`, {
    method: "POST",
    body: fd,
    headers: { "Accept": "application/json" }
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `HTTP ${res.status}`);
  }
  return res.json();
}

function addLog(entry) {
  logs.push(entry);
  const tr = document.createElement("tr");
  tr.innerHTML = [
    entry.timestamp,
    entry.source,
    entry.filename || "",
    String(entry.is_abnormal),
    String(entry.confidence)
  ].map(v => `<td>${v}</td>`).join("");
  logsTableBody.prepend(tr);
}

function setLiveStatus(text) {
  liveStatusEl.textContent = text;
}

function setAlert(on) {
  const wrap = webcamVideo.parentElement;
  if (!wrap) return;
  if (on) {
    wrap.classList.add("alert-on");
    alertBanner.textContent = "ALERT";
  } else {
    wrap.classList.remove("alert-on");
    alertBanner.textContent = "ALERT";
  }
}

function recordSegment(seconds, mime) {
  return new Promise(async (resolve, reject) => {
    try {
      const chunks = [];
      recorder = new MediaRecorder(mediaStream, { mimeType: mime });
      recorder.ondataavailable = e => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = () => {
        try {
          const blob = new Blob(chunks, { type: mime });
          resolve(blob);
        } catch (err) {
          reject(err);
        }
      };
      recorder.start();
      setTimeout(() => {
        recorder.stop();
      }, seconds * 1000);
    } catch (err) {
      reject(err);
    }
  });
}

async function startLive() {
  if (recording) return;
  mediaStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
  webcamVideo.srcObject = mediaStream;
  let seconds = Number(chunkSecondsSel.value);
  const mime = pickMime();
  const ext = extFromMime(mime);
  codecInfoEl.textContent = `Codec: ${mime}`;
  // MP4 needs a bit longer segment to finalize properly
  if (mime.includes("mp4") && seconds < 2) seconds = 2;
  recording = true;
  startLiveBtn.disabled = true;
  stopLiveBtn.disabled = false;
  setLiveStatus("Recording...");
  setAlert(false);
  while (recording) {
    try {
      const blob = await recordSegment(Math.max(1, seconds), mime);
      setLiveStatus("Detecting...");
      const fname = `webcam_segment.${ext}`;
      const file = new File([blob], fname, { type: mime });
      const result = await predictFile(file, fname);
      const conf = Number(result.confidence).toFixed(3);
      setLiveStatus(`is_abnormal=${result.is_abnormal} confidence=${conf}`);
      document.getElementById("liveRaw").textContent = JSON.stringify(result, null, 2);
      setAlert(result.is_abnormal);
      addLog({
        timestamp: nowIso(),
        source: "webcam",
        filename: fname,
        is_abnormal: result.is_abnormal,
        confidence: result.confidence
      });
    } catch (err) {
      setLiveStatus("Error");
      setAlert(false);
      await new Promise(r => setTimeout(r, 200));
    }
  }
}

function stopLive() {
  if (!recording) return;
  try {
    if (recorder && recorder.state !== "inactive") recorder.stop();
  } catch {}
  recorder = null;
  recording = false;
  startLiveBtn.disabled = false;
  stopLiveBtn.disabled = true;
  setLiveStatus("Idle");
  setAlert(false);
  if (mediaStream) {
    mediaStream.getTracks().forEach(t => t.stop());
    mediaStream = null;
  }
}

async function handleUpload() {
  const f = fileInput.files && fileInput.files[0];
  if (!f) {
    uploadStatusEl.textContent = "Select a file first";
    return;
  }
  uploadStatusEl.textContent = "Detecting...";
  try {
    const result = await predictFile(f);
    uploadStatusEl.textContent = `is_abnormal=${result.is_abnormal} confidence=${Number(result.confidence).toFixed(3)}`;
    document.getElementById("uploadRaw").textContent = JSON.stringify(result, null, 2);
    addLog({
      timestamp: nowIso(),
      source: "upload",
      filename: f.name,
      is_abnormal: result.is_abnormal,
      confidence: result.confidence
    });
  } catch (e) {
    uploadStatusEl.textContent = "Error";
  }
}

function downloadCsv() {
  const selected = csvFieldChecks.filter(c => c.checked).map(c => c.value);
  if (selected.length === 0) return;
  const header = selected.join(",");
  const rows = logs.map(row => selected.map(k => {
    const v = row[k];
    if (v === undefined || v === null) return "";
    const s = String(v);
    if (s.includes(",") || s.includes("\"") || s.includes("\n")) return `"${s.replace(/"/g, '""')}"`;
    return s;
  }).join(","));
  const csv = [header, ...rows].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `abnormal_logs_${Date.now()}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

startLiveBtn.addEventListener("click", () => startLive());
stopLiveBtn.addEventListener("click", () => stopLive());
uploadBtn.addEventListener("click", () => handleUpload());
downloadCsvBtn.addEventListener("click", () => downloadCsv());
initBackendUrl();
