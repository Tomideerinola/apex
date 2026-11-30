(() => {
    'use strict';
    const D = JSON.parse(document.getElementById('adData').textContent);
    const CSRF = document.querySelector('meta[name="csrf"]').content;
    const $  = (s, r = document) => r.querySelector(s);
    const $$ = (s, r = document) => [...r.querySelectorAll(s)];
    const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
    const data = {
      quote:   new Map(D.quotes.map(r => [r.id, r])),
      message: new Map(D.messages.map(r => [r.id, r]))
    };
    const urlFor = (key, id) => D.urls[key].replace('/0/', '/' + id + '/');
  
    /* ---------- tiny DOM helpers ---------- */
    const h = (tag, cls, text) => {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (text != null) e.textContent = text;
      return e;
    };
    const ic = name => h('i', 'bi bi-' + name);
  
    /* ---------- toast + requests ---------- */
    const toastEl = $('#toast'); let tt;
    const toast = (msg, type) => {
      toastEl.textContent = msg;
      toastEl.className = 'ad-toast is-show ' + (type || '');
      clearTimeout(tt);
      tt = setTimeout(() => toastEl.classList.remove('is-show'), 2600);
    };
    async function post(url, body) {
      const r = await fetch(url, {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF },
        body: JSON.stringify(body || {})
      });
      if (r.status === 401) { location.href = D.loginUrl; throw new Error('Signed out'); }
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw new Error(j.error || 'Something went wrong. Please try again.');
      return j;
    }
  
    /* ---------- "2h ago" ---------- */
    const ago = iso => {
      const s = (Date.now() - new Date(iso)) / 1000;
      if (s < 60) return 'Just now';
      if (s < 3600) return Math.floor(s / 60) + 'm ago';
      if (s < 86400) return Math.floor(s / 3600) + 'h ago';
      if (s < 604800) return Math.floor(s / 86400) + 'd ago';
      return new Date(iso).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' });
    };
    const paintAgo = () => $$('[data-ago]').forEach(e => e.textContent = ago(e.dataset.ago));
    paintAgo(); setInterval(paintAgo, 60000);
  
    /* ---------- view switching (bottom nav) ---------- */
    const views = $$('.ad-view'), navs = $$('.ad-nav[data-nav]');
    function show(name) {
      if (!$('#view-' + name)) name = 'overview';
      views.forEach(v => v.classList.toggle('is-active', v.id === 'view-' + name));
      navs.forEach(n => n.classList.toggle('is-active', n.dataset.nav === name));
      closeDrawer();
      window.scrollTo({ top: 0 });
    }
    $$('[data-nav]').forEach(b => b.addEventListener('click', e => {
      e.preventDefault();
      history.replaceState(null, '', '#' + b.dataset.nav);
      show(b.dataset.nav);
    }));
    window.addEventListener('hashchange', () => show(location.hash.slice(1)));
    show(location.hash.slice(1) || 'overview');
  
    /* ---------- live counts ---------- */
    function refresh() {
      const n = (m, s) => [...data[m].values()].filter(r => r.status === s).length;
      const nq = n('quote', 'new'), nm = n('message', 'new');
      $$('[data-count="quotes"]').forEach(e => { e.textContent = nq; if (e.classList.contains('ad-badge')) e.hidden = !nq; });
      $$('[data-count="messages"]').forEach(e => { e.textContent = nm; if (e.classList.contains('ad-badge')) e.hidden = !nm; });
      $$('[data-total="quote"]').forEach(e => e.textContent = data.quote.size);
      $$('[data-total="message"]').forEach(e => e.textContent = data.message.size);
      const booked = $('#statBooked');
      if (booked) booked.textContent = [...data.quote.values()].filter(r => r.status === 'booked' || r.status === 'completed').length;
    }
  
    /* ---------- search + filter chips ---------- */
    function wireList(kind) {
      const list = $('#list-' + kind), search = $('#search-' + kind), empty = $('#empty-' + kind);
      const chips = $$('#chips-' + kind + ' button');
      let filter = 'all';
      const apply = () => {
        const q = search.value.trim().toLowerCase();
        let shown = 0;
        $$('.ad-item', list).forEach(el => {
          const r = data[kind].get(+el.dataset.id);
          const hay = [r.name, r.phone, r.email, r.service, r.location, r.subject, r.message].join(' ').toLowerCase();
          const ok = (filter === 'all' || r.status === filter) && (!q || hay.includes(q));
          el.hidden = !ok; if (ok) shown++;
        });
        empty.hidden = shown > 0;
      };
      search.addEventListener('input', apply);
      chips.forEach(c => c.addEventListener('click', () => {
        chips.forEach(x => x.classList.remove('is-active'));
        c.classList.add('is-active'); filter = c.dataset.f; apply();
      }));
      list._apply = apply;
    }
    wireList('quote'); wireList('message');
  
    /* ---------- drawer ---------- */
    const drawer = $('#drawer'), overlay = $('#overlay'), dHead = $('#dHead'), dBody = $('#dBody');
    let cur = null;
  
    function openDrawer(kind, id) {
      const r = data[kind].get(id); if (!r) return;
      cur = { kind, id };
      build(kind, r);
      drawer.classList.add('is-open'); overlay.classList.add('is-open');
      drawer.setAttribute('aria-hidden', 'false');
      document.body.classList.add('ad-lock');
      dBody.scrollTop = 0;
      if (kind === 'message' && r.status === 'new') setStatus('message', id, 'read', true);
    }
    function closeDrawer() {
      cur = null;
      drawer.classList.remove('is-open'); overlay.classList.remove('is-open');
      drawer.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('ad-lock');
    }
    overlay.addEventListener('click', closeDrawer);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeDrawer(); });
  
    const cell = (icon, label, value, full) => {
      const c = h('div', 'd-cell' + (full ? ' full' : ''));
      const s = h('small'); s.append(ic(icon), document.createTextNode(label));
      c.append(s, h('b', '', value || '—'));
      return c;
    };
    const actionLink = (icon, label, href) => {
      const a = h('a'); a.href = href; a.append(ic(icon), h('span', '', label)); return a;
    };
  
    function build(kind, r) {
      dHead.replaceChildren(); dBody.replaceChildren();
  
      /* header */
      const t = h('div', 't');
      t.append(h('h3', '', r.name), h('small', '', (kind === 'quote' ? 'Quote request' : 'Message') + ' · ' + r.when));
      const pill = h('span', 'ad-pill st-' + r.status, cap(r.status)); pill.id = 'dPill';
      const x = h('button', 'ad-x'); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.append(ic('x-lg'));
      x.addEventListener('click', closeDrawer);
      dHead.append(h('span', 'ad-av', r.initials), t, pill, x);
  
      /* quick actions */
      const acts = h('div', 'd-actions');
      if (kind === 'quote') {
        if (r.tel) { acts.append(actionLink('telephone-fill', 'Call', 'tel:' + r.tel), actionLink('chat-text-fill', 'Text', 'sms:' + r.tel)); }
        if (r.email) acts.append(actionLink('envelope-fill', 'Email', 'mailto:' + r.email));
      } else {
        if (r.email) acts.append(actionLink('reply-fill', 'Reply', 'mailto:' + r.email + '?subject=' + encodeURIComponent('Re: ' + r.subject)));
        if (r.tel) acts.append(actionLink('telephone-fill', 'Call', 'tel:' + r.tel));
      }
      if (acts.children.length) dBody.append(acts);
  
      /* details */
      const grid = h('div', 'd-grid');
      if (kind === 'quote') {
        grid.append(cell('telephone-fill', 'Phone', r.phone), cell('envelope-fill', 'Email', r.email),
                    cell('truck', 'Service', r.service, true), cell('geo-alt-fill', 'Location', r.location),
                    cell('calendar-event-fill', 'Preferred date', r.date));
      } else {
        grid.append(cell('envelope-fill', 'Email', r.email), cell('telephone-fill', 'Phone', r.phone),
                    cell('chat-left-text-fill', 'Subject', r.subject, true));
      }
      dBody.append(grid);
  
      /* message */
      if (r.message) { dBody.append(h('div', 'd-sec', kind === 'quote' ? 'Job details' : 'Message'), h('div', 'd-msg', r.message)); }
  
      /* photos */
      if (kind === 'quote' && r.photos.length) {
        dBody.append(h('div', 'd-sec', 'Photos (' + r.photos.length + ')'));
        const g = h('div', 'd-photos');
        r.photos.forEach(u => {
          const a = h('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener';
          const im = h('img'); im.src = u; im.loading = 'lazy'; im.alt = 'Customer photo';
          a.append(im); g.append(a);
        });
        dBody.append(g);
      }
  
      /* status */
      dBody.append(h('div', 'd-sec', 'Status'));
      const seg = h('div', 'ad-seg');
      D.statuses[kind].forEach(s => {
        const b = h('button', s === r.status ? 'is-active' : '', cap(s)); b.type = 'button'; b.dataset.status = s;
        b.addEventListener('click', () => setStatus(kind, r.id, s));
        seg.append(b);
      });
      dBody.append(seg);
  
      /* notes (quotes only) */
      if (kind === 'quote') {
        dBody.append(h('div', 'd-sec', 'Private notes'));
        const ta = h('textarea', 'ad-input'); ta.rows = 3; ta.maxLength = 4000; ta.value = r.notes;
        ta.placeholder = 'Price quoted, access notes, follow-up reminders…';
        const save = h('button', 'ad-btn ad-btn-primary ad-block'); save.type = 'button';
        save.append(ic('check2-circle'), document.createTextNode(' Save note'));
        save.addEventListener('click', async () => {
          try { await post(urlFor('quoteUpdate', r.id), { notes: ta.value }); r.notes = ta.value; toast('Note saved'); }
          catch (e) { toast(e.message, 'err'); }
        });
        dBody.append(ta, save);
      }
  
      /* delete (two taps) */
      const foot = h('div', 'd-foot');
      const del = h('button', 'ad-btn ad-btn-danger'); del.type = 'button';
      const label = () => { del.replaceChildren(ic('trash3-fill'), document.createTextNode(' Delete this ' + (kind === 'quote' ? 'request' : 'message'))); };
      label();
      let armed = false, timer;
      del.addEventListener('click', async () => {
        if (!armed) {
          armed = true; del.classList.add('is-armed');
          del.replaceChildren(ic('exclamation-triangle-fill'), document.createTextNode(' Tap again to confirm'));
          timer = setTimeout(() => { armed = false; del.classList.remove('is-armed'); label(); }, 3000);
          return;
        }
        clearTimeout(timer);
        try {
          await post(urlFor(kind + 'Delete', r.id));
          data[kind].delete(r.id);
          const card = $(`.ad-item[data-kind="${kind}"][data-id="${r.id}"]`); if (card) card.remove();
          refresh(); $('#list-' + kind)._apply();
          closeDrawer(); toast('Deleted');
        } catch (e) { toast(e.message, 'err'); }
      });
      foot.append(del); dBody.append(foot);
    }
  
    async function setStatus(kind, id, status, silent) {
      const r = data[kind].get(id);
      if (!r || r.status === status) return;
      try {
        await post(urlFor(kind + 'Update', id), { status });
        r.status = status;
        const card = $(`.ad-item[data-kind="${kind}"][data-id="${id}"] .ad-pill`);
        if (card) { card.className = 'ad-pill st-' + status; card.textContent = cap(status); }
        if (cur && cur.kind === kind && cur.id === id) {
          const p = $('#dPill'); if (p) { p.className = 'ad-pill st-' + status; p.textContent = cap(status); }
          $$('.ad-seg button', dBody).forEach(b => b.classList.toggle('is-active', b.dataset.status === status));
        }
        refresh(); $('#list-' + kind)._apply();
        if (!silent) toast('Marked as ' + status);
      } catch (e) { toast(e.message, 'err'); }
    }
  
    /* ---------- open from list / activity ---------- */
    document.addEventListener('click', e => {
      const open = e.target.closest('[data-open]');
      if (open) {
        const [k, id] = open.dataset.open.split(':');
        show(k === 'quote' ? 'quotes' : 'messages');
        openDrawer(k, +id);
        return;
      }
      const item = e.target.closest('.ad-item');
      if (item && !e.target.closest('a')) openDrawer(item.dataset.kind, +item.dataset.id);
    });
    document.addEventListener('keydown', e => {
      if (e.key !== 'Enter') return;
      const item = e.target.closest && e.target.closest('.ad-item');
      if (item && e.target === item) openDrawer(item.dataset.kind, +item.dataset.id);
    });
  
    /* ---------- change password ---------- */
    const pw = $('#pwForm');
    if (pw) pw.addEventListener('submit', async e => {
      e.preventDefault();
      const btn = $('button[type=submit]', pw); btn.disabled = true;
      try {
        await post(D.urls.password, { current: $('#pwCur').value, new: $('#pwNew').value, confirm: $('#pwConf').value });
        pw.reset(); toast('Password updated');
      } catch (err) { toast(err.message, 'err'); }
      finally { btn.disabled = false; }
    });
  })();