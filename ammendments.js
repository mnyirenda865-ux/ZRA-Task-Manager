import { callApi } from "./api.js";

pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

const MAX_PDF_BYTES = 10 * 1024 * 1024;

let currentMode = "update";
let existingRecords = [];
let queuedFile = null;
let ocrRun = 0;

const actionModeRadios = document.querySelectorAll("input[name='actionMode']");
const existingDeedCard = document.getElementById("existingDeedCard");
const newDeedCard = document.getElementById("newDeedCard");
const selectDeedNum = document.getElementById("selectDeedNum");

const stageSelect = document.getElementById("stageSelect");
const pdfFileInput = document.getElementById("pdfFileInput");
const docTypeSelect = document.getElementById("docTypeSelect");
const ocrAlertBox = document.getElementById("ocrAlertBox");
const amendmentForm = document.getElementById("amendmentForm");
const resetAmendFormBtn = document.getElementById("resetAmendFormBtn");
const syncFeedback = document.getElementById("syncFeedback");
const submitSheetBtn = document.getElementById("submitSheetBtn");

// ---------- Helpers ----------
function esc(s) {
    return String(s).replace(/[&<>"']/g, c => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
}

function showOcr(html, warning = false) {
    ocrAlertBox.style.display = "block";
    ocrAlertBox.className = warning ? "gform-file-status ocr-warning" : "gform-file-status";
    ocrAlertBox.innerHTML = html;
}

function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",")[1]);
        reader.onerror = () => reject(new Error("Could not read the PDF file."));
        reader.readAsDataURL(file);
    });
}

function nameFound(name, text) {
    const words = name.split(/\s+/).filter(w => w.length >= 3);
    if (words.length === 0) return true;
    const hits = words.filter(w => text.includes(w)).length;
    return hits / words.length >= 0.6;
}

function currentDeedNumber() {
    return (currentMode === "new"
        ? document.getElementById("inputDeedNum").value
        : selectDeedNum.value).trim();
}

// ---------- Load existing properties ----------
async function loadExistingDeeds() {
    try {
        selectDeedNum.innerHTML = `<option value="">Loading properties from sheet...</option>`;
        const data = await callApi("records");
        if (!Array.isArray(data)) throw new Error((data && data.message) || "Unexpected response from the server.");
        existingRecords = data;

        selectDeedNum.innerHTML = `<option value="">Choose property (${existingRecords.length} available)</option>`;
        existingRecords.forEach(rec => {
            const opt = document.createElement("option");
            opt.value = rec.deedNum;
            opt.textContent = `${rec.deedNum} — ${rec.seller}`;
            selectDeedNum.appendChild(opt);
        });
    } catch (err) {
        selectDeedNum.innerHTML = `<option value="">Error loading properties</option>`;
        syncFeedback.style.display = "block";
        syncFeedback.innerHTML = `<span style="color:#c62828;"><strong>Error:</strong> ${esc(err.message)}</span>`;
    }
}

selectDeedNum.addEventListener("change", () => {
    const chosen = existingRecords.find(r => r.deedNum === selectDeedNum.value);
    if (!chosen) return;

    document.getElementById("inputSeller").value = chosen.seller || "";
    document.getElementById("inputBuyer").value = chosen.buyer || "";
    document.getElementById("groundRentInvoice").value = chosen.groundRentInvoice || "";
    document.getElementById("consentCaseNum").value = chosen.consentCaseNum || "";
    document.getElementById("pttCategory").value = chosen.pttType || "";
    if (chosen.status) stageSelect.value = chosen.status;
});

actionModeRadios.forEach(radio => {
    radio.addEventListener("change", (e) => {
        currentMode = e.target.value;
        if (currentMode === "new") {
            existingDeedCard.style.display = "none";
            newDeedCard.style.display = "block";
            document.getElementById("inputSeller").value = "";
            document.getElementById("inputBuyer").value = "";
            stageSelect.value = "New File";
        } else {
            existingDeedCard.style.display = "block";
            newDeedCard.style.display = "none";
        }
    });
});

// ---------- PDF text extraction + OCR (runs in the browser) ----------
async function extractTextFromPdf(file) {
    try {
        if (typeof pdfjsLib === "undefined") return "";
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        let text = "";
        const maxPages = Math.min(pdf.numPages, 2);
        for (let p = 1; p <= maxPages; p++) {
            const page = await pdf.getPage(p);
            const content = await page.getTextContent();
            text += content.items.map(i => i.str).join(" ") + " ";
        }
        if (text.trim().length < 25 && window.Tesseract) {
            const page = await pdf.getPage(1);
            const viewport = page.getViewport({ scale: 1.5 });
            const canvas = document.createElement("canvas");
            canvas.width = viewport.width;
            canvas.height = viewport.height;
            await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
            const ocr = await Tesseract.recognize(canvas, "eng");
            text += ocr.data.text;
        }
        return text.toLowerCase();
    } catch (err) {
        console.error(err);
        return "";
    }
}

