// Widget Socle pour Scriptable. Le script doit s'appeler « Socle ».
const fm = FileManager.local()
const path = fm.joinPath(fm.documentsDirectory(), 'socle-widget.json')

if (config.runsInApp) {
  try {
    const d = JSON.parse(Pasteboard.paste())
    if (d && d.socle === 1) { fm.writeString(path, JSON.stringify(d)); Pasteboard.copy('') }
  } catch (e) {}
}

const data = fm.fileExists(path) ? JSON.parse(fm.readString(path)) : null

const C = {
  bg: Color.dynamic(new Color('#FFFFFF'), new Color('#17191E')),
  ink: Color.dynamic(new Color('#15171C'), new Color('#F4F4F2')),
  muted: Color.dynamic(new Color('#6B6F78'), new Color('#9A9EA8')),
  line: Color.dynamic(new Color('#E8E8E5'), new Color('#2B2E36')),
  accent: new Color('#C9A15A'), good: new Color('#2E9E6B'), bad: new Color('#E0524D')
}
const euro = (n, cents) => {
  const v = cents && Math.round(n * 100) % 100 ? Math.abs(n).toFixed(2).replace('.', ',') : String(Math.round(Math.abs(n)))
  return (n < 0 && Number(v.replace(',', '.')) ? '−' : '') + v.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' €'
}
const pad = n => String(n).padStart(2, '0')
const now = new Date()
const month = now.getFullYear() + '-' + pad(now.getMonth() + 1)

function text(stack, s, size, color, bold) {
  const t = stack.addText(s)
  t.font = bold ? Font.boldSystemFont(size) : Font.systemFont(size)
  t.textColor = color
  t.lineLimit = 1
  return t
}
function row(w, left, right, rightColor) {
  const r = w.addStack()
  r.centerAlignContent()
  text(r, left, 13, C.ink)
  r.addSpacer()
  text(r, right, 13, rightColor || C.ink, true)
  w.addSpacer(3)
}
function title(w, s) {
  w.addSpacer(6)
  text(w, s.toUpperCase(), 10, C.muted, true)
  w.addSpacer(4)
}
function bar(w, ratio, color) {
  const W = 320, H = 4
  const c = new DrawContext()
  c.size = new Size(W, H)
  c.opaque = false
  c.respectScreenScale = true
  const fill = (width, col) => {
    const p = new Path()
    p.addRoundedRect(new Rect(0, 0, width, H), 2, 2)
    c.addPath(p); c.setFillColor(col); c.fillPath()
  }
  fill(W, new Color('#888888', 0.25))
  if (ratio > 0) fill(Math.max(H, W * Math.min(1, ratio)), color)
  const img = w.addImage(c.getImage())
  img.imageSize = new Size(W, H)
  w.addSpacer(4)
}
function nextDue(jour) {
  const last = (y, m) => new Date(y, m + 1, 0).getDate()
  let y = now.getFullYear(), m = now.getMonth()
  if (Math.min(jour, last(y, m)) <= now.getDate()) { m++; if (m > 11) { m = 0; y++ } }
  return new Date(y, m, Math.min(jour, last(y, m)))
}

const w = new ListWidget()
w.backgroundColor = C.bg
w.setPadding(14, 16, 14, 16)

if (!data) {
  text(w, 'Socle', 18, C.accent, true)
  w.addSpacer(6)
  const t = text(w, 'Dans Socle, touche « Mettre à jour le widget ».', 13, C.muted)
  t.lineLimit = 3
} else {
  const same = data.mois === month
  const head = w.addStack()
  text(head, 'Dépensé ce mois', 12, C.muted)
  head.addSpacer()
  text(head, 'Socle · ' + data.maj, 10, C.muted)
  text(w, euro(same ? data.total : 0), 30, C.ink, true)

  if (data.env.length) {
    title(w, 'Reste par enveloppe')
    data.env.slice(0, 4).forEach(e => {
      const spent = same ? e.depense : 0, left = e.plafond - spent
      row(w, e.nom, euro(left), left < 0 ? C.bad : C.ink)
      bar(w, spent / e.plafond, left < 0 ? C.bad : C.good)
    })
  }
  if (data.dep.length) {
    title(w, 'Dernières dépenses')
    data.dep.slice(0, 3).forEach(d => row(w, d.date + '  ' + d.nom, '−' + euro(d.montant)))
  }
  const next = data.fixes.map(f => ({ f, d: nextDue(f.jour) })).sort((a, b) => a.d - b.d).slice(0, 2)
  if (next.length) {
    title(w, 'Prochains prélèvements')
    next.forEach(x => row(w, pad(x.d.getDate()) + '/' + pad(x.d.getMonth() + 1) + '  ' + x.f.nom, '−' + euro(x.f.montant, true), C.accent))
  }
}
w.addSpacer()

if (config.runsInWidget) Script.setWidget(w)
else await w.presentLarge()
Script.complete()
