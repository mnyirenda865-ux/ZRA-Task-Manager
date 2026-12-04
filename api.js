import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

const firebaseConfig = {
    apiKey: "AIzaSyDBayFvcXrDM4cx7pm16GD50Dg_l6OQ59M",
    authDomain: "zra-task-manager.firebaseapp.com",
    projectId: "zra-task-manager",
    storageBucket: "zra-task-manager.firebasestorage.app",
    messagingSenderId: "173924652090",
    appId: "1:173924652090:web:18b4da3daad05a0609d103"
};

const SHEET_API_URL = "https://script.google.com/macros/s/AKfycbwXR0gA448GfV-R5M9oX_4LQepVMKd8gsX3wlmPCpiWzee4up7qCW__7F66heKnA66-/exec";

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

export async function callApi(action, data = {}) {
    await auth.authStateReady();
    const user = auth.currentUser;
    if (!user) {
        window.location.replace("login.html");
        throw new Error("Not signed in.");
    }
    const idToken = await user.getIdToken();
    const res = await fetch(SHEET_API_URL, {
        method: "POST",
        body: JSON.stringify({ ...data, action, idToken })
    });
    return res.json();
}

// Opens a stored PDF in a new tab (used by the file-viewing pages)
export async function viewPdf(deedNumber, docSlot) {
    const win = window.open("", "_blank");
    try {
        const result = await callApi("getPdf", { deedNumber, docSlot });
        if (result.status !== "success") throw new Error(result.message || "Could not load the file.");
        const bytes = Uint8Array.from(atob(result.base64), c => c.charCodeAt(0));
        const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
        if (win) { win.location.href = url; } else { window.location.href = url; }
        setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err) {
        if (win) win.close();
        alert(err.message);
    }
}