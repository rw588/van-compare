const DEFAULTS = { height:180, sleepers:2, lining:25, miles:8000, ppl:145, mode:'night', slot:2,
  designs:[{van:'berlingo-m',layout:'boot',pop:false},{van:'caddy-maxi',layout:'boot',pop:false},{van:'dispatch-m',layout:'sofa',pop:false}] };
const LIMITS = { height:[140,210], lining:[0,60], miles:[0,60000], ppl:[50,400] };
const KEY = 'van-compare';
const OLD = VANS.find(v => v.old);
const $ = s => document.querySelector(s);
const MARK = { ok:'✓', tight:'~', no:'✕' };
let state = load();

/* ---------- state: link first, then this browser's last visit ---------- */
function clean(s) {
  const d = structuredClone(DEFAULTS);
  if (!s || typeof s !== 'object') return d;
  for (const [k,[lo,hi]] of Object.entries(LIMITS)) { const n = Number(s[k]); if (s[k] != null && Number.isFinite(n)) d[k] = Math.min(hi, Math.max(lo, n)); }
  if (Number(s.sleepers) === 1) d.sleepers = 1;
  if (s.mode === 'day') d.mode = 'day';
  if ([0,1,2].includes(s.slot)) d.slot = s.slot;
  if (Array.isArray(s.designs)) s.designs.slice(0,3).forEach((x,i) => {
    if (x && vanById(x.van) && layoutById(x.layout)) d.designs[i] = { van:x.van, layout:x.layout, pop:!!x.pop };
  });
  return d;
}
function load() {
  const q = new URLSearchParams(location.hash.slice(1));
  if (q.has('d')) return clean({ height:q.get('h'), sleepers:q.get('s'), lining:q.get('l'), miles:q.get('m'), ppl:q.get('p'), mode:q.get('v'),
    designs:q.get('d').split(',').map(t => { const [van,layout,pop] = t.split('.'); return { van, layout, pop:pop==='1' }; }) });
  try { return clean(JSON.parse(localStorage.getItem(KEY))); } catch { return clean(null); }
}
function link() {
  const d = state.designs.map(x => `${x.van}.${x.layout}.${x.pop?1:0}`).join(',');
  return `${location.href.split('#')[0]}#d=${d}&h=${state.height}&s=${state.sleepers}&l=${state.lining}&m=${state.miles}&p=${state.ppl}&v=${state.mode}`;
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} }

const params = pop => ({ height:state.height*10, sleepers:state.sleepers, lining:state.lining, pop });
const m2 = mm => (mm/1000).toFixed(2) + ' m';
const gbp = n => '£' + Math.round(n).toLocaleString('en-GB');
const fuel = v => state.miles / mpgMid(v) * 4.54609 * state.ppl / 100;
const fill = { bed:'var(--bed)', galley:'var(--galley)', store:'var(--store)' };

