// Step-through for ```sketch figures: groups with data-step="text" appear one at a time, with Back / Next and a line
// that explains the current step. Without JS every step shows.
for (const fig of document.querySelectorAll<HTMLElement>('figure.has-steps')) {
  const steps = [...fig.querySelectorAll<SVGGElement>('[data-step]')];
  if (!steps.length) continue;
  const ctl = document.createElement('div');
  ctl.className = 'steps-ctl';
  ctl.innerHTML = '<button type="button" data-k="prev">Back</button><button type="button" data-k="next">Next step</button><span class="n"></span><output aria-live="polite"></output>';
  fig.querySelector('.fig-scroll')?.after(ctl);
  const [prev, next] = ctl.querySelectorAll('button');
  const n = ctl.querySelector('.n')!, say = ctl.querySelector('output')!;
  let i = 0;
  const show = () => {
    steps.forEach((g, k) => g.classList.toggle('off', k > i));
    say.textContent = steps[i].dataset.step ?? '';
    n.textContent = `${i + 1} of ${steps.length}`;
    prev.disabled = i === 0;
    next.textContent = i === steps.length - 1 ? 'Start over' : 'Next step';
  };
  next.addEventListener('click', () => { i = i === steps.length - 1 ? 0 : i + 1; show(); });
  prev.addEventListener('click', () => { if (i > 0) { i--; show(); } });
  show();
}
