import { createScene } from "./scene.js";
import { inject } from "@vercel/analytics";

/* =========================================================================
   Immersive view — the scene and nothing else. The camera tours every
   angle on its own (cinematic mode); no text, no panels, no scrolling.
   ========================================================================= */

// Initialize Vercel Analytics
inject();

const loader = document.getElementById("loader");
const fill = document.getElementById("loader-fill");

createScene(document.getElementById("scene"), {
  cinematic: true,
  onProgress: (pct) => {
    fill.style.width = pct + "%";
  },
  onReady: () => {
    setTimeout(() => loader.classList.add("is-done"), 400);
  },
});

/* The lone "← portfolio" link fades away when the pointer is still,
   so clients get an uninterrupted view. It returns on any movement. */
const exit = document.getElementById("exit");
let hideTimer;
function nudge() {
  exit.classList.remove("is-hidden");
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => exit.classList.add("is-hidden"), 2600);
}
addEventListener("pointermove", nudge);
addEventListener("touchstart", nudge, { passive: true });
nudge();
