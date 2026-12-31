// Tiny page builder: h() makes elements, children() updates the page in place so a tap survives other changes.
function listen(e, type) {
  if (e._types?.has(type)) return;
  (e._types ??= new Set()).add(type);
  e.addEventListener(type, (ev) => {
    e._on?.[type]?.(ev);
  });
}
// Update the page in place. A button keeps its element while its label is the
// same, so a tap survives anything else changing on the table meanwhile.
function keyed(parent) {
  const n = {};
  return [...parent.childNodes].map((c) => {
    const base = c._k ?? c.id ?? '';
    const name = base !== '' ? `${c.nodeName}:${base}` : c.nodeName === 'BUTTON' ? `BUTTON=${c.textContent}` : c.nodeName;
    n[name] = (n[name] ?? 0) + 1; return [`${name}#${n[name]}`, c];
  });
}
function morph(old, next) {
  if (old.nodeType === 3) { if (old.data !== next.data) old.data = next.data; return; }
  for (const a of [...old.attributes]) if (!next.hasAttribute(a.name) && !(a.name === 'style' && old.classList.contains('pie'))) old.removeAttribute(a.name);
  const pie = old.classList.contains('pie') && next.classList.contains('pie');
  for (const a of next.attributes) if (!pie && old.getAttribute(a.name) !== a.value) old.setAttribute(a.name, a.value);
  old._on = next._on; for (const type of Object.keys(next._on ?? {})) listen(old, type);
  if (pie) return;
  if (old.nodeName === 'INPUT') { if (old.type === 'checkbox') old.checked = next.checked; return; }
  children(old, next);
  if (old.nodeName === 'SELECT' && old.value !== next.value) old.value = next.value;
}
export function children(old, next) {
  const have = new Map(keyed(old)); const want = keyed(next); let at = old.firstChild;
  for (const [k, n] of want) {
    let o = have.get(k);
    if (o && o._keep === n._keep) { have.delete(k); if (!o._keep) morph(o, n); }
    else o = n;
    if (o === at) at = at.nextSibling; else old.insertBefore(o, at);
  }
  for (const o of have.values()) o.remove();
}
export function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'k') e._k = v;
    else if (k.startsWith('on')) { (e._on ??= {})[k.slice(2)] = v; listen(e, k.slice(2)); }
    else if (k === 'style') for (const [p, x] of Object.entries(v)) e.style.setProperty(p, x);
    else if (k === 'value' || k === 'checked' || k === 'disabled') { e[k] = v; if (k !== 'value') e.setAttribute(k, ''); }
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat(9).filter((x) => x != null && x !== false));
  return e;
}
