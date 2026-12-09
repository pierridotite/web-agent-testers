// Functions that run inside the page under test (passed to page.evaluate). Plain JavaScript,
// no import and no closure: Playwright sends each one as source text.

/**
 * The elements a person can see on the screen now, numbered in page order: controls they can
 * use and text they can read. Covered or off-screen elements are left out. The numbered
 * elements are kept in window.__wat so that a command can name one by its number.
 */
export function listElements() {
  const CONTROL =
    'a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[role=link],[role=checkbox],' +
    '[role=radio],[role=tab],[role=switch],[role=menuitem],[role=option],[role=combobox],[role=slider],[contenteditable=""],[contenteditable=true]';
  const TEXT = 'h1,h2,h3,h4,h5,h6,p,li,td,th,dt,dd,figcaption,blockquote,legend,label,img[alt],[role=alert],[role=status]';
  const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
  const roleOf = (el) => {
    const explicit = el.getAttribute('role');
    if (explicit) return explicit.split(/\s+/)[0];
    const tag = el.tagName;
    const type = (el.getAttribute('type') || 'text').toLowerCase();
    if (tag === 'A') return 'link';
    if (tag === 'BUTTON') return 'button';
    if (tag === 'SELECT') return el.multiple || el.size > 1 ? 'listbox' : 'combobox';
    if (tag === 'TEXTAREA') return 'textbox';
    if (/^H[1-6]$/.test(tag)) return 'heading';
    if (tag === 'IMG') return 'img';
    if (tag === 'INPUT') {
      if (/^(button|submit|reset|image)$/.test(type)) return 'button';
      if (type === 'checkbox') return 'checkbox';
      if (type === 'radio') return 'radio';
      if (type === 'range') return 'slider';
      if (type === 'number') return 'spinbutton';
      if (type === 'search') return 'searchbox';
      if (/^(text|email|tel|url|password)$/.test(type)) return type === 'password' ? '' : 'textbox';
    }
    return '';
  };
  const labelOf = (el) => (el.labels && el.labels.length ? clean(el.labels[0].innerText) : '');
  const nameOf = (el) => {
    const by = el.getAttribute('aria-labelledby');
    if (by) {
      const t = clean(by.split(/\s+/).map((id) => document.getElementById(id)).filter(Boolean).map((n) => n.textContent).join(' '));
      if (t) return t;
    }
    const own = clean(el.getAttribute('aria-label') || el.getAttribute('alt'));
    if (own) return own;
    if (el.tagName === 'INPUT' && /^(button|submit|reset)$/.test(el.type)) return clean(el.value) || (el.type === 'submit' ? 'Submit' : '');
    const label = labelOf(el);
    if (label) return label;
    if (!/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) {
      const t = clean(el.innerText);
      if (t) return t;
    }
    return clean(el.getAttribute('title') || el.getAttribute('placeholder'));
  };
  const onScreen = (el) => {
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    if (r.width < 2 || r.height < 2 || cx < 0 || cy < 0 || cx > innerWidth || cy > innerHeight) return null;
    const s = getComputedStyle(el);
    if (s.visibility === 'hidden' || Number(s.opacity) === 0) return null;
    const top = document.elementFromPoint(cx, cy);
    if (!top) return null;
    if (top === el || el.contains(top) || (el.labels && Array.from(el.labels).some((l) => l.contains(top)))) return r;
    return null;
  };
  const valueOf = (el) => {
    if (/^(checkbox|radio)$/.test(el.type || '')) return el.checked ? 'checked' : 'not checked';
    if (el.tagName === 'SELECT') return clean(el.selectedOptions[0] && el.selectedOptions[0].text);
    if (el.type === 'password') return el.value ? '(hidden)' : '';
    if (/^(INPUT|TEXTAREA)$/.test(el.tagName)) return clean(el.value);
    return '';
  };
  const kept = [];
  const out = [];
  for (const el of document.querySelectorAll(CONTROL + ',' + TEXT)) {
    const control = el.matches(CONTROL);
    if (!control && el.parentElement && el.parentElement.closest(CONTROL)) continue; // text inside a control
    if (!control && el.querySelector(CONTROL) && clean(el.innerText).length > 120) continue; // a big block of controls
    const r = onScreen(el);
    if (!r) continue;
    const name = nameOf(el);
    if (!control && !name) continue;
    const field = /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) || el.isContentEditable;
    kept.push(el);
    out.push({
      n: kept.length,
      kind: control ? (field ? 'field' : 'control') : 'text',
      role: roleOf(el),
      name: name.slice(0, 120),
      label: labelOf(el).slice(0, 120),
      placeholder: clean(el.getAttribute('placeholder')).slice(0, 120),
      testId: el.getAttribute('data-testid') || '',
      text: clean(el.innerText).slice(0, 120),
      value: valueOf(el).slice(0, 80),
      options: el.tagName === 'SELECT' ? Array.from(el.options).map((o) => clean(o.text)).slice(0, 30) : undefined,
      focused: el === document.activeElement,
      small: control && (r.width < 24 || r.height < 24),
      placeholderOnly: field && !labelOf(el) && !el.getAttribute('aria-label') && !el.getAttribute('aria-labelledby') && !!el.getAttribute('placeholder'),
      x: Math.round(r.left),
      y: Math.round(r.top),
      w: Math.round(r.width),
      h: Math.round(r.height),
    });
  }
  window.__wat = kept;
  window.__watInfo = out;
  const doc = document.scrollingElement || document.documentElement;
  return {
    elements: out,
    scroll: Math.round(doc.scrollTop),
    max: Math.max(0, Math.round(doc.scrollHeight - innerHeight)),
    sideways: doc.scrollWidth > innerWidth + 1,
    w: innerWidth,
    h: innerHeight,
  };
}

/** The element numbered n by the last listElements, if it is still in the page. */
export function elementNumber(n) {
  const el = (window.__wat || [])[n - 1];
  return el && el.isConnected ? el : null;
}
