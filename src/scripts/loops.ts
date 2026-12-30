// Plays the ```loop figures: a scene is a pure function of time (src/lib/loops.mjs), so playing is redrawing it with a
// new t. A loop runs only while it is on screen, every loop can be paused and scrubbed, and with reduced motion it stays
// on its poster frame until the reader presses Play.
import { scenes } from '../lib/loops.mjs';

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
for (const svg of document.querySelectorAll<SVGSVGElement>('svg[data-loop]')) {
  const sc = (scenes as Record<string, any>)[svg.dataset.loop!];
  if (!sc) continue;
  let t = still ? sc.poster : 0, playing = !still, seen = false, raf = 0, last = 0, w = sc.w ?? 400;
  const ctl = document.createElement('div'); ctl.className = 'loop-ctl';
  const btn = document.createElement('button'); btn.type = 'button';
  const bar = document.createElement('input'); bar.type = 'range'; bar.min = '0'; bar.max = String(sc.len); bar.step = '0.05'; bar.setAttribute('aria-label', 'Time in the animation');
  ctl.append(btn, bar); svg.closest('.fig-scroll')!.after(ctl);
  const draw = () => { svg.innerHTML = sc.draw(t, w); bar.value = String(t); };
  const label = () => { btn.textContent = playing ? 'Pause' : 'Play'; };
  const tick = (now: number) => {
    if (now - last > 30) { t += Math.min(0.1, (now - last) / 1000); if (t > sc.len) t = 0; last = now; draw(); }
    raf = requestAnimationFrame(tick);
  };
  const sync = () => { cancelAnimationFrame(raf); raf = 0; label(); if (playing && seen) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  btn.onclick = () => { playing = !playing; sync(); };
  bar.oninput = () => { playing = false; t = Number(bar.value); sync(); draw(); };
  if (sc.wide) { // the replay is drawn at the width it has, so its text never shrinks
    new ResizeObserver(([e]) => { const now = Math.round(e.contentRect.width); if (!now || now === w) return; w = now; svg.setAttribute('viewBox', `0 0 ${w} ${sc.h}`); svg.setAttribute('width', String(w)); svg.setAttribute('height', sc.h); draw(); }).observe(svg.parentElement!);
  }
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; sync(); }, { threshold: 0.35 }).observe(svg);
  draw(); label();
}
