document.addEventListener("DOMContentLoaded", () => {
    const SHEET_API_URL = "https://script.google.com/macros/s/AKfycbwXR0gA448GfV-R5M9oX_4LQepVMKd8gsX3wlmPCpiWzee4up7qCW__7F66heKnA66-/exec";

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

    const uiPreviewStructure = [
        {
            deedNum: "[Click to Preview 3-Stage PDF Folder]",
            seller: "—",
            buyer: "—",
            status: "—",
            progress: "",
            groundRentInvoice: "—",
            consentCaseNum: "—",
            pttType: "—",
            lastUpdated: "—",
            pdfs: {
                stage1: [
                    { name: "Certificate of Title", url: null },
                    { name: "Certified Color NRC / Permit", url: null },
                    { name: "Signed Contract of Sale", url: null },
                    { name: "Ground Rent Receipt", url: null },
                    { name: "Company / ZDA / Trust Docs", url: null },
                    { name: "Consent Certificate", url: null }
                ],
                stage2: [
                    { name: "ZRA Registration & TPIN", url: null },
                    { name: "Property Assessment & PRN", url: null },
                    { name: "PTTCC Issued", url: null }
                ],
                stage3: [
                    { name: "Drafted Deed of Assignment", url: null },
                    { name: "Deed of Mortgage / Release", url: null },
                    { name: "Final Certificate of Title", url: null }
                ]
            }
        }
    ];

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
            html += `
                <tr>
                    <td>
                        <button type="button" class="deed-link" data-index="${index}">
                             ${row.deedNum}
                        </button>
                    </td>
                    <td>${row.seller || "—"}</td>
                    <td>${row.buyer || "—"}</td>
                    <td><strong>${row.status || "—"}</strong></td>
                    <td>
                        ${row.progress ? `
                            <div class="progress-wrap">
                                <div class="progress-bar-bg">
                                    <div class="progress-bar-fill" style="width: ${row.progress};"></div>
                                </div>
                                <span>${row.progress}</span>
                            </div>
                        ` : `<span>—</span>`}
                    </td>
                    <td>${row.lastUpdated || "—"}</td>
                </tr>
            `;
        });

        html += `</tbody></table>`;
        tableContainer.innerHTML = html;

        document.querySelectorAll(".deed-link").forEach(btn => {
            btn.addEventListener("click", () => {
                const record = records[btn.getAttribute("data-index")];
                openPdfFolderModal(record);
            });
        });
    }

    function openPdfFolderModal(record) {
        modalDeedTitle.textContent = record.deedNum;
        modalPartiesText.textContent = `Seller: ${record.seller || "—"}  |  Buyer: ${record.buyer || "—"}`;

        folderMetaStrip.innerHTML = `
            <div class="meta-item">
                <span>GROUND RENT INVOICE #</span>
                <strong>${record.groundRentInvoice || "—"}</strong>
            </div>
            <div class="meta-item">
                <span>CONSENT CASE #</span>
                <strong>${record.consentCaseNum || "—"}</strong>
            </div>
            <div class="meta-item">
                <span>PTT CATEGORY</span>
                <strong>${record.pttType || "—"}</strong>
            </div>
            <div class="meta-item">
                <span>OVERALL PROGRESS</span>
                <strong>${record.status && record.status !== "—" ? `${record.status} (${record.progress || "0%"})` : "—"}</strong>
            </div>
        `;

        const buildDocList = (docs) => {
            return docs.map(doc => `
                <div class="doc-item">
                    <span>${doc.name}</span>
                    ${doc.url
                        ? `<a href="${doc.url}" target="_blank" class="doc-pdf-link">View PDF</a>`
                        : `<span class="doc-pending">Pending</span>`
                    }
                </div>
            `).join("");
        };

        folderStagesGrid.innerHTML = `
            <div class="stage-column">
                <h4>Stage 1: Initial & Consent</h4>
                ${buildDocList(record.pdfs.stage1)}
            </div>
            <div class="stage-column">
                <h4>Stage 2: PTT & ZRA</h4>
                ${buildDocList(record.pdfs.stage2)}
            </div>
            <div class="stage-column">
                <h4>Stage 3: Deed & Title</h4>
                ${buildDocList(record.pdfs.stage3)}
            </div>
        `;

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

    previewLayoutBtn.addEventListener("click", () => {
        currentRecords = uiPreviewStructure;
        renderTable(currentRecords);
    });

    async function loadLiveSheetFiles() {
        if (!SHEET_API_URL) return;
        try {
            const res = await fetch(`${SHEET_API_URL}?action=records`);
            currentRecords = await res.json();
            renderTable(currentRecords);

            const urlParams = new URLSearchParams(window.location.search);
            const requestedDeed = urlParams.get("deed");
            if (requestedDeed && currentRecords.length > 0) {
                const target = currentRecords.find(r => (r.deedNum || "").toLowerCase() === requestedDeed.toLowerCase());
                if (target) {
                    openPdfFolderModal(target);
                }
            }
        } catch (err) {
            tableContainer.innerHTML = `<div class="empty-sheet-state"><p style="color:#c62828;">Error loading sheet files: ${err.message}</p></div>`;
        }
    }

    loadLiveSheetFiles();
});
