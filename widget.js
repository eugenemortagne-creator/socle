// Widget Socle pour Scriptable. Le script doit s'appeler « Socle ».
const fm = FileManager.local()
const path = fm.joinPath(fm.documentsDirectory(), 'socle-widget.json')

if (config.runsInApp) {
  try {
    const d = JSON.parse(Pasteboard.paste())
    if (d && d.socle === 1) { fm.writeString(path, JSON.stringify(d)); Pasteboard.copy('') }
  } catch (e) {}
}

let data = fm.fileExists(path) ? JSON.parse(fm.readString(path)) : null
function chacha(key, nonce, data){
  const le = (b,i) => (b[i] | b[i+1]<<8 | b[i+2]<<16 | b[i+3]<<24) >>> 0, rot = (v,n) => (v<<n | v>>>(32-n)) >>> 0;
  const st = [0x61707865,0x3320646e,0x79622d32,0x6b206574];
  for (let i=0;i<8;i++) st.push(le(key,i*4));
  st.push(1, le(nonce,0), le(nonce,4), le(nonce,8));
  const out = [];
  for (let o=0;o<data.length;o+=64){
    const x = st.slice();
    const qr = (a,b,c,d) => { x[a]=(x[a]+x[b])>>>0; x[d]=rot(x[d]^x[a],16); x[c]=(x[c]+x[d])>>>0; x[b]=rot(x[b]^x[c],12); x[a]=(x[a]+x[b])>>>0; x[d]=rot(x[d]^x[a],8); x[c]=(x[c]+x[d])>>>0; x[b]=rot(x[b]^x[c],7); };
    for (let i=0;i<10;i++){ qr(0,4,8,12); qr(1,5,9,13); qr(2,6,10,14); qr(3,7,11,15); qr(0,5,10,15); qr(1,6,11,12); qr(2,7,8,13); qr(3,4,9,14); }
    for (let i=0;i<64 && o+i<data.length;i++) out.push(data[o+i] ^ (((x[i>>2]+st[i>>2])>>>0) >>> (8*(i%4)) & 255));
    st[12]++;
  }
  return out;
}
// Mise à jour automatique : récupère la copie chiffrée envoyée par Socle
if (data && data.sync) {
  try {
    const req = new Request('https://api.github.com/gists/' + data.sync.gist)
    req.timeoutInterval = 8
    const txt = (await req.loadJSON()).files['socle.txt'].content
    const raw = Data.fromBase64String(txt).getBytes()
    const clear = chacha(Data.fromBase64String(data.sync.key).getBytes(), raw.slice(0, 12), raw.slice(12))
    const d = JSON.parse(decodeURIComponent(clear.map(b => '%' + (b < 16 ? '0' : '') + b.toString(16)).join('')))
    if (d.socle === 1) { d.sync = data.sync; data = d; fm.writeString(path, JSON.stringify(d)) }
  } catch (e) {}
}

const C = {
  ink: new Color('#F6F1E7'), muted: new Color('#9C968A'), gold: new Color('#D9B56B'),
  good: new Color('#4FBF8B'), bad: new Color('#F0706A'), track: new Color('#FFFFFF', 0.11)
}
const euro = (n, cents) => {
  const v = cents && Math.round(n * 100) % 100 ? Math.abs(n).toFixed(2).replace('.', ',') : String(Math.round(Math.abs(n)))
  return (n < 0 && Number(v.replace(',', '.')) ? '−' : '') + v.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' €'
}
const pad = n => String(n).padStart(2, '0')
const now = new Date()
const month = now.getFullYear() + '-' + pad(now.getMonth() + 1)

function text(stack, s, size, color, weight) {
  const t = stack.addText(s)
  t.font = Font[(weight || 'medium') + 'RoundedSystemFont'](size)
  t.textColor = color
  t.lineLimit = 1
  t.minimumScaleFactor = 0.7
  return t
}
function column(stack, width) {
  const c = stack.addStack()
  c.layoutVertically()
  c.size = new Size(width, 0)
  return c
}
function line(stack, left, right, color, rightColor, size) {
  const r = stack.addStack()
  r.centerAlignContent()
  text(r, left, size, color)
  r.addSpacer()
  text(r, right, size, rightColor, 'bold')
}
function bar(stack, width, ratio, color, H = 5) {
  const c = new DrawContext()
  c.size = new Size(width, H)
  c.opaque = false
  c.respectScreenScale = true
  const fill = (w, col) => {
    const p = new Path()
    p.addRoundedRect(new Rect(0, 0, w, H), H / 2, H / 2)
    c.addPath(p); c.setFillColor(col); c.fillPath()
  }
  fill(width, C.track)
  if (ratio > 0) fill(Math.max(H, width * Math.min(1, ratio)), color)
  stack.addImage(c.getImage()).imageSize = new Size(width, H)
}
function nextDue(jour) {
  const last = (y, m) => new Date(y, m + 1, 0).getDate()
  let y = now.getFullYear(), m = now.getMonth()
  if (Math.min(jour, last(y, m)) <= now.getDate()) { m++; if (m > 11) { m = 0; y++ } }
  return new Date(y, m, Math.min(jour, last(y, m)))
}

const MOIS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre']
const w = new ListWidget()
w.refreshAfterDate = new Date(Date.now() + 5 * 60 * 1000)
const g = new LinearGradient()
g.colors = [new Color('#2A2418'), new Color('#121316')]
g.locations = [0, 1]
g.startPoint = new Point(0, 0)
g.endPoint = new Point(0.8, 1)
w.backgroundGradient = g
w.setPadding(14, 16, 12, 16)

if (!data) {
  text(w, 'Socle', 18, C.gold, 'bold')
  w.addSpacer(6)
  text(w, 'Dans Socle, touche « Mettre à jour le widget ».', 13, C.muted).lineLimit = 3
} else {
  const same = data.mois === month
  const top = w.addStack()
  top.topAlignContent()

  const l = column(top, 114)
  text(l, MOIS[now.getMonth()].toUpperCase(), 10, C.gold, 'bold')
  l.addSpacer(2)
  text(l, euro(same ? data.total : 0), 32, C.ink, 'bold')
  text(l, 'dépensé', 12, C.muted)
  l.addSpacer(5)
  text(l, 'maj ' + data.maj, 9, C.muted)

  top.addSpacer(14)

  const r = column(top, 200)
  data.env.slice(0, 3).forEach((e, i) => {
    const spent = same ? e.depense : 0, left = e.plafond - spent
    if (i) r.addSpacer(5)
    line(r, e.nom, euro(left), C.ink, left < 0 ? C.bad : C.gold, 12)
    r.addSpacer(3)
    bar(r, 200, spent / e.plafond, left < 0 ? C.bad : left < e.plafond * 0.15 ? C.gold : C.good)
  })

  w.addSpacer()
  bar(w, 328, 0, C.track, 1)
  w.addSpacer(7)
  const last = data.dep[0]
  if (last) line(w, 'Dernière · ' + last.nom, '−' + euro(last.montant), C.muted, C.ink, 12)
  const next = data.fixes.map(f => ({ f, d: nextDue(f.jour) })).sort((a, b) => a.d - b.d)[0]
  if (next) {
    w.addSpacer(3)
    line(w, pad(next.d.getDate()) + '/' + pad(next.d.getMonth() + 1) + ' · ' + next.f.nom, '−' + euro(next.f.montant, true), C.muted, C.gold, 12)
  }
}
if (config.runsInWidget) Script.setWidget(w)
else await w.presentMedium()
Script.complete()
