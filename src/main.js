import { createScene } from "./scene.js";
import { inject } from "@vercel/analytics";

/* =========================================================================
   Portfolio page — the shared dusk scene as a backdrop, plus all the
   scroll-driven choreography (camera shots, reveals, counters, nav).
   ========================================================================= */

// Initialize Vercel Analytics
inject();

const loader = document.getElementById("loader");
const fill = document.getElementById("loader-fill");
const fpsEl = document.getElementById("fps");

const view = createScene(document.getElementById("scene"), {
  onProgress: (pct) => {
    fill.style.width = pct + "%";
    if (pct >= 100) setTimeout(() => loader.classList.add("is-done"), 250);
  },
  onFps: (fps) => {
    if (fpsEl) fpsEl.textContent = fps + " fps";
  },
});

/* ---- Sections drive the camera shot + active nav link ---- */
const navLinks = [...document.querySelectorAll(".nav__links a")];
const sectionObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const el = e.target;
      view.setShot(+el.dataset.shot);
      navLinks.forEach((a) => a.classList.toggle("is-active", a.dataset.link === el.id));
    });
  },
  { rootMargin: "-45% 0px -45% 0px", threshold: 0 }
);
document.querySelectorAll("[data-shot]").forEach((s) => sectionObserver.observe(s));

/* ---- Reveal-on-scroll ---- */
const revealObserver = new IntersectionObserver(
  (entries, obs) => {
    entries.forEach((e) => {
      if (e.isIntersecting) {
        e.target.classList.add("in");
        obs.unobserve(e.target);
      }
    });
  },
  { rootMargin: "0px 0px -10% 0px", threshold: 0.15 }
);
document.querySelectorAll(".reveal").forEach((el) => revealObserver.observe(el));

/* ---- Animated counters ---- */
const countObserver = new IntersectionObserver(
  (entries, obs) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const el = e.target;
      const end = +el.dataset.count;
      const start = performance.now();
      const dur = 1400;
      const step = (now) => {
        const k = Math.min(1, (now - start) / dur);
        el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3)));
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
      obs.unobserve(el);
    });
  },
  { threshold: 0.6 }
);
document.querySelectorAll("[data-count]").forEach((el) => countObserver.observe(el));

/* ---- Sticky nav + footer year ---- */
const nav = document.getElementById("nav");
const onScroll = () => nav.classList.toggle("is-stuck", scrollY > 60);
addEventListener("scroll", onScroll, { passive: true });
onScroll();
document.getElementById("year").textContent = new Date().getFullYear();

/* ---- Auto-cam toggle ---- */
let autoCam = true;
const motionBtn = document.getElementById("toggle-motion");
motionBtn.addEventListener("click", () => {
  autoCam = !autoCam;
  view.setAutoCam(autoCam);
  motionBtn.classList.toggle("is-off", !autoCam);
});