/* ---------- drawings: every van shares the same viewBox, so scale is identical ---------- */
function planSVG(van, e) {
  const lhd = !!van.old, VW = 4100, VH = 5640, cx = 1080, top = 70;
  const left = cx - van.extW/2, bayTop = top + van.extL - 70 - van.loadL;
  const ix = left + (van.extW - e.b.W)/2, iy = bayTop + state.lining;
  const flip = r => lhd ? { ...r, x:e.b.W - r.x - r.w } : r;
  const items = e.plan[state.mode].map(flip);
  const body = (v, l) => { const w = v.extW, h = v.extL; return `M${l+w*.2} ${top}H${l+w*.8}Q${l+w} ${top+40} ${l+w} ${top+620}V${top+h-70}Q${l+w} ${top+h} ${l+w-70} ${top+h}H${l+70}Q${l} ${top+h} ${l} ${top+h-70}V${top+620}Q${l} ${top+40} ${l+w*.2} ${top}Z`; };
  let s = `<svg viewBox="0 0 ${VW} ${VH}" role="img" aria-label="${van.short} from above, ${state.mode} layout">`;
  s += `<path d="${body(van,left)}" fill="var(--sunk)" stroke="var(--metal)" stroke-width="26"/>`;
  // windscreen, seats and steering wheel
  const ws = top + Math.min(900, bayTop*.48), seatY = bayTop - 640;
  s += `<path d="M${left+150} ${ws+170}Q${cx} ${ws-110} ${left+van.extW-150} ${ws+170}L${left+200} ${ws+170}Z" fill="var(--glass)"/>`;
  for (const side of [-1,1]) s += `<rect x="${cx+side*400-235}" y="${seatY}" width="470" height="520" rx="90" fill="var(--metal)"/>`;
  s += `<circle cx="${cx+(lhd?-1:1)*400}" cy="${seatY-190}" r="165" fill="none" stroke="var(--ink)" stroke-width="42"/>`;
  // load bay
  s += `<rect x="${ix}" y="${iy}" width="${e.b.W}" height="${e.b.L}" fill="var(--surface)"/>`;
  const aw = (van.loadW - van.arch)/2, ay = top + van.foh + van.wb - 380;
  for (const x of [cx-van.loadW/2, cx+van.loadW/2-aw]) s += `<rect x="${x}" y="${ay}" width="${aw}" height="760" rx="50" fill="var(--metal)"/>`;
  // side door
  const dx = lhd ? left+van.extW : left;
  s += `<line x1="${dx}" x2="${dx}" y1="${bayTop+40}" y2="${bayTop+DOOR_W}" stroke="var(--accent)" stroke-width="70"/>`;
  for (const r of items) s += `<rect x="${ix+r.x+10}" y="${iy+r.y+10}" width="${Math.max(0,r.w-20)}" height="${Math.max(0,r.l-20)}" rx="36" fill="${fill[r.kind]}" fill-opacity=".82"/>`;
  if (state.mode === 'night') {
    const b = e.bed, bx = ix + (lhd ? e.b.W-b.x-b.w2(b) : b.x), n = state.sleepers, H = state.height*10;
    for (let i=0;i<n;i++) {
      const across = b.axis === 'x', lane = b.w/n, pw = Math.min(460, lane-60);
      const x0 = across ? bx + b.len/2 - H/2 : bx + lane*(i+.5), y0 = across ? iy+b.y+lane*(i+.5) : iy+b.y+b.len-Math.min(40,Math.max(0,b.len-H))-H;
      const g = across ? `translate(${x0} ${y0}) rotate(-90)` : `translate(${x0} ${y0})`;
      s += `<g transform="${g}" fill="var(--surface)" fill-opacity=".9"><circle cx="0" cy="130" r="115"/><path d="M${-pw/2} 440Q${-pw/2} 275 0 275T${pw/2} 440L${pw*.3} ${H-60}Q0 ${H} ${-pw*.3} ${H-60}Z"/></g>`;
    }
  }
  if (!van.old) s += `<path d="${body(OLD,cx-OLD.extW/2)}" fill="none" stroke="var(--ghost)" stroke-width="20" stroke-dasharray="70 55"/>`;
  // callouts on the right
  const T = 140, lx = 2300;
  const notes = [{ y:bayTop + 500, t:['Side door'], x:dx, door:true }, ...items.map(r => ({ y:iy+r.y+r.l/2, x:ix+r.x+r.w/2, t:wrap(r.label), k:r.kind }))].sort((a,b)=>a.y-b.y);
  let last = -1e9;
  for (const n of notes) { n.ly = Math.max(n.y, last); last = n.ly + n.t.length*T*1.15 + 110; }
  const over = last - 110 - (VH-250); if (over > 0) notes.forEach(n => n.ly -= over);
  for (const n of notes) {
    s += `<path d="M${n.x} ${n.y}L${lx-240} ${n.ly-45}H${lx-50}" fill="none" stroke="var(--ink)" stroke-width="12"/><circle cx="${n.x}" cy="${n.y}" r="32" fill="var(--ink)"/>`;
    n.t.forEach((t,i) => s += `<text x="${lx}" y="${n.ly+i*T*1.15}" font-size="${T}">${t}</text>`);
  }
  s += `<text x="${lx}" y="210" font-size="${T}">${lhd?'Left':'Right'}-hand drive</text>`;
  s += `<text x="${cx}" y="${top+van.extL+170}" font-size="${T}" text-anchor="middle">${m2(van.extL)} long</text>`;
  return s + '</svg>';
}
function wrap(t, n=19) { const out=['']; for (const w of t.split(' ')) { const c=out[out.length-1]; if (c && (c+' '+w).length>n) out.push(w); else out[out.length-1]=c?c+' '+w:w; } return out; }