pdfFileInput.addEventListener("change", async () => {
    const files = Array.from(pdfFileInput.files);
    const runId = ++ocrRun;
    queuedFile = null;

    if (files.length === 0) {
        ocrAlertBox.style.display = "none";
        return;
    }

    const notPdf = files.find(f => f.type !== "application/pdf" && !f.name.toLowerCase().endsWith(".pdf"));
    const tooBig = files.find(f => f.size > MAX_PDF_BYTES);
    if (notPdf || tooBig) {
        const msg = notPdf
            ? `"${esc(notPdf.name)}" is not a PDF.`
            : `"${esc(tooBig.name)}" is larger than 10 MB.`;
        showOcr(`⚠️ ${msg} Please choose PDF files under 10 MB.`, true);
        pdfFileInput.value = "";
        return;
    }

    queuedFile = files[0];
    const primary = files[0];

    if (files.length < 2) {
        showOcr(`📎 <strong>${esc(primary.name)}</strong> (${Math.round(primary.size / 1024)} KB) ready to upload.`);
        return;
    }

    showOcr(`⏳ Running OCR verification across ${files.length} documents...`);

    const seller = document.getElementById("inputSeller").value.trim().toLowerCase();
    const buyer = document.getElementById("inputBuyer").value.trim().toLowerCase();
    const deed = currentDeedNumber().toLowerCase();

    let combinedText = "";
    for (const f of files) {
        combinedText += " " + await extractTextFromPdf(f);
    }
    if (runId !== ocrRun) return; // selection changed while checking

    const compactText = combinedText.replace(/\s+/g, "");
    const issues = [];
    if (seller && !nameFound(seller, combinedText)) issues.push(`Seller name ("${esc(seller.toUpperCase())}") not found in PDFs`);
    if (buyer && !nameFound(buyer, combinedText)) issues.push(`Buyer name ("${esc(buyer.toUpperCase())}") not found in PDFs`);
    if (deed && !compactText.includes(deed.replace(/\s+/g, ""))) issues.push(`Property # ("${esc(deed.toUpperCase())}") mismatch`);

    const note = `<br><em>Only <strong>${esc(primary.name)}</strong> will be saved to the selected slot. The other ${files.length - 1} file(s) are used for this check only.</em>`;

    if (issues.length > 0) {
        showOcr(`⚠️ <strong>OCR Rejection Risk Alert (${files.length} Docs):</strong><br>• ${issues.join("<br>• ")}<br>Please double-check spelling, signatures, and Property # before submitting!${note}`, true);
    } else {
        showOcr(`✅ <strong>OCR Verified (${files.length} Docs):</strong> Seller, Buyer, and Property # match across documents.${note}`);
    }
});

// ---------- Submit ----------
amendmentForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const deedNumber = currentDeedNumber();
    if (!deedNumber) return alert("Please select or enter a Property / Deed Number.");
    if (queuedFile && !docTypeSelect.value) {
        return alert("Please choose which document slot the PDF belongs to.");
    }

    const deedType = document.getElementById("deedType").value;
    const rawComment = document.getElementById("amendmentComments").value.trim();
    const fullComment = deedType ? `[${deedType}] ${rawComment}`.trim() : rawComment;

    submitSheetBtn.disabled = true;
    submitSheetBtn.textContent = "Submitting...";
    syncFeedback.style.display = "block";
    syncFeedback.textContent = "Syncing to Google Sheet...";

    try {
        const payload = {
            mode: currentMode,
            deedNumber,
            seller: document.getElementById("inputSeller").value.trim(),
            buyer: document.getElementById("inputBuyer").value.trim(),
            status: stageSelect.value,
            groundRentInvoice: document.getElementById("groundRentInvoice").value.trim(),
            consentCaseNum: document.getElementById("consentCaseNum").value.trim(),
            pttCategory: document.getElementById("pttCategory").value,
            mistakes: Array.from(document.querySelectorAll("input[name='mistakeFlag']:checked")).map(cb => cb.value),
            comments: fullComment,
            docSlot: queuedFile ? docTypeSelect.value : "",
            pdfBase64: queuedFile ? await fileToBase64(queuedFile) : null
        };

        const result = await callApi("save", payload);
        if (result.status === "success") {
            syncFeedback.innerHTML = `✅ <strong>Saved:</strong> ${esc(result.message)}`;
            queuedFile = null;
            ocrRun++;
            pdfFileInput.value = "";
            ocrAlertBox.style.display = "none";
            await loadExistingDeeds();
        } else {
            syncFeedback.innerHTML = `⚠️ <strong>Not saved:</strong> ${esc(result.message)}`;
        }
    } catch (err) {
        syncFeedback.innerHTML = `<span style="color:#c62828;"><strong>Error:</strong> ${esc(err.message)}</span>`;
    } finally {
        submitSheetBtn.disabled = false;
        submitSheetBtn.textContent = "Submit";
    }
});

resetAmendFormBtn.addEventListener("click", () => {
    amendmentForm.reset();
    currentMode = "update";
    existingDeedCard.style.display = "block";
    newDeedCard.style.display = "none";
    queuedFile = null;
    ocrRun++;
    ocrAlertBox.style.display = "none";
    syncFeedback.style.display = "none";
});

loadExistingDeeds();