/* Conversion layouts, sized parametrically to each van and to the sleeper's height.
   Plan coordinates: x runs from the van's left wall to its right wall, y from the bulkhead to
   the rear doors, z up from the floor. All in mm, measured inside the lining.
   Every layout is written for a side door on the left (UK kerb side); app.js mirrors it. */
const DOOR_W = 1000;           // clear width kept free inside the sliding door
const SIT = 0.525;             // sitting height as a share of standing height

function bay(van, lining) {
  return { L: van.loadL - 2*lining, W: van.loadW - 2*lining, H: van.loadH - 2*lining };
}
const R = (kind, label, x, y, w, l, z0, z1) => ({ kind, label, x, y, w, l, z0, z1 });

const LAYOUTS = [
  { id:'boot', name:'Boot-box kit',
    blurb:'A box in the back holds a slide-out kitchen; the bed folds flat on top. Lifts out, so the van stays a van.',
    fixed:false, belts:'None added',
    build(b, p) {
      const len = Math.min(b.L, p.target), w = Math.min(1300, b.W), x = (b.W - w)/2, top = 400;
      const box = Math.min(900, b.L*0.5);
      return { bed:{ len, w, top, x, y:b.L-len, axis:'y' }, galley:600,
        night:[R('bed','Bed',x,b.L-len,w,len,top-120,top)],
        day:[R('bed','Folded bed, used as a seat',x,b.L-box,w,box*0.45,0,top),
             R('galley','Slide-out kitchen',x+w-600,b.L-box*0.55,600,box*0.55,0,top),
             R('store','Boxes',x,b.L-box*0.55,w-600,box*0.55,0,top)] };
    } },
  { id:'sofa', name:'Side sofa with pull-out bed',
    blurb:'A sofa along the driver’s side slides out to a double, with the kitchen behind the driver. The most open floor by day.',
    fixed:true, belts:'None added',
    build(b, p) {
      const gl = Math.max(450, Math.min(1100, b.L - p.target));
      const len = Math.min(p.target, b.L - gl), w = Math.min(1200, b.W), top = 450;
      const cw = Math.min(350, b.W - w), cy = Math.max(DOOR_W, gl);
      const store = cw >= 200 ? [R('store','Slim cupboard',0,cy,cw,b.L-cy,0,900)] : [];
      const g = R('galley','Kitchen',b.W-550,0,550,gl,0,900);
      const yb = gl;
      return { bed:{ len, w, top, x:b.W-w, y:yb, axis:'y' }, galley:gl,
        night:[R('bed','Bed',b.W-w,yb,w,len,top-120,top), g, ...store],
        day:[R('bed','Sofa',b.W-620,yb,620,len,0,top), g, ...store] };
    } },
  { id:'rnr', name:'Rear seat-bed with side kitchen',
    blurb:'The classic camper: a seat that folds into a bed, with units down the driver’s side. The one to pick if you need belted rear seats.',
    fixed:true, belts:'2, if you fit a tested seat frame',
    build(b, p) {
      const gd = 420, w = Math.min(1200, b.W - gd), len = Math.min(p.target, b.L), top = 480;
      const shelf = Math.min(650, b.L*0.3);
      const g = R('galley','Kitchen and cupboards',b.W-gd,0,gd,b.L,0,900);
      return { bed:{ len, w, top, x:0, y:b.L-len, axis:'y' }, galley:Math.min(b.L,2400),
        night:[R('bed','Bed',0,b.L-len,w,len,top-120,top), g],
        day:[R('bed','Seat for two',0,b.L-shelf-620,w,620,0,top),
             R('store','Boot shelf',0,b.L-shelf,w,shelf,0,top), g] };
    } },
  { id:'solo', name:'Fixed single with kitchen opposite',
    blurb:'A bed that stays made up, storage beneath, and a kitchen across the aisle. Simple to build, for one person.',
    fixed:true, belts:'None added',
    build(b, p) {
      const w = 750, len = Math.min(p.target, b.L), top = 500, gl = b.L - DOOR_W;
      const items = [R('bed','Bed, storage under',b.W-w,b.L-len,w,len,0,top),
                     R('galley','Kitchen',0,DOOR_W,420,gl,0,900)];
      if (b.L-len >= 250) items.push(R('store','Locker',b.W-w,0,w,b.L-len,0,900));
      return { bed:{ len, w, top, x:b.W-w, y:b.L-len, axis:'y' }, galley:gl, night:items, day:items };
    } },
  { id:'trans', name:'Crossways bed with bikes under',
    blurb:'A raised bed across the back with a garage below. Your height has to fit the van’s width, which is why it suits bigger vans.',
    fixed:true, belts:'None added',
    build(b) {
      const d = 1250, top = 780, gl = b.L - d;
      const items = [R('bed','Bed, garage under',0,b.L-d,b.W,d,top-120,top)];
      if (gl > 0) items.push(R('galley','Kitchen',b.W-550,0,550,gl,0,900));
      return { bed:{ len:b.W, w:d, top, x:0, y:b.L-d, axis:'x' }, galley:Math.max(0,gl), night:items, day:items };
    } },
];
const layoutById = id => LAYOUTS.find(l => l.id === id);

/* p: { height (mm), sleepers (1|2), lining (mm), pop (bool) } */
function evaluate(van, layout, p) {
  const b = bay(van, p.lining), target = Math.max(1800, p.height + 80);
  const plan = layout.build(b, { target });
  const { bed } = plan;
  const sitGap = b.H - bed.top, sitNeed = Math.round(SIT * p.height);
  const spare = bed.len - p.height;
  const length = spare >= 60 ? 'ok' : spare >= 0 ? 'tight' : 'no';
  const width = p.sleepers === 2
    ? (bed.w >= 1200 ? 'ok' : bed.w >= 1100 ? 'tight' : 'no')
    : (bed.w >= 700 ? 'ok' : 'tight');
  const sit = p.pop ? 'ok' : sitGap >= sitNeed ? 'ok' : sitGap >= sitNeed - 80 ? 'tight' : 'no';
  const area = plan.day.reduce((s, r) => s + r.w * r.l, 0);
  const floor = Math.max(0, b.W*b.L - area) / 1e6;
  const status = length === 'no' || width === 'no' ? 'no'
    : (length === 'tight' || width === 'tight' || sit === 'no') ? 'tight' : 'ok';
  const reason = length === 'no' ? `Bed ${cm(-spare)} short`
    : width === 'no' ? 'Too narrow for two'
    : length === 'tight' ? 'Only just long enough'
    : width === 'tight' ? 'Snug for two'
    : sit === 'no' ? 'No room to sit up' : 'Fits';
  return { b, plan, bed, sitGap, sitNeed, spare, length, width, sit, floor, status, reason, galley: plan.galley };
}
function cm(mm) { return `${Math.max(1, Math.round(mm/10))} cm`; }
if (typeof module !== 'undefined') module.exports = { LAYOUTS, layoutById, evaluate, bay };