function sideSVG(van, e, pop) {
  const VW = 5640, VH = 2720, g = 2560, x0 = 70, roof = g - van.extH, L = van.extL;
  const floor = roof + 45 + van.loadH, bayX = x0 + L - 70 - van.loadL;
  const ceil = roof + 45 + state.lining, base = floor - state.lining, ix = bayX + state.lining;
  const bonnet = g - 1080, cab = bayX - x0;
  let s = `<svg viewBox="0 0 ${VW} ${VH}" role="img" aria-label="${van.short} from the side with someone sitting on the bed">`;
  s += `<path d="M${x0} ${g-330}V${bonnet+120}Q${x0+20} ${bonnet} ${x0+cab*.42} ${bonnet-60}L${x0+cab*.8} ${roof+60}Q${x0+cab*.88} ${roof} ${bayX} ${roof}H${x0+L-120}Q${x0+L} ${roof} ${x0+L} ${roof+160}V${g-330}Q${x0+L} ${g-250} ${x0+L-80} ${g-250}H${x0+80}Q${x0} ${g-250} ${x0} ${g-330}Z" fill="var(--sunk)" stroke="var(--metal)" stroke-width="26"/>`;
  s += `<path d="M${x0+cab*.5} ${bonnet-60}L${x0+cab*.82} ${roof+130}H${bayX-110}V${bonnet-60}Z" fill="var(--glass)"/>`;
  s += `<rect x="${ix}" y="${ceil}" width="${e.b.L}" height="${base-ceil}" fill="var(--surface)"/>`;
  if (pop) s += `<path d="M${ix+120} ${roof}L${ix+120} ${roof-620}L${ix+Math.min(e.b.L-100,2000)} ${roof-60}V${roof}Z" fill="var(--glass)" stroke="var(--metal)" stroke-width="20"/>`;
  const items = [...e.plan[state.mode]].sort((a,b) => (a.kind==='bed') - (b.kind==='bed'));
  for (const r of items) s += `<rect x="${ix+r.y+8}" y="${base-r.z1}" width="${Math.max(0,r.l-16)}" height="${r.z1-r.z0}" rx="24" fill="${fill[r.kind]}" fill-opacity="${r.kind==='bed'?.9:.5}"/>`;
  for (const x of [van.foh, van.foh+van.wb]) s += `<circle cx="${x0+x}" cy="${g-320}" r="320" fill="var(--ink)"/><circle cx="${x0+x}" cy="${g-320}" r="170" fill="var(--metal)"/>`;
  // seated figure, to scale, on the bed
  const bedItem = e.plan[state.mode].find(r => r.kind==='bed');
  const px = ix + bedItem.y + Math.min(bedItem.l/2, 420), py = base - e.bed.top, sh = e.sitNeed;
  const col = e.sit==='no' ? 'var(--no)' : 'var(--person)';
  s += `<g fill="${col}"><circle cx="${px}" cy="${py-sh+115}" r="115"/><path d="M${px-130} ${py}V${py-sh+420}Q${px-120} ${py-sh+255} ${px} ${py-sh+255}T${px+130} ${py-sh+420}V${py}Z"/></g>`;
  if (!van.old) { const r2=g-OLD.extH; s += `<path d="M${x0} ${g-250}V${bonnet+60}L${x0+700} ${bonnet-60}L${x0+1330} ${r2}H${x0+OLD.extL}V${g-250}" fill="none" stroke="var(--ghost)" stroke-width="20" stroke-dasharray="70 55"/>`; }
  s += `<line x1="0" x2="${VW}" y1="${g}" y2="${g}" stroke="var(--metal)" stroke-width="16"/>`;
  return s + '</svg>';
}

