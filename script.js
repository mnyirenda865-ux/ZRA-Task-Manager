document.addEventListener("DOMContentLoaded", () => {
    if (!localStorage.getItem("zedflow_current_user")) {
    window.location.href = "login.html";
}

    const SHEET_API_URL = "https://script.google.com/macros/s/AKfycbwXR0gA448GfV-R5M9oX_4LQepVMKd8gsX3wlmPCpiWzee4up7qCW__7F66heKnA66-/exec";

    // 1. Portals Dropdown Logic
    const newPropertyBtn = document.getElementById("newPropertyBtn");
    const newPropertyMenu = document.getElementById("newPropertyMenu");

    if (newPropertyBtn && newPropertyMenu) {
        newPropertyBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            newPropertyMenu.classList.toggle("show");
        });

        document.addEventListener("click", (e) => {
            if (!newPropertyMenu.contains(e.target) && e.target !== newPropertyBtn) {
                newPropertyMenu.classList.remove("show");
            }
        });
    }

    // 2. FIFA Career Mode Style Carousel Logic
    const carousel = document.getElementById("overviewCarousel");
    const slides = document.querySelectorAll(".overview-slide");
    const dots = document.querySelectorAll(".dot");
    const prevBtn = document.getElementById("prevSlideBtn");
    const nextBtn = document.getElementById("nextSlideBtn");
    let currentSlide = 0;
    let slideInterval;

    function showSlide(index) {
        if (slides.length === 0) return;
        currentSlide = (index + slides.length) % slides.length;

        slides.forEach((s, i) => s.classList.toggle("active", i === currentSlide));
        dots.forEach((d, i) => d.classList.toggle("active", i === currentSlide));
    }

    function startAutoSlide() {
        slideInterval = setInterval(() => {
            showSlide(currentSlide + 1);
        }, 5000);
    }

    function resetAutoSlide() {
        clearInterval(slideInterval);
        startAutoSlide();
    }

    if (prevBtn && nextBtn) {
        prevBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            showSlide(currentSlide - 1);
            resetAutoSlide();
        });

        nextBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            showSlide(currentSlide + 1);
            resetAutoSlide();
        });
    }

    dots.forEach(dot => {
        dot.addEventListener("click", (e) => {
            e.stopPropagation();
            showSlide(Number(dot.getAttribute("data-target")));
            resetAutoSlide();
        });
    });

    if (carousel) {
        carousel.addEventListener("click", () => {
            window.location.href = "dashboard.html";
        });
        startAutoSlide();
    }

    // 3. Hydrate Exact Stage Counts from Live Sandbox Sheet
    async function loadSummaryCounts() {
        if (!SHEET_API_URL) return;
        try {
            const res = await fetch(`${SHEET_API_URL}?action=summary`);
            const stageCounts = await res.json();

            document.querySelectorAll("[data-stage]").forEach(el => {
                const stageKey = el.getAttribute("data-stage");
                if (stageCounts[stageKey] !== undefined) {
                    el.textContent = stageCounts[stageKey];
                }
            });
        } catch (err) {
            console.error("Failed to sync Summary Overview counts:", err);
        }
    }

    loadSummaryCounts();
});
