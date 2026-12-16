import { callApi } from "./api.js";

document.addEventListener("DOMContentLoaded", () => {
    const refreshDashBtn = document.getElementById("refreshDashBtn");
    const totalFilesCount = document.getElementById("totalFilesCount");
    const dashSyncStatus = document.getElementById("dashSyncStatus");
    const chartWrapper = document.getElementById("chartWrapper");

    const stageOrder = [
        "New File",
        "Contract of sale(file opened )",
        "Purchase price paid",
        "Application for consent",
        "Consent Approved",
        "Application for PTT",
        "Property assessed",
        "PRN & Subsequent payment",
        "PTTCC Issued",
        "Deed of Assignment",
        "Certificate of Title issued",
        "File Closed"
    ];

    function esc(s) {
        return String(s).replace(/[&<>"']/g, c => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
        }[c]));
    }

    async function loadDashboardData() {
        refreshDashBtn.disabled = true;
        dashSyncStatus.style.color = "#718096";
        dashSyncStatus.textContent = "Syncing with Google Sheet...";

        try {
            const stageCounts = await callApi("summary");
            if (!stageCounts || stageCounts.status === "error") {
                throw new Error((stageCounts && stageCounts.message) || "Unexpected response from the server.");
            }

            let total = 0;
            let maxCount = 0;

            stageOrder.forEach(stage => {
                const count = Number(stageCounts[stage] ?? 0);
                total += count;
                if (count > maxCount) maxCount = count;

                const cell = document.querySelector(`.count-cell[data-stage="${stage}"]`);
                if (cell) {
                    cell.textContent = count;
                }
            });

            totalFilesCount.textContent = total;
            dashSyncStatus.textContent = `Live • Updated ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;

            // Native horizontal bar chart (no external chart library needed)
            let barsHTML = `<div style="width: 100%; display: flex; flex-direction: column; gap: 11px;">`;

            stageOrder.forEach(stage => {
                const count = Number(stageCounts[stage] ?? 0);
                const widthPercent = maxCount > 0 ? Math.round((count / maxCount) * 100) : 0;

                barsHTML += `
                    <div style="display: flex; align-items: center; gap: 12px; font-size: 12px;">
                        <div style="width: 185px; text-align: right; color: #4a5568; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${esc(stage)}">
                            ${esc(stage)}
                        </div>
                        <div style="flex: 1; background-color: #edf2f7; height: 18px; border-radius: 4px; overflow: hidden;">
                            <div style="width: ${widthPercent}%; height: 100%; background-color: ${count > 0 ? '#2e7d32' : 'transparent'}; transition: width 0.4s ease; border-radius: 4px;"></div>
                        </div>
                        <div style="width: 24px; font-weight: bold; color: ${count > 0 ? '#2e7d32' : '#a0aec0'}; text-align: right;">
                            ${count}
                        </div>
                    </div>
                `;
            });

            barsHTML += `</div>`;
            chartWrapper.innerHTML = barsHTML;

        } catch (err) {
            dashSyncStatus.style.color = "#c62828";
            dashSyncStatus.textContent = `Sync error: ${err.message}`;
        } finally {
            refreshDashBtn.disabled = false;
        }
    }

    refreshDashBtn.addEventListener("click", loadDashboardData);
    loadDashboardData();
});