/* ---------- design cards ---------- */
const word = { ok:'Fits', tight:'Tight', no:'Doesn’t fit' };
function diff(a, b, unit, dp=0) { const d = a-b; return Math.abs(d) < .5*10**-dp ? 'Same as old Berlingo' : `${d>0?'+':'−'}${Math.abs(d).toFixed(dp)}${unit} on old Berlingo`; }
function card(i) {
  const d = state.designs[i], van = vanById(d.van), lay = layoutById(d.layout), e = evaluate(van, lay, params(d.pop));
  e.bed.w2 = b => b.axis === 'x' ? b.len : b.w;
  const sit = d.pop ? ['ok','Roof up: plenty',''] : e.sit==='ok' ? ['ok','Sit upright',`${Math.round((e.sitGap-e.sitNeed)/10)} cm spare`]
    : e.sit==='tight' ? ['tight','Slouch a little',`${cm(e.sitNeed-e.sitGap)} short`] : ['no','Can’t sit up',`${cm(e.sitNeed-e.sitGap)} short`];
  const rows = [
    ['Bed', `${Math.round(e.bed.len/10)} × ${Math.round(e.bed.w/10)} cm`, e.spare>=0 ? `${Math.round(e.spare/10)} cm longer than you` : `${cm(-e.spare)} shorter than you`],
    ['Sitting on the bed', `<b class="t-${sit[0]}">${sit[1]}</b>`, sit[2]],
    ['Worktop length', e.galley ? `${Math.round(e.galley/10)} cm` : 'None', ''],
    ['Clear floor by day', `${e.floor.toFixed(1)} m²`, ''],
    ['Parked length', m2(van.extL), van.old ? '' : diff(van.extL/10, OLD.extL/10, ' cm')],
    ['Height', m2(van.extH), d.pop ? 'Pop-top adds to this' : van.extH >= 1950 ? 'Very tight under a 2 m barrier' : 'Clears a 2 m barrier'],
    ['Economy', `${van.est?'about ':''}${mpgMid(van).toFixed(0)} mpg`, van.mpg[0]!==van.mpg[1] ? `${van.mpg[0].toFixed(0)}–${van.mpg[1].toFixed(0)} by version` : ''],
    ['Diesel a year', gbp(fuel(van)), van.old ? '' : diff(fuel(van), fuel(OLD), '').replace(/([+−])(\d+)/, '$1£$2')],
    ['Belted rear seats', lay.belts, ''],
    ['Fixed furniture for DVLA', lay.fixed ? 'Yes' : 'No, it lifts out', ''],
  ];
  const opt = (list, sel, f) => list.map(o => `<option value="${o.id}"${o.id===sel?' selected':''}>${f(o)}</option>`).join('');
  const el = document.createElement('article');
  el.className = 'design'; el.setAttribute('aria-label', `Design ${'ABC'[i]}`);
  el.innerHTML = `<div class="sel">
      <label>Design ${'ABC'[i]}: van<select data-i="${i}" data-f="van">${opt(VANS, d.van, v => v.name + (v.old?', left-hand drive':''))}</select></label>
      <label>Layout<select data-i="${i}" data-f="layout">${opt(LAYOUTS, d.layout, l => l.name)}</select></label></div>
    <p class="blurb">${lay.blurb}</p>
    <label class="pop"><input type="checkbox" data-i="${i}" data-f="pop"${d.pop?' checked':''}> Add a pop-top roof</label>
    <div class="verdict ${e.status}">${MARK[e.status]} ${e.reason}</div>
    ${planSVG(van,e)}${sideSVG(van,e,d.pop)}
    <dl>${rows.map(([a,b,c]) => `<div><dt>${a}</dt><dd>${b}${c?`<small>${c}</small>`:''}</dd></div>`).join('')}</dl>`;
  return el;
}

