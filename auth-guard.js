import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

const firebaseConfig = {
    apiKey: "AIzaSyDBayFvcXrDM4cx7pm16GD50Dg_160Q59M",
    authDomain: "zra-task-manager.firebaseapp.com",
    projectId: "zra-task-manager",
    storageBucket: "zra-task-manager.firebasestorage.app",
    messagingSenderId: "173924652090",
    appId: "1:173924652090:web:18b4da3dead05a0609d103"
};

const app = initializeApp(firebaseConfig);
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
        window.location.replace("login.html");
    });
}