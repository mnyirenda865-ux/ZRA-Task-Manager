import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import { firebaseConfig } from "./firebase-config.js";

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

onAuthStateChanged(auth, (user) => {
    if (!user) {
        window.location.replace("login.html");
        return;
    }

    const name = user.displayName || user.email.split("@")[0];
    const nameEl = document.getElementById("userName");
    if (nameEl) nameEl.textContent = name;

    document.documentElement.style.visibility = "visible";
});

const logoutBtn = document.getElementById("logoutBtn");
if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
        await signOut(auth);
        localStorage.removeItem("zedflow_current_user");
        localStorage.removeItem("zedflow_user_email");
        localStorage.removeItem("zedflow_user_role");
        window.location.replace("login.html");
    });
}