/* ---------- grid ---------- */
function grid() {
  const vans = [...VANS].sort((a,b) => (!!b.old-!!a.old) || Math.round(mpgMid(b))-Math.round(mpgMid(a)) || a.extL-b.extL);
  const used = (v,l) => state.designs.map((d,i) => d.van===v&&d.layout===l ? 'ABC'[i] : '').join('');
  $('#grid').innerHTML = `<thead><tr><th scope="col">Van, thriftiest first</th>${LAYOUTS.map(l=>`<th scope="col">${l.name}</th>`).join('')}</tr></thead><tbody>` +
    vans.map(v => `<tr><th scope="row">${v.short}<small>${v.old?'Old van':(v.est?'about ':'')+mpgMid(v).toFixed(0)+' mpg'}</small></th>` + LAYOUTS.map(l => {
      const e = evaluate(v,l,params(false)); const u = used(v.id,l.id);
      return `<td><button type="button" class="${e.status}" data-v="${v.id}" data-l="${l.id}" aria-label="${v.short}, ${l.name}: ${e.reason}">${MARK[e.status]} ${e.reason}${u?`<span class="in" aria-label="In design ${u}">${u}</span>`:''}</button></td>`;
    }).join('') + '</tr>').join('') + '</tbody>';
  const fits = vans.filter(v=>!v.old).flatMap(v => LAYOUTS.map(l => ({ v, l, e:evaluate(v,l,params(false)) }))).filter(x => x.e.status==='ok');
  const best = fits[0];
  const fixed = fits.find(x => x.l.fixed);
  const n = v => v.name.replace(/ \(.*/, '');
  $('#pick').textContent = !best ? 'Nothing fits cleanly at these settings without a pop-top. Look for the tight ones, or thin the lining.'
    : `At ${state.height} cm, the thriftiest van that fits ${state.sleepers===1?'you':'two'} is the ${n(best.v)} with the ${best.l.name.toLowerCase()}.` +
      (fixed && fixed.v !== best.v ? ` For built-in furniture, it’s the ${n(fixed.v)} with the ${fixed.l.name.toLowerCase()}.` : '');
}

/* ---------- scatter ---------- */
const NUDGE = { 'berlingo-xl':[0,30,'middle'], 'caddy-maxi':[-16,6,'end'], 'connect-l2':[16,3,'start'], 'nv200':[-16,5,'end'], 'dispatch-m':[-16,5,'end'], 'vivaro-l1':[16,5,'start'],
  'trafic-sl':[-16,5,'end'], 'custom-l1':[16,5,'start'], 't61-swb':[0,28,'middle'], 'custom-l2':[-16,5,'end'], 't61-lwb':[0,28,'middle'] };
const NUDGE_SMALL = { 'berlingo-m':[-6,-16,'start'], 'vivaro-l1':[0,-15,'middle'] };
function chart() {
  const small = innerWidth < 700, W = small?400:1180, H = small?440:430, m = { l:48, r:small?24:90, t:34, b:52 };
  const X = v => m.l + (v-1700)/(3100-1700)*(W-m.l-m.r), Y = v => H-m.b - (v-34)/(54-34)*(H-m.t-m.b);
  let s = `<svg viewBox="0 0 ${W} ${H}" role="group" aria-label="Load length against fuel economy for each van. The same figures are in the table below.">`;
  for (const y of [35,40,45,50]) s += `<line x1="${m.l}" x2="${W-m.r}" y1="${Y(y)}" y2="${Y(y)}" stroke="var(--line)"/><text class="axis" x="${m.l-10}" y="${Y(y)+5}" text-anchor="end" font-size="14">${y}</text>`;
  for (const x of small?[1800,2400,3000]:[1800,2000,2200,2400,2600,2800,3000]) s += `<text class="axis" x="${X(x)}" y="${H-m.b+22}" text-anchor="middle" font-size="14">${(x/1000).toFixed(1)} m</text>`;
  s += `<text class="axis" x="${m.l-38}" y="18" font-size="14">mpg, combined</text><text class="axis" x="${W-m.r}" y="${H-6}" text-anchor="end" font-size="14">Load length at floor</text>`;
  for (const v of VANS) {
    const x = X(v.loadL), y = Y(mpgMid(v)), c = v.old?'var(--ghost)':'var(--bed)';
    const [dx,dy,a] = (small && NUDGE_SMALL[v.id]) || NUDGE[v.id] || [14,5,'start'];
    s += `<g tabindex="0" data-van="${v.id}" aria-label="${v.short}: ${m2(v.loadL)}, ${mpgMid(v).toFixed(0)} mpg"><circle class="hit" cx="${x}" cy="${y}" r="16" fill="transparent"/>
      <circle cx="${x}" cy="${y}" r="6.5" fill="${v.est?'var(--surface)':c}" stroke="${c}" stroke-width="3"/>${!small||['berlingo-m','caddy-maxi','dispatch-m','vivaro-l1','t61-lwb'].includes(v.id)?`<text x="${x+dx}" y="${y+dy}" text-anchor="${a}" font-size="14">${v.old?'Old Berlingo M':v.short}</text>`:''}</g>`;
  }
  $('#chart').innerHTML = s + '</svg>';
}
function tip(g) {
  const t = $('#tip'); if (!g) { t.hidden = true; return; }
  const v = vanById(g.dataset.van), r = g.querySelector('.hit').getBoundingClientRect();
  // sister vans share a spot on the chart, so name every van under the pointer
  const here = VANS.filter(o => Math.abs(o.loadL-v.loadL) < 10 && Math.abs(mpgMid(o)-mpgMid(v)) < .5);
  t.replaceChildren(...here.flatMap(o => [Object.assign(document.createElement('strong'),{textContent:`${mpgMid(o).toFixed(0)} mpg, ${m2(o.loadL)}`}), `${o.name}. ${o.mpgNote}.`]));
  t.hidden = false;
  t.style.left = Math.max(8, Math.min(innerWidth - t.offsetWidth - 8, r.left + r.width/2 - t.offsetWidth/2)) + 'px';
  t.style.top = (r.top - t.offsetHeight - 6 < 8 ? r.bottom + 6 : r.top - t.offsetHeight - 6) + 'px';
}

/* ---------- data table ---------- */
function data() {
  const cols = ['Length','Width','Height','Load length','Load width','Between arches','Load height','mpg'];
  $('#data').innerHTML = `<thead><tr><th scope="col">Van</th>${cols.map(c=>`<th scope="col" class="num">${c}</th>`).join('')}<th scope="col">Where the mpg comes from</th><th scope="col">Same van, other badges</th></tr></thead><tbody>` +
    VANS.map(v => `<tr><th scope="row"><a href="${v.src}">${v.short}</a></th>${[v.extL,v.extW,v.extH,v.loadL,v.loadW,v.arch,v.loadH].map(n=>`<td class="num">${n.toLocaleString('en-GB')}</td>`).join('')}<td class="num">${v.est?'~':''}${mpgMid(v).toFixed(0)}</td><td class="wide">${v.mpgNote}</td><td class="wide">${v.twins}</td></tr>`).join('') + '</tbody>';
}

/* ---------- wiring ---------- */
function render() {
  const b = $('#bench'), sx = b.scrollLeft, gs = $('#grid').parentElement.scrollLeft;
  b.replaceChildren(card(0), card(1), card(2)); b.scrollLeft = sx;
  grid(); $('#grid').parentElement.scrollLeft = gs;
  document.querySelectorAll('[data-mode]').forEach(x => x.setAttribute('aria-pressed', x.dataset.mode===state.mode));
  document.querySelectorAll('[data-slot]').forEach(x => x.setAttribute('aria-pressed', +x.dataset.slot===state.slot));
  // once a shared link has been edited, drop it so a reload keeps the edits
  if (location.hash && link() !== location.href) history.replaceState(null,'',location.pathname);
  save();
}
function fillForm() { for (const k of ['height','sleepers','lining','miles','ppl']) $('#'+k).value = state[k]; }
$('#settings').addEventListener('input', ev => {
  const k = ev.target.id, n = Number(ev.target.value);
  if (k === 'sleepers') state.sleepers = n;
  else { const [lo,hi] = LIMITS[k]; if (ev.target.value === '' || !(n >= lo && n <= hi)) return; state[k] = n; }
  render();
});
$('#settings').addEventListener('change', ev => { if (LIMITS[ev.target.id]) { fillForm(); } });
$('#bench').addEventListener('change', ev => {
  const { i, f } = ev.target.dataset; if (!f) return;
  state.designs[i][f] = f==='pop' ? ev.target.checked : ev.target.value;
  render(); document.querySelector(`[data-i="${i}"][data-f="${f}"]`).focus({ preventScroll:true });
});
document.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return;
  if (b.dataset.mode) { state.mode = b.dataset.mode; render(); }
  else if (b.dataset.slot) { state.slot = +b.dataset.slot; render(); }
  else if (b.dataset.v) {
    state.designs[state.slot] = { van:b.dataset.v, layout:b.dataset.l, pop:false }; render();
    document.querySelector(`[data-v="${b.dataset.v}"][data-l="${b.dataset.l}"]`).focus({ preventScroll:true });
  }
});
$('#share').addEventListener('click', async ev => {
  const b = ev.currentTarget, was = 'Copy link to this comparison';
  try { await navigator.clipboard.writeText(link()); b.textContent = 'Link copied'; }
  catch { history.replaceState(null,'',link()); b.textContent = 'Link is in the address bar'; }
  setTimeout(() => b.textContent = was, 2500);
});
$('#reset').addEventListener('click', () => { history.replaceState(null,'',location.pathname); state = clean(null); fillForm(); render(); });
const c = $('#chart');
for (const [on,off] of [['pointerover','pointerout'],['focusin','focusout']]) { c.addEventListener(on, ev => tip(ev.target.closest('g[data-van]'))); c.addEventListener(off, () => tip(null)); }
let wasSmall = innerWidth < 700;
addEventListener('resize', () => { if ((innerWidth<700)!==wasSmall) { wasSmall = !wasSmall; chart(); } });
addEventListener('hashchange', () => { state = load(); fillForm(); render(); });
fillForm(); render(); chart(); data();
