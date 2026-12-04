import { callApi, viewPdf } from "./api.js";

document.addEventListener("DOMContentLoaded", () => {
    const tableContainer = document.getElementById("filesTableContainer");
    const quickFilterInput = document.getElementById("quickFilterInput");
    const previewLayoutBtn = document.getElementById("previewLayoutBtn");

    const folderModalOverlay = document.getElementById("folderModalOverlay");
    const closeFolderModal = document.getElementById("closeFolderModal");
    const modalDeedTitle = document.getElementById("modalDeedTitle");
    const modalPartiesText = document.getElementById("modalPartiesText");
    const folderMetaStrip = document.getElementById("folderMetaStrip");
    const folderStagesGrid = document.getElementById("folderStagesGrid");

    let currentRecords = [];

    // The demo button is no longer needed now that live data loads
    if (previewLayoutBtn) previewLayoutBtn.remove();

    function esc(s) {
        return String(s === undefined || s === null ? "" : s).replace(/[&<>"']/g, c => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
        }[c]));
    }

    function safePercent(p) {
        const n = parseFloat(String(p || "").replace("%", ""));
        if (isNaN(n)) return null;
        return Math.max(0, Math.min(100, n));
    }

    function renderTable(records) {
        if (!records || records.length === 0) {
            tableContainer.innerHTML = `<div class="empty-sheet-state"><p>No matching property files found.</p></div>`;
            return;
        }

        let html = `
            <table class="deed-table">
                <thead>
                    <tr>
                        <th>DEED / PROPERTY # (Click for PDFs)</th>
                        <th>SELLER</th>
                        <th>BUYER</th>
                        <th>CURRENT STAGE</th>
                        <th>PROGRESS</th>
                        <th>LAST UPDATED</th>
                    </tr>
                </thead>
                <tbody>
        `;

        records.forEach((row, index) => {
            const pct = safePercent(row.progress);
            html += `
                <tr>
                    <td>
                        <button type="button" class="deed-link" data-index="${index}">
                            ${esc(row.deedNum)}
                        </button>
                    </td>
                    <td>${esc(row.seller) || "—"}</td>
                    <td>${esc(row.buyer) || "—"}</td>
                    <td><strong>${esc(row.status) || "—"}</strong></td>
                    <td>
                        ${pct !== null ? `
                            <div class="progress-wrap">
                                <div class="progress-bar-bg">
                                    <div class="progress-bar-fill" style="width: ${pct}%;"></div>
                                </div>
                                <span>${esc(row.progress)}</span>
                            </div>
                        ` : `<span>—</span>`}
                    </td>
                    <td>${esc(row.lastUpdated) || "—"}</td>
                </tr>
            `;
        });

        html += `</tbody></table>`;
        tableContainer.innerHTML = html;

        tableContainer.querySelectorAll(".deed-link").forEach(btn => {
            btn.addEventListener("click", () => {
                const record = records[Number(btn.getAttribute("data-index"))];
                if (record) openPdfFolderModal(record);
            });
        });
    }

    function openPdfFolderModal(record) {
        modalDeedTitle.textContent = record.deedNum;
        modalPartiesText.textContent = `Seller: ${record.seller || "—"}  |  Buyer: ${record.buyer || "—"}`;

        folderMetaStrip.innerHTML = `
            <div class="meta-item">
                <span>GROUND RENT INVOICE #</span>
                <strong>${esc(record.groundRentInvoice) || "—"}</strong>
            </div>
            <div class="meta-item">
                <span>CONSENT CASE #</span>
                <strong>${esc(record.consentCaseNum) || "—"}</strong>
            </div>
            <div class="meta-item">
                <span>PTT CATEGORY</span>
                <strong>${esc(record.pttType) || "—"}</strong>
            </div>
            <div class="meta-item">
                <span>OVERALL PROGRESS</span>
                <strong>${record.status ? esc(`${record.status} (${record.progress || "0%"})`) : "—"}</strong>
            </div>
        `;

        const pdfs = record.pdfs || { stage1: [], stage2: [], stage3: [] };

        const buildDocList = (docs) => {
            return (docs || []).map(doc => `
                <div class="doc-item">
                    <span>${esc(doc.name)}</span>
                    ${doc.available
                        ? `<button type="button" class="doc-pdf-link" data-deed="${esc(record.deedNum)}" data-slot="${esc(doc.name)}">View PDF</button>`
                        : `<span class="doc-pending">Pending</span>`
                    }
                </div>
            `).join("");
        };

        folderStagesGrid.innerHTML = `
            <div class="stage-column">
                <h4>Stage 1: Initial & Consent</h4>
                ${buildDocList(pdfs.stage1)}
            </div>
            <div class="stage-column">
                <h4>Stage 2: PTT & ZRA</h4>
                ${buildDocList(pdfs.stage2)}
            </div>
            <div class="stage-column">
                <h4>Stage 3: Deed & Title</h4>
                ${buildDocList(pdfs.stage3)}
            </div>
        `;

        folderStagesGrid.querySelectorAll(".doc-pdf-link").forEach(btn => {
            btn.addEventListener("click", async () => {
                const originalText = btn.textContent;
                btn.textContent = "Opening...";
                btn.disabled = true;
                try {
                    await viewPdf(btn.dataset.deed, btn.dataset.slot);
                } finally {
                    btn.textContent = originalText;
                    btn.disabled = false;
                }
            });
        });

        folderModalOverlay.classList.add("open");
    }

    closeFolderModal.addEventListener("click", () => {
        folderModalOverlay.classList.remove("open");
    });

    folderModalOverlay.addEventListener("click", (e) => {
        if (e.target === folderModalOverlay) {
            folderModalOverlay.classList.remove("open");
        }
    });

    quickFilterInput.addEventListener("input", () => {
        const query = quickFilterInput.value.trim().toLowerCase();
        const filtered = currentRecords.filter(r =>
            (r.deedNum || "").toLowerCase().includes(query) ||
            (r.seller || "").toLowerCase().includes(query) ||
            (r.buyer || "").toLowerCase().includes(query)
        );
        renderTable(filtered);
    });

    async function loadLiveSheetFiles() {
        try {
            const data = await callApi("records");
            if (!Array.isArray(data)) {
                throw new Error((data && data.message) || "Unexpected response from the server.");
            }
            currentRecords = data;
            renderTable(currentRecords);

            const urlParams = new URLSearchParams(window.location.search);
            const requestedDeed = urlParams.get("deed");
            if (requestedDeed && currentRecords.length > 0) {
                const target = currentRecords.find(r => (r.deedNum || "").toLowerCase() === requestedDeed.toLowerCase());
                if (target) openPdfFolderModal(target);
            }
        } catch (err) {
            tableContainer.innerHTML = `<div class="empty-sheet-state"><p style="color:#c62828;">Error loading sheet files: ${esc(err.message)}</p></div>`;
        }
    }

    loadLiveSheetFiles();
});