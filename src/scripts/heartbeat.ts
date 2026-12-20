// <div data-lab="heartbeat"></div> -> send a TLS heartbeat that says "HAT" plus a claimed length, and see what
// four servers send back: C as shipped in 2012, C with the April 2014 fix, a Rust slice, and Rattle.
//
// The record that arrives is 6 bytes: type, a 2-byte length, then the payload. The memory after it is sample data.
// The C and Rust answers match the real runs in public/labs/heartbleed/; the Rattle answer follows its guide
// (a slice's range is a proof obligation), since Rattle itself was not run.
const h = (tag: string, attrs: Record<string, string> = {}, text = '') => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text) e.textContent = text;
  return e;
};

const PAYLOAD = 'HAT';
const NEXT = 'user=alice;pass=hunter2;session=9f2c41'; // sample data that happens to sit next in memory
const MEMORY = PAYLOAD + NEXT;
const ARRIVED = 1 + 2 + PAYLOAD.length;               // 6 bytes really arrived
const MAX = MEMORY.length;

export function heartbeatLab(root: HTMLElement) {
  root.classList.add('lab', 'lab-heartbeat');
  root.setAttribute('data-pagefind-ignore', '');
  root.innerHTML = '';
  const bar = h('div', { class: 'lab-bar' });
  bar.append(h('span', { class: 'lab-dots', 'aria-hidden': 'true' }), h('span', { class: 'lab-file' }, 'heartbeat.sim'), h('span', { class: 'lab-tag' }, 'runs in your browser'));

  let claimed = 40;
  const knob = h('div', { class: 'lab-seg' });
  const val = h('span', { class: 'hb-val', 'aria-live': 'polite' });
  const minus = h('button', { type: 'button', 'aria-label': 'claim fewer bytes' }, '−');
  const plus = h('button', { type: 'button', 'aria-label': 'claim more bytes' }, '+');
  const honest = h('button', { type: 'button' }, 'honest (3)');
  const greedy = h('button', { type: 'button' }, 'greedy (41)');
  minus.onclick = () => { claimed = Math.max(0, claimed - 1); draw(); };
  plus.onclick = () => { claimed = Math.min(MAX, claimed + 1); draw(); };
  honest.onclick = () => { claimed = 3; draw(); };
  greedy.onclick = () => { claimed = MAX; draw(); };
  knob.append(h('span', { class: 'lab-seg-l' }, 'claimed'), minus, val, plus, honest, greedy);

  const reqL = h('div', { class: 'hb-cap' }, 'what arrives: type, length, payload (6 bytes)');
  const req = h('div', { class: 'hb-bytes' });
  const memL = h('div', { class: 'hb-cap' }, 'server memory from the payload on (sample data)');
  const mem = h('div', { class: 'hb-bytes' });
  const lanes = h('div', { class: 'hb-lanes' });
  root.append(bar, knob, reqL, req, memL, mem, lanes);

  const cell = (t: string, cls: string) => h('span', { class: `hb-b ${cls}` }, t);
  function draw() {
    val.textContent = String(claimed);
    req.replaceChildren(cell('1', 'hdr'), cell(String(claimed), 'hdr wide'), ...[...PAYLOAD].map((c) => cell(c, 'pay')));
    mem.replaceChildren(...[...MEMORY].map((c, i) => cell(c, i < PAYLOAD.length ? 'pay' : i < claimed ? 'leak' : 'idle')));
    const fits = 1 + 2 + claimed <= ARRIVED;
    const reply = MEMORY.slice(0, claimed);
    const rows: [string, string, string, string][] = [
      ['C, 2012', fits ? 'ok' : 'bad', fits ? reply : reply, fits ? '' : `-X- ${claimed - PAYLOAD.length} bytes nobody sent`],
      ['C, 2014 fix', fits ? 'ok' : 'calm', fits ? reply : '(dropped)', fits ? '' : `1 + 2 + ${claimed} > ${ARRIVED}, so return 0`],
      ['Rust slice', fits ? 'ok' : 'warn', fits ? reply : 'panic', fits ? '' : `range end index ${3 + claimed} out of range for slice of length ${ARRIVED}`],
      ['Rattle', fits ? 'ok' : 'calm', fits ? reply : 'no program', fits ? 'built after a proof that the range fits' : `build fails: nothing proves 3 + payload ≤ ${ARRIVED}`],
    ];
    lanes.replaceChildren(...rows.map(([name, k, out, note]) => {
      const r = h('div', { class: `hb-lane ${k}` });
      r.append(h('span', { class: 'hb-name' }, name), h('span', { class: 'hb-out' }, out), h('span', { class: 'hb-note' }, note));
      return r;
    }));
  }
  draw();
}
