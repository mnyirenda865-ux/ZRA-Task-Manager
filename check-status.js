document.addEventListener("DOMContentLoaded", () => {
    const SHEET_API_URL = "https://script.google.com/macros/s/AKfycbwXR0gA448GfV-R5M9oX_4LQepVMKd8gsX3wlmPCpiWzee4up7qCW__7F66heKnA66-/exec";

    const searchBtn = document.getElementById("searchPropertyBtn");
    const clearBtn = document.getElementById("clearSearchBtn");
    const resultsSection = document.getElementById("resultsSection");
    const searchResults = document.getElementById("searchResults");

    async function fetchSheetRecords() {
        const response = await fetch(`${SHEET_API_URL}?action=records`);
        if (!response.ok) {
            throw new Error("Failed to fetch records from Sandbox Sheet.");
        }
        return await response.json();
    }

    async function runPropertySearch() {
        const propQuery = document.getElementById("filterPropNum").value.trim().toLowerCase();
        const sellerQuery = document.getElementById("filterSeller").value.trim().toLowerCase();
        const buyerQuery = document.getElementById("filterBuyer").value.trim().toLowerCase();
        const statusQuery = document.getElementById("filterStatus").value.trim().toLowerCase();

        resultsSection.style.display = "block";
        searchResults.innerHTML = `<p style="color:#718096; font-size:13px; margin:0;">Searching Sandbox Sheet records...</p>`;

        try {
            const sheetRecords = await fetchSheetRecords();

            const matches = sheetRecords.filter(item => {
                const matchProp = !propQuery || (item.propNum || "").toLowerCase().includes(propQuery);
                const matchSeller = !sellerQuery || (item.seller || "").toLowerCase().includes(sellerQuery);
                const matchBuyer = !buyerQuery || (item.buyer || "").toLowerCase().includes(buyerQuery);
                const matchStatus = !statusQuery || (item.status || "").toLowerCase().includes(statusQuery);
                return matchProp && matchSeller && matchBuyer && matchStatus;
            });

            if (matches.length === 0) {
                searchResults.innerHTML = `<p style="color:#718096; font-size:13px; margin:0;">No matching property files found in the Sandbox Sheet.</p>`;
                return;
            }

            let html = `
                <table class="results-table">
                    <thead>
                        <tr>
                            <th>DEED / PROPERTY # (Click for PDFs)</th>
                            <th>SELLER</th>
                            <th>BUYER</th>
                            <th>STATUS</th>
                            <th>PROGRESS</th>
                            <th>COMMENTS</th>
                            <th>LAST UPDATED</th>
                        </tr>
                    </thead>
                    <tbody>
            `;

            matches.forEach(row => {
                html += `
                    <tr>
                        <td>
                            <a href="files.html?deed=${encodeURIComponent(row.propNum)}" 
                               style="color: var(--brand-green); font-weight: bold; text-decoration: underline;">
                                ${row.propNum}
                            </a>
                        </td>
                        <td>${row.seller || "—"}</td>
                        <td>${row.buyer || "—"}</td>
                        <td><span class="stage-badge">${row.status || "—"}</span></td>
                        <td><strong>${row.progress || "—"}</strong></td>
                        <td>${row.comments || "-"}</td>
                        <td>${row.lastUpdated || "—"}</td>
                    </tr>
                `;
            });

            html += `</tbody></table>`;
            searchResults.innerHTML = html;

        } catch (error) {
            searchResults.innerHTML = `<p style="color:#c62828; font-size:13px; margin:0;">Error loading sheet data: ${error.message}</p>`;
        }
    }

    searchBtn.addEventListener("click", runPropertySearch);

    ["filterPropNum", "filterSeller", "filterBuyer"].forEach(id => {
        const input = document.getElementById(id);
        if (input) {
            input.addEventListener("keypress", (e) => {
                if (e.key === "Enter") {
                    runPropertySearch();
                }
            });
        }
    });

    clearBtn.addEventListener("click", () => {
        document.getElementById("filterPropNum").value = "";
        document.getElementById("filterSeller").value = "";
        document.getElementById("filterBuyer").value = "";
        document.getElementById("filterStatus").value = "";
        resultsSection.style.display = "none";
        searchResults.innerHTML = "";
    });
});
