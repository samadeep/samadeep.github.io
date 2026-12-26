// <div data-lab="netmove" data-mode="delete"></div> -> TCP's pseudo header on a switch: leave the Wi-Fi with it, then without it
// <div data-lab="netmove" data-mode="name"></div>   -> what the server finds you by: address, ID, or ID plus proof; then a stranger tries
//
// Every outcome is one that a real run printed (public/labs/tcp-connection-ip-address-change/): delete.sh for the
// first mode and the "address" row, id.sh and id.sh --proof for the other two.
const h = (tag: string, attrs: Record<string, string> = {}, text = '') => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text) e.textContent = text;
  return e;
};

type Place = 'wifi' | '5g' | 'stranger';
type Out = { tone: 'ok' | 'bad' | 'mute'; head: string; why: string; reply: string; reads: Place | null; row: string };
const IP: Record<Place, string> = { wifi: '10.0.1.2', '5g': '10.0.2.2', stranger: '10.0.3.3' };
const PORT = ':42000';

export function netmoveLab(root: HTMLElement) {
  const naming = root.dataset.mode === 'name';
  root.classList.add('lab', 'lab-netmove');
  root.setAttribute('data-pagefind-ignore', '');
  root.innerHTML = '';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const bar = h('div', { class: 'lab-bar' });
  bar.append(h('span', { class: 'lab-dots', 'aria-hidden': 'true' }), h('span', { class: 'lab-file' }, naming ? 'name.sim' : 'blunder.sim'), h('span', { class: 'lab-tag' }, 'runs in your browser'));

  let at: Place = 'wifi', from: Place = 'wifi', rule = naming ? 'address' : 'in', timer = 0;

  const seg = h('div', { class: 'lab-seg', role: 'radiogroup', 'aria-label': naming ? 'What the server finds your connection by' : 'The pseudo header' });
  seg.append(h('span', { class: 'lab-seg-l' }, naming ? 'Server finds you by' : 'Pseudo header'));
  const opts: [string, string][] = naming ? [['address', 'address'], ['id', 'ID'], ['proof', 'ID + proof']] : [['in', 'in TCP'], ['out', 'deleted']];
  for (const [v, label] of opts) {
    const b = h('button', { type: 'button', role: 'radio', 'aria-checked': String(v === rule) }, label);
    b.onclick = () => { rule = v; seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-checked', String(x === b))); if (naming) { at = 'wifi'; } from = at; send(); };
    seg.append(b);
  }

  const stage = h('div', { class: 'nm-stage' });
  const nets = h('div', { class: 'nm-nets' });
  const tile = {} as Record<Place, HTMLElement>;
  const names: [Place, string][] = [['wifi', 'Wi-Fi'], ['5g', '5G'], ...(naming ? [['stranger', 'stranger'] as [Place, string]] : [])];
  for (const [p, name] of names) {
    const t = h('div', { class: 'nm-net' });
    t.append(h('span', { class: 'nm-name' }, name), h('b', {}, IP[p]), h('span', { class: 'nm-who' }));
    tile[p] = t; nets.append(t);
  }
  const wire = h('div', { class: 'nm-wire', 'aria-hidden': 'true' });
  const dot = h('i', { class: 'nm-dot' }), reply = h('span', { class: 'nm-reply' });
  wire.append(dot, reply);
  const server = h('div', { class: 'nm-server' });
  const row = h('b');
  server.append(h('span', { class: 'nm-name' }, "server's table"), row, h('span', { class: 'nm-who' }, 'your connection'));
  stage.append(nets, wire, server);

  const say = h('div', { class: 'nm-say', 'aria-live': 'polite' });
  const head = h('b'), why = h('span'); say.append(head, why);
  const actions = h('div', { class: 'lab-actions' });
  const go = h('button', { type: 'button', class: 'lab-btn' });
  go.onclick = () => { at = at === 'wifi' ? '5g' : 'wifi'; from = at; send(); };
  actions.append(go);
  if (naming) {
    const thief = h('button', { type: 'button', class: 'lab-btn ghost' }, 'Let the stranger try');
    thief.onclick = () => { from = 'stranger'; send(); };
    actions.append(thief);
  }
  root.append(bar, seg, stage, say, actions);

  function outcome(): Out {
    const home = IP.wifi + PORT, src = IP[from];
    if (!naming) {
      if (from === 'wifi') return { tone: 'ok', head: 'Delivered.', why: `The server finds ${home} in its table.`, reply: 'ACK', reads: 'wifi', row: home };
      return rule === 'in'
        ? { tone: 'mute', head: 'Silence.', why: `The packet says ${src}, but its checksum was made for ${IP.wifi}. The server drops it and says nothing.`, reply: '', reads: null, row: home }
        : { tone: 'bad', head: 'Reset.', why: `Nothing checks the address now. The server looks up ${src + PORT}, finds no connection, and hangs up.`, reply: 'RST', reads: null, row: home };
    }
    if (rule === 'address') {
      if (from === 'wifi') return { tone: 'ok', head: 'Delivered.', why: 'Your address is in the table, so the stream comes to you.', reply: 'line 7', reads: 'wifi', row: home };
      return from === '5g'
        ? { tone: 'bad', head: 'Reset.', why: `No connection from ${src} in the table. You lose it by moving.`, reply: 'RST', reads: null, row: home }
        : { tone: 'ok', head: 'Reset, for the stranger.', why: `No connection from ${src} in the table, so it gets nothing.`, reply: 'RST', reads: at === 'wifi' ? 'wifi' : null, row: home };
    }
    const id = 'ID c0ffee00';
    if (from !== 'stranger') return { tone: 'ok', head: 'Delivered.', why: rule === 'id' ? `The ID is in the table, so the stream now goes to ${src}.` : `The ID is in the table and the signature fits, so the stream now goes to ${src}.`, reply: 'line 7', reads: from, row: id };
    return rule === 'id'
      ? { tone: 'bad', head: 'Stolen.', why: `The stranger overheard your ID and sent it once. The stream now goes to ${src}.`, reply: 'line 13', reads: 'stranger', row: id }
      : { tone: 'ok', head: 'Ignored.', why: 'Right ID, no valid signature. The stream stays with you.', reply: '', reads: at, row: id };
  }

  function show() {
    const o = outcome();
    row.textContent = o.row;
    go.textContent = at === 'wifi' ? 'Leave the Wi-Fi' : 'Back to the Wi-Fi';
    for (const [p] of names) {
      const here = p === at, reads = o.reads === p;
      tile[p].className = `nm-net ${p === 'stranger' || here ? 'here' : ''} ${reads ? (p === 'stranger' ? 'theft' : 'reads') : ''}`;
      tile[p].querySelector('.nm-who')!.textContent = reads ? 'gets the stream' : p === 'stranger' ? 'gets nothing' : here ? 'your phone' : '';
    }
    server.className = `nm-server ${o.tone === 'ok' && from !== 'stranger' ? 'hit' : ''} ${o.head === 'Stolen.' ? 'theft' : ''}`;
    say.className = `nm-say ${o.tone}`;
    head.textContent = o.head; why.textContent = ` ${o.why}`;
    reply.textContent = o.reply ? `← ${o.reply}` : '-X-';
    reply.className = `nm-reply on ${o.reply && o.reply !== 'RST' && o.tone === 'ok' ? 'good' : 'lost'}`;
  }

  function send() {
    clearTimeout(timer);
    const y = names.findIndex(([p]) => p === from), n = names.length;
    wire.style.setProperty('--y', `${((y + 0.5) / n) * 100}%`);
    if (reduce) { show(); return; }
    go.textContent = at === 'wifi' ? 'Leave the Wi-Fi' : 'Back to the Wi-Fi';
    for (const [p] of names) { tile[p].className = `nm-net ${p === 'stranger' || p === at ? 'here' : ''}`; tile[p].querySelector('.nm-who')!.textContent = p === at ? 'your phone' : ''; }
    reply.className = 'nm-reply'; server.className = 'nm-server';
    dot.className = 'nm-dot'; void dot.offsetWidth; dot.className = 'nm-dot fly';
    timer = window.setTimeout(show, 600);
  }
  wire.style.setProperty('--y', `${(0.5 / names.length) * 100}%`);
  show();
}
