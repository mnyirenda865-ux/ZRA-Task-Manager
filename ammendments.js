document.addEventListener("DOMContentLoaded", () => {
    const SHEET_API_URL = "https://script.google.com/macros/s/AKfycbwXR0gA448GfV-R5M9oX_4LQepVMKd8gsX3wlmPCpiWzee4up7qCW__7F66heKnA66-/exec";

    let currentMode = "update";
    let existingRecords = [];
    let queuedBase64 = null;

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

    async function loadExistingDeeds() {
        try {
            selectDeedNum.innerHTML = `<option value="">Loading properties from sheet...</option>`;
            const res = await fetch(`${SHEET_API_URL}?action=records`);
            existingRecords = await res.json();

            selectDeedNum.innerHTML = `<option value="">Choose property (${existingRecords.length} available)</option>`;
            existingRecords.forEach(rec => {
                const opt = document.createElement("option");
                opt.value = rec.deedNum;
                opt.textContent = `${rec.deedNum} — ${rec.seller}`;
                selectDeedNum.appendChild(opt);
            });
        } catch (err) {
            selectDeedNum.innerHTML = `<option value="">Error loading properties</option>`;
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
    async function extractTextFromPdf(file) {
        try {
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
            return "";
        }
    }

    pdfFileInput.addEventListener("change", async () => {
        const files = Array.from(pdfFileInput.files);
        queuedBase64 = null;
        if (files.length === 0) {
            ocrAlertBox.style.display = "none";
            return;
        }

        const primaryFile = files;
        const reader = new FileReader();
        reader.onload = (ev) => { queuedBase64 = ev.target.result.split(","); };
        reader.readAsDataURL(primaryFile);

        ocrAlertBox.style.display = "block";
        ocrAlertBox.className = "gform-file-status";
        ocrAlertBox.innerHTML = `⏳ Running OCR verification across ${files.length} document(s)...`;

        if (files.length >= 2) {
            const seller = document.getElementById("inputSeller").value.trim().toLowerCase();
            const buyer = document.getElementById("inputBuyer").value.trim().toLowerCase();
            const deed = (currentMode === "new" ? document.getElementById("inputDeedNum").value : selectDeedNum.value).trim().toLowerCase();

            let combinedText = "";
            for (const f of files) {
                combinedText += " " + await extractTextFromPdf(f);
            }

            const issues = [];
            if (seller && !combinedText.includes(seller.split(" "))) issues.push(`Seller name ("${seller.toUpperCase()}") not found in PDFs`);
            if (buyer && !combinedText.includes(buyer.split(" "))) issues.push(`Buyer name ("${buyer.toUpperCase()}") not found in PDFs`);
            if (deed && !combinedText.includes(deed)) issues.push(`Property # ("${deed.toUpperCase()}") mismatch`);

            if (issues.length > 0) {
                ocrAlertBox.className = "gform-file-status ocr-warning";
                ocrAlertBox.innerHTML = `⚠️ <strong>OCR Rejection Risk Alert (2+ Docs):</strong><br>• ${issues.join("<br>• ")}<br>Please double-check spelling, signatures, and Property # before submitting!`;
            } else {
                ocrAlertBox.innerHTML = `✅ <strong>OCR Verified (${files.length} Docs):</strong> Seller, Buyer, and Property # match across documents.`;
            }
        } else {
            ocrAlertBox.innerHTML = `📎 <strong>${primaryFile.name}</strong> (${Math.round(primaryFile.size / 1024)} KB) ready to sync.`;
        }
    });

    amendmentForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const deedNumber = (currentMode === "new" ? document.getElementById("inputDeedNum").value : selectDeedNum.value).trim();
        if (!deedNumber) return alert("Please select or enter a Property / Deed Number.");

        const deedType = document.getElementById("deedType").value;
        const rawComment = document.getElementById("amendmentComments").value.trim();
        const fullComment = deedType ? `[${deedType}] ${rawComment}`.trim() : rawComment;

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
            docSlot: docTypeSelect.value,
            pdfBase64: queuedBase64,
            updatedBy: "Matthew"
        };

        submitSheetBtn.disabled = true;
        submitSheetBtn.textContent = "Submitting...";
        syncFeedback.style.display = "block";
        syncFeedback.textContent = "Syncing to Sandbox Google Sheet...";

        try {
            const res = await fetch(SHEET_API_URL, { method: "POST", body: JSON.stringify(payload) });
            const result = await res.json();
            if (result.status === "success") {
                syncFeedback.innerHTML = `✅ <strong>Saved:</strong> ${result.message}`;
                queuedBase64 = null;
                pdfFileInput.value = "";
                ocrAlertBox.style.display = "none";
                await loadExistingDeeds();
            } else {
                syncFeedback.innerHTML = `⚠️ <strong>Sheet Message:</strong> ${result.message}`;
            }
        } catch (err) {
            syncFeedback.innerHTML = `<span style="color:#c62828;"><strong>Error:</strong> ${err.message}</span>`;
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
        queuedBase64 = null;
        ocrAlertBox.style.display = "none";
        syncFeedback.style.display = "none";
    });

    loadExistingDeeds();
});
