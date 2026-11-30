
document.addEventListener('DOMContentLoaded', function () {

    /* ---------- AOS INIT ---------- */
    AOS.init({ duration: 800, easing: 'ease-out-cubic', once: true, offset: 80 });

    /* ---------- PRELOADER ---------- */
    var preloader = document.getElementById('preloader');
    window.addEventListener('load', function () {
        setTimeout(function () { preloader.classList.add('hide'); }, 400);
    });
    // fallback in case load already fired
    setTimeout(function () { preloader.classList.add('hide'); }, 2500);

    /* ---------- SCROLL TO TOP + PROGRESS RING (set up first so onScroll can use it) ---------- */
    var scrollTopBtn = document.getElementById('scrollTop');
    var progressCircle = scrollTopBtn.querySelector('.progress');
    var radius = 23;
    var circumference = 2 * Math.PI * radius;
    progressCircle.style.strokeDasharray = circumference;
    progressCircle.style.strokeDashoffset = circumference;

    function updateScrollProgress() {
        var scrollTop = window.scrollY;
        var docHeight = document.documentElement.scrollHeight - window.innerHeight;
        var pct = docHeight > 0 ? scrollTop / docHeight : 0;
        progressCircle.style.strokeDashoffset = circumference - pct * circumference;
        if (scrollTop > 400) scrollTopBtn.classList.add('show');
        else scrollTopBtn.classList.remove('show');
    }
    function scrollToTopHandler() { window.scrollTo({ top: 0, behavior: 'smooth' }); }
    scrollTopBtn.addEventListener('click', scrollToTopHandler);
    scrollTopBtn.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); scrollToTopHandler(); }
    });

    /* ---------- NAVBAR SCROLL STATE ---------- */
    var nav = document.getElementById('mainNav');
    function onScroll() {
        if (window.scrollY > 40) nav.classList.add('scrolled');
        else nav.classList.remove('scrolled');
        updateScrollProgress();
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    /* collapse mobile menu after clicking a link */
    document.querySelectorAll('#navMenu .nav-link').forEach(function (link) {
        link.addEventListener('click', function () {
            var collapseEl = document.getElementById('navMenu');
            var bsCollapse = bootstrap.Collapse.getInstance(collapseEl);
            if (bsCollapse) bsCollapse.hide();
        });
    });

    /* ---------- ANIMATED COUNTERS ---------- */
    var counters = document.querySelectorAll('.counter');
    var counted = new WeakSet();
    function animateCounter(el) {
        var target = parseInt(el.getAttribute('data-target'), 10);
        var duration = 1800;
        var startTime = null;
        function step(ts) {
            if (!startTime) startTime = ts;
            var progress = Math.min((ts - startTime) / duration, 1);
            var eased = 1 - Math.pow(1 - progress, 3);
            var value = Math.floor(eased * target);
            el.textContent = value.toLocaleString();
            if (progress < 1) requestAnimationFrame(step);
            else el.textContent = target.toLocaleString();
        }
        requestAnimationFrame(step);
    }
    var counterObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
            if (entry.isIntersecting && !counted.has(entry.target)) {
                counted.add(entry.target);
                animateCounter(entry.target);
            }
        });
    }, { threshold: 0.5 });
    counters.forEach(function (c) { counterObserver.observe(c); });

    /* ---------- CAUSE PROGRESS BARS ---------- */
    var progressBars = document.querySelectorAll('.cause-progress-fill');
    var progressObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
            if (entry.isIntersecting) {
                var el = entry.target;
                el.style.width = el.getAttribute('data-progress') + '%';
                progressObserver.unobserve(el);
            }
        });
    }, { threshold: 0.3 });
    progressBars.forEach(function (bar) { progressObserver.observe(bar); });

    /* ---------- MOUSE-FOLLOW GLOW IN HERO ---------- */
    var heroGlow = document.querySelector('.hero-glow');
    var heroSection = document.querySelector('.hero');
    if (heroSection && window.matchMedia('(pointer:fine)').matches) {
        heroSection.addEventListener('mousemove', function (e) {
            var rect = heroSection.getBoundingClientRect();
            var x = e.clientX - rect.left;
            var y = e.clientY - rect.top;
            heroGlow.style.transform = 'translate(' + (x - 260) * 0.15 + 'px,' + (y - 260) * 0.15 + 'px)';
        });
    }

    /* ---------- CONFETTI BURST (demo only) ---------- */
    function burstConfetti(originEl) {
        var colors = ['#16A34A', '#F59E0B', '#EF4444', '#22c55e', '#FBBF24'];
        var rect = originEl.getBoundingClientRect();
        for (var i = 0; i < 26; i++) {
            var piece = document.createElement('span');
            piece.className = 'confetti-piece';
            var size = 6 + Math.random() * 6;
            piece.style.width = size + 'px';
            piece.style.height = (size * 0.4) + 'px';
            piece.style.background = colors[Math.floor(Math.random() * colors.length)];
            piece.style.left = (rect.left + rect.width / 2) + 'px';
            piece.style.top = (rect.top) + 'px';
            var angle = Math.random() * Math.PI - Math.PI / 2;
            var velocity = 4 + Math.random() * 5;
            var vx = Math.cos(angle) * velocity * 18;
            var vy = -Math.abs(Math.sin(angle) * velocity) * 22 - 40;
            var rotation = Math.random() * 720 - 360;
            document.body.appendChild(piece);
            piece.animate([
                { transform: 'translate(0,0) rotate(0deg)', opacity: 1 },
                { transform: 'translate(' + vx + 'px,' + (vy + 260) + 'px) rotate(' + rotation + 'deg)', opacity: 0 }
            ], { duration: 1100 + Math.random() * 400, easing: 'cubic-bezier(.22,.61,.36,1)' });
            (function (p) { setTimeout(function () { p.remove(); }, 1600); })(piece);
        }
    }
    ['heroDonateBtn', 'ctaDonateBtn'].forEach(function (id) {
        var btn = document.getElementById(id);
        if (btn) btn.addEventListener('click', function (e) {
            if (btn.tagName === 'BUTTON') e.preventDefault();
            burstConfetti(btn);
        });
    });
    document.querySelectorAll('.cause-donate').forEach(function (btn) {
        btn.addEventListener('click', function () { burstConfetti(btn); });
    });

    /* ---------- CONTACT FORM (demo submit) ---------- */
    var form = document.getElementById('contactForm');
    var status = document.getElementById('formStatus');
    form.addEventListener('submit', function (e) {
        e.preventDefault();
        if (!form.checkValidity()) {
            form.classList.add('was-validated');
            return;
        }
        status.innerHTML = '<div class="alert alert-success mt-2 mb-0" style="border-radius:12px;"><i class="bi bi-check-circle-fill me-2"></i>Thanks! Your message has been sent.</div>';
        form.reset();
        form.classList.remove('was-validated');
    });

});


/* ---------- FAQ SEARCH + CATEGORY FILTER ---------- */
var searchInput = document.getElementById('faqSearch');
if (searchInput) {
    var clearBtn = document.getElementById('faqClear');
    var catButtons = document.querySelectorAll('.faq-cat-btn');
    var faqItems = document.querySelectorAll('.faq-item');
    var faqGroups = document.querySelectorAll('.faq-group');
    var emptyState = document.getElementById('faqEmpty');
    var activeCat = 'all';

    function applyFilters() {
        var term = searchInput.value.trim().toLowerCase();
        clearBtn.classList.toggle('show', term.length > 0);
        var anyVisible = false;

        faqItems.forEach(function (item) {
            var matchesCat = activeCat === 'all' || item.getAttribute('data-cat') === activeCat;
            var text = item.textContent.toLowerCase();
            var matchesSearch = term === '' || text.indexOf(term) !== -1;
            var visible = matchesCat && matchesSearch;
            item.setAttribute('data-hidden', visible ? 'false' : 'true');
            if (visible) anyVisible = true;
        });

        faqGroups.forEach(function (group) {
            var visibleItems = group.querySelectorAll('.faq-item[data-hidden="false"]');
            group.style.display = visibleItems.length > 0 ? '' : 'none';
        });

        emptyState.classList.toggle('show', !anyVisible);
    }

    searchInput.addEventListener('input', applyFilters);
    clearBtn.addEventListener('click', function () {
        searchInput.value = '';
        applyFilters();
        searchInput.focus();
    });

    catButtons.forEach(function (btn) {
        btn.addEventListener('click', function () {
            catButtons.forEach(function (b) { b.classList.remove('active'); });
            btn.classList.add('active');
            activeCat = btn.getAttribute('data-cat');
            applyFilters();
        });
    });

}



/* ---------- TOC SCROLLSPY ---------- */
var tocLinks = document.querySelectorAll('#policyToc a');
if (tocLinks) {
    var sections = Array.from(tocLinks).map(function (link) {
        return document.getElementById(link.getAttribute('href').substring(1));
    }).filter(Boolean);

    function updateTocActive() {
        var scrollPos = window.scrollY + 140;
        var current = sections[0];
        sections.forEach(function (sec) {
            if (sec.offsetTop <= scrollPos) current = sec;
        });
        tocLinks.forEach(function (link) {
            link.classList.toggle('active', link.getAttribute('href') === '#' + current.id);
        });
    }
    window.addEventListener('scroll', updateTocActive, { passive: true });
    updateTocActive();

    tocLinks.forEach(function (link) {
        link.addEventListener('click', function (e) {
            e.preventDefault();
            var target = document.getElementById(link.getAttribute('href').substring(1));
            if (target) window.scrollTo({ top: target.offsetTop - 96, behavior: 'smooth' });
        });
    });
}

/* ---------- REPORT DOWNLOAD (demo) ---------- */
var reportStatus = document.getElementById('reportStatus');
if (reportStatus) {
    document.querySelectorAll('.btn-report').forEach(function (btn) {
        btn.addEventListener('click', function () {
            var name = btn.getAttribute('data-report');
            reportStatus.innerHTML = '<div class="alert alert-success d-inline-flex align-items-center gap-2 mb-0" style="border-radius:12px;"><i class="bi bi-check-circle-fill"></i>' + name + ' is ready &mdash; connect a file host to enable live downloads.</div>';
        });
    });
}



// SERVICES JS 


document.addEventListener('DOMContentLoaded', () => {
    const track = document.getElementById('svcTrack');
    if (!track) return;
  
    const prev = document.getElementById('svcPrev');
    const next = document.getElementById('svcNext');
    const bar  = document.getElementById('svcProgress');
  
    const step = () => {
      const card = track.querySelector('.svc-card');
      return card ? card.offsetWidth + 24 : 320;
    };
  
    // Arrow buttons
    prev.addEventListener('click', () => track.scrollBy({ left: -step(), behavior: 'smooth' }));
    next.addEventListener('click', () => track.scrollBy({ left:  step(), behavior: 'smooth' }));
  
    // Progress bar + disabled arrows
    const update = () => {
      const max = track.scrollWidth - track.clientWidth;
      const pos = max > 0 ? track.scrollLeft / max : 0;
      const visible = track.clientWidth / track.scrollWidth;
      const w = Math.max(visible * 100, 15);
      bar.style.width = (w + (100 - w) * pos) + '%';
      prev.disabled = track.scrollLeft <= 5;
      next.disabled = track.scrollLeft >= max - 5;
    };
    track.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
  
    // Drag to scroll (mouse only; touch already swipes natively)
    let down = false, startX = 0, startLeft = 0, moved = false;
  
    track.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse') return;
      down = true; moved = false;
      startX = e.clientX; startLeft = track.scrollLeft;
    });
    window.addEventListener('pointermove', e => {
      if (!down) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 5) { moved = true; track.classList.add('is-dragging'); }
      track.scrollLeft = startLeft - dx;
    });
    window.addEventListener('pointerup', () => {
      if (!down) return;
      down = false;
      track.classList.remove('is-dragging');
    });
    // Don't trigger "View" links after a drag
    track.addEventListener('click', e => { if (moved) { e.preventDefault(); moved = false; } }, true);
  
    // Optional: remember which service was clicked so the quote form can use it
    track.querySelectorAll('.svc-view').forEach(link => {
      link.addEventListener('click', () => {
        sessionStorage.setItem('apexService', link.dataset.service);
      });
    });
  });




//   GALLERY SECTION JS 


document.addEventListener('DOMContentLoaded', () => {
    const buttons = document.querySelectorAll('.gl-filter');
    const items   = document.querySelectorAll('.gl-item');
    if (!buttons.length) return;
  
    buttons.forEach(btn => {
      btn.addEventListener('click', () => {
        buttons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
  
        const f = btn.dataset.filter;
        items.forEach(item => {
          item.classList.toggle('is-hidden', f !== 'all' && item.dataset.cat !== f);
        });
  
        if (window.AOS) AOS.refresh();
      });
    });
  });





// TESTIMONIALS JS 



document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.ts-track').forEach(track => {
      // clone the cards once so the loop never shows a gap
      [...track.children].forEach(card => {
        const clone = card.cloneNode(true);
        clone.setAttribute('aria-hidden', 'true');
        track.appendChild(clone);
      });
    });
  });




//   GET A QUOTE JS 


document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('quoteForm');
    if (!form) return;
  
    const status  = document.getElementById('qStatus');
    const submit  = document.getElementById('qSubmit');
    const success = document.getElementById('qSuccess');
    const select  = document.getElementById('qService');
    const photos  = document.getElementById('qPhotos');
    const drop    = document.getElementById('qDrop');
    const list    = document.getElementById('qFiles');
    const dateEl  = document.getElementById('qDate');
  
    const MAX_FILES = 3, MAX_SIZE = 5 * 1024 * 1024;
    const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
    let files = [];
  
    // Can't pick a date in the past
    if (dateEl) dateEl.min = new Date().toISOString().split('T')[0];
  
    // Pre-select the service chosen on the Services cards
    const setService = name => {
      if (!name) return;
      const opt = [...select.options].find(o => o.text === name);
      if (opt) select.value = opt.value || opt.text;
    };
    setService(sessionStorage.getItem('apexService'));
    document.querySelectorAll('.svc-view').forEach(l =>
      l.addEventListener('click', () => setService(l.dataset.service)));
  
    // ----- Photos -----
    const renderFiles = () => {
      list.innerHTML = '';
      files.forEach((f, i) => {
        const li = document.createElement('li');
        li.innerHTML = '<i class="bi bi-image-fill"></i><span></span>' +
                       '<button type="button" aria-label="Remove photo"><i class="bi bi-x"></i></button>';
        li.querySelector('span').textContent = f.name;
        li.querySelector('button').addEventListener('click', () => { files.splice(i, 1); renderFiles(); });
        list.appendChild(li);
      });
    };
  
    const addFiles = incoming => {
      let problem = '';
      [...incoming].forEach(f => {
        if (files.length >= MAX_FILES) { problem = `You can add up to ${MAX_FILES} photos.`; return; }
        if (!TYPES.includes(f.type))   { problem = 'Photos must be JPG, PNG or WebP.'; return; }
        if (f.size > MAX_SIZE)         { problem = 'Each photo must be under 5 MB.'; return; }
        files.push(f);
      });
      renderFiles();
      showError(problem);
    };
  
    photos.addEventListener('change', () => { addFiles(photos.files); photos.value = ''; });
    ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('is-over'); }));
    ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('is-over'); }));
    drop.addEventListener('drop', e => addFiles(e.dataTransfer.files));
  
    // ----- Helpers -----
    function showError(msg) {
      status.textContent = msg || '';
      status.classList.toggle('is-error', !!msg);
    }
  
    const validate = () => {
      let ok = true;
      form.querySelectorAll('[required]').forEach(el => {
        const bad = !el.value.trim();
        el.closest('.qt-field').classList.toggle('has-error', bad);
        if (bad) ok = false;
      });
      const email = form.email;
      if (email.value && !email.checkValidity()) {
        email.closest('.qt-field').classList.add('has-error');
        ok = false;
      }
      return ok;
    };
  
    form.addEventListener('input', e => {
      const f = e.target.closest('.qt-field');
      if (f) f.classList.remove('has-error');
    });
  
    // ----- Submit -----
    form.addEventListener('submit', async e => {
      e.preventDefault();
      showError('');
  
      if (!validate()) { showError('Please fill in the highlighted fields.'); return; }
  
      const data = new FormData(form);
      data.delete('photos');
      files.forEach(f => data.append('photos', f));
  
      submit.disabled = true;
      submit.classList.add('is-loading');
  
      try {
        const res  = await fetch(form.action, { method: 'POST', body: data });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) throw new Error(json.error || 'Something went wrong.');
  
        form.hidden = true;
        success.hidden = false;
        sessionStorage.removeItem('apexService');
      } catch (err) {
        showError((err.message || 'Something went wrong.') + ' Please try again or call +1 (437) 535-6244.');
      } finally {
        submit.disabled = false;
        submit.classList.remove('is-loading');
      }
    });
  
    // "Send another request"
    document.getElementById('qAgain').addEventListener('click', () => {
      form.reset(); files = []; renderFiles();
      success.hidden = true; form.hidden = false;
    });
  });




//   FOOTER JS 




document.addEventListener('DOMContentLoaded', () => {
    const year = document.getElementById('ftYear');
    if (year) year.textContent = new Date().getFullYear();
  
    const topBtn = document.getElementById('ftTop');
    if (topBtn) {
      const toggle = () => topBtn.classList.toggle('show', window.scrollY > 500);
      window.addEventListener('scroll', toggle, { passive: true });
      toggle();
    }
  });



// GALLERY PAGE JS 


document.addEventListener('DOMContentLoaded', () => {
    /* ---------------- LIGHTBOX ---------------- */
    const lb = document.getElementById('gpLb');
    if (!lb) return;
    const lbImg = document.getElementById('gpLbImg'),
          lbCat = document.getElementById('gpLbCat'),
          lbTitle = document.getElementById('gpLbTitle'),
          lbPos = document.getElementById('gpLbPos');
    let list = [], cur = 0;
  
    const show = () => {
      const el = list[cur];
      lbImg.src = el.dataset.src;
      lbImg.alt = el.dataset.title;
      lbCat.textContent = el.dataset.cat;
      lbTitle.textContent = el.dataset.title;
      lbPos.textContent = (cur + 1) + ' / ' + list.length;
    };
    const openLb = (items, i) => {
      list = items; cur = i; show();
      lb.hidden = false;
      document.body.classList.add('gp-lock');
    };
    const closeLb = () => { lb.hidden = true; document.body.classList.remove('gp-lock'); };
    const step = d => { cur = (cur + d + list.length) % list.length; show(); };
  
    document.getElementById('gpLbClose').addEventListener('click', closeLb);
    document.getElementById('gpLbPrev').addEventListener('click', () => step(-1));
    document.getElementById('gpLbNext').addEventListener('click', () => step(1));
    lb.addEventListener('click', e => { if (e.target === lb) closeLb(); });
    document.addEventListener('keydown', e => {
      if (lb.hidden) return;
      if (e.key === 'Escape') closeLb();
      if (e.key === 'ArrowLeft') step(-1);
      if (e.key === 'ArrowRight') step(1);
    });
    let lbX = 0;
    lb.addEventListener('touchstart', e => { lbX = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', e => {
      const dx = e.changedTouches[0].clientX - lbX;
      if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
    });
  
    /* ---------------- SLIDER ---------------- */
    const viewport = document.getElementById('gpViewport'),
          track = document.getElementById('gpTrack'),
          slides = [...track.children],
          thumbs = [...document.querySelectorAll('.gp-thumb')],
          now = document.getElementById('gpNow'),
          total = document.getElementById('gpTotal');
    const pad = n => String(n).padStart(2, '0');
    let i = 0, timer = null;
    total.textContent = pad(slides.length);
  
    const go = n => {
      i = (n + slides.length) % slides.length;
      slides.forEach((s, k) => s.classList.toggle('is-active', k === i));
      thumbs.forEach((t, k) => t.classList.toggle('is-active', k === i));
      const s = slides[i];
      const offset = s.offsetLeft + s.offsetWidth / 2 - viewport.clientWidth / 2;
      track.style.transform = `translateX(${-offset}px)`;
      now.textContent = pad(i + 1);
      const t = thumbs[i];
      if (t && t.parentElement) {
        const box = t.parentElement;
        box.scrollTo({ left: t.offsetLeft - box.clientWidth / 2 + t.offsetWidth / 2, behavior: 'smooth' });
      }
    };
  
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const play = () => { stop(); if (!reduce) timer = setInterval(() => go(i + 1), 5000); };
    const stop = () => { clearInterval(timer); };
  
    document.getElementById('gpPrev').addEventListener('click', () => { go(i - 1); play(); });
    document.getElementById('gpNext').addEventListener('click', () => { go(i + 1); play(); });
    thumbs.forEach((t, k) => t.addEventListener('click', () => { go(k); play(); }));
  
    // drag / swipe, and click-to-open
    let down = false, startX = 0, moved = false;
    viewport.addEventListener('pointerdown', e => { down = true; moved = false; startX = e.clientX; viewport.classList.add('is-drag'); });
    window.addEventListener('pointermove', e => { if (down && Math.abs(e.clientX - startX) > 8) moved = true; });
    window.addEventListener('pointerup', e => {
      if (!down) return;
      down = false; viewport.classList.remove('is-drag');
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 50) { go(dx < 0 ? i + 1 : i - 1); play(); }
    });
    slides.forEach((s, k) => s.addEventListener('click', () => {
      if (moved) return;
      if (k === i) openLb(slides, k); else { go(k); play(); }
    }));
  
    viewport.addEventListener('mouseenter', stop);
    viewport.addEventListener('mouseleave', play);
    document.addEventListener('visibilitychange', () => document.hidden ? stop() : play());
    window.addEventListener('resize', () => go(i));
    window.addEventListener('load', () => go(i));
    go(0); play();
  
    /* ---------------- GRID + FILTERS ---------------- */
    const items = [...document.querySelectorAll('.gp-item')];
    const visible = () => items.filter(el => !el.classList.contains('is-hidden'));
  
    items.forEach(el => {
      el.tabIndex = 0;
      el.addEventListener('click', () => { const v = visible(); openLb(v, v.indexOf(el)); });
      el.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.click(); }
      });
    });
  
    const filters = document.querySelectorAll('.gp-filter');
    filters.forEach(btn => btn.addEventListener('click', () => {
      filters.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const f = btn.dataset.filter;
      items.forEach(el => el.classList.toggle('is-hidden', f !== 'all' && el.dataset.catKey !== f));
      if (window.AOS) AOS.refresh();
    }));
  });



// SERVICES PAGE CSS 



document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('spForm');
    if (!form) return;
  
    const status  = document.getElementById('spStatus');
    const submit  = document.getElementById('spSubmit');
    const success = document.getElementById('spSuccess');
    const select  = document.getElementById('spService');
    const dateEl  = document.getElementById('spDate');
  
    if (dateEl) dateEl.min = new Date().toISOString().split('T')[0];
  
    // Pre-select a service when someone clicks "Book this service" or a price card's "View"
    const setService = name => {
      if (!name) return false;
      const opt = [...select.options].find(o => o.text.trim().toLowerCase() === name.trim().toLowerCase());
      if (opt) { select.value = opt.value || opt.text; select.closest('.sp-field').classList.remove('has-error'); return true; }
      return false;
    };
    document.querySelectorAll('[data-service]').forEach(el => {
      el.addEventListener('click', () => {
        setService(el.dataset.service);
        setTimeout(() => select.focus({ preventScroll: true }), 600);
      });
    });
    setService(sessionStorage.getItem('apexService'));
  
    const showError = msg => {
      status.textContent = msg || '';
      status.classList.toggle('is-error', !!msg);
    };
  
    const validate = () => {
      let ok = true;
      form.querySelectorAll('[required]').forEach(el => {
        const bad = !el.value.trim();
        el.closest('.sp-field').classList.toggle('has-error', bad);
        if (bad) ok = false;
      });
      const email = form.email;
      if (email.value && !email.checkValidity()) {
        email.closest('.sp-field').classList.add('has-error');
        ok = false;
      }
      return ok;
    };
  
    form.addEventListener('input', e => {
      const f = e.target.closest('.sp-field');
      if (f) f.classList.remove('has-error');
    });
  
    form.addEventListener('submit', async e => {
      e.preventDefault();
      showError('');
      if (!validate()) { showError('Please fill in the highlighted fields.'); return; }
  
      submit.disabled = true;
      submit.classList.add('is-loading');
      try {
        const res  = await fetch(form.action, { method: 'POST', body: new FormData(form) });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) throw new Error(json.error || 'Something went wrong.');
        form.hidden = true;
        success.hidden = false;
        sessionStorage.removeItem('apexService');
      } catch (err) {
        showError((err.message || 'Something went wrong.') + ' Please try again or call +1 (437) 535-6244.');
      } finally {
        submit.disabled = false;
        submit.classList.remove('is-loading');
      }
    });
  
    document.getElementById('spAgain').addEventListener('click', () => {
      form.reset();
      success.hidden = true;
      form.hidden = false;
    });
  });



//   SERVICE AREA JS 

/* ==========================================================
   SERVICE AREAS: area checker
   Paste into script.js (or an inline <script> on the page).
   It reads the area names straight from the chips in the HTML,
   so adding or removing a chip updates the checker automatically.
   It only runs when the checker exists on the page.
   ========================================================== */
   document.addEventListener('DOMContentLoaded', function () {
    var form = document.getElementById('saChecker');
    if (!form) return;
  
    var input      = document.getElementById('saInput');
    var datalist   = document.getElementById('saSuggestions');
    var result     = document.getElementById('saResult');
    var titleEl    = document.getElementById('saResultTitle');
    var textEl     = document.getElementById('saResultText');
    var btn        = document.getElementById('saResultBtn');
    var icon       = result.querySelector('.sa-result-icon i');
    var quoteBase  = btn.getAttribute('href');
    var chips      = Array.prototype.slice.call(document.querySelectorAll('.sa-chip'));
  
    /* ---------- Helpers ---------- */
    function normalize(str) {
      return str
        .toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '') // remove accents
        .replace(/[^a-z0-9 ]/g, ' ')                        // remove punctuation
        .replace(/\s+/g, ' ')
        .trim();
    }
  
    // Build the lookup list from the chips on the page
    var areas = chips.map(function (chip) {
      var pane = chip.closest('.tab-pane');
      return {
        name: chip.textContent.trim(),
        key: normalize(chip.textContent),
        region: pane ? pane.id.replace('pane-', '') : '',
        el: chip
      };
    });
  
    // Fill the autocomplete suggestions
    areas.forEach(function (a) {
      var opt = document.createElement('option');
      opt.value = a.name;
      datalist.appendChild(opt);
    });
  
    var regionText = {
      scarborough: 'That is right in our home base, so you will get our quickest response.',
      toronto: 'We cover the City of Toronto, including homes, condos and businesses.',
      gta: 'We travel to your community. Any travel fee is confirmed in your free quote.'
    };
  
    function findArea(query) {
      var q = normalize(query);
      if (q.length < 3) return null;
  
      // 1. exact match
      for (var i = 0; i < areas.length; i++) {
        if (areas[i].key === q) return areas[i];
      }
      // 2. partial match either way ("agincourt north" or "mark")
      for (var j = 0; j < areas.length; j++) {
        if (areas[j].key.indexOf(q) !== -1 || q.indexOf(areas[j].key) !== -1) return areas[j];
      }
      return null;
    }
  
    function checkPostal(query) {
      var code = query.replace(/\s+/g, '').toUpperCase();
      if (!/^[A-Z]\d[A-Z]/.test(code)) return null;
      var fsa = code.slice(0, 3);
  
      if (fsa.charAt(0) === 'M') {
        return fsa.charAt(1) === '1'
          ? { state: 'yes', region: 'scarborough', title: 'Yes, we serve ' + fsa + '!' }
          : { state: 'yes', region: 'toronto', title: 'Yes, we serve ' + fsa + '!' };
      }
      if (/^L[13456]/.test(code)) {
        return { state: 'maybe', title: 'That looks like the GTA, so we can likely help' };
      }
      return { state: 'none', title: 'That postal code is outside our usual area' };
    }
  
    function show(state, title, text, rawQuery) {
      result.hidden = false;
      result.setAttribute('data-state', state);
      titleEl.textContent = title;
      textEl.textContent = text;
  
      icon.className = 'bi ' + (state === 'yes' ? 'bi-check-lg'
                             : state === 'maybe' ? 'bi-telephone-fill'
                             : 'bi-question-lg');
  
      var sep = quoteBase.indexOf('?') === -1 ? '?' : '&';
      btn.href = rawQuery ? quoteBase + sep + 'area=' + encodeURIComponent(rawQuery) : quoteBase;
      btn.textContent = state === 'yes' ? 'Get a Free Quote' : 'Ask About My Area';
    }
  
    function highlight(area) {
      // Switch to the right tab, then flash the matching chip
      var tabBtn = document.getElementById('tab-' + area.region);
      if (tabBtn && window.bootstrap && bootstrap.Tab) {
        bootstrap.Tab.getOrCreateInstance(tabBtn).show();
      }
      chips.forEach(function (c) { c.classList.remove('is-match'); });
      area.el.classList.add('is-match');
    }
  
    /* ---------- Main check ---------- */
    function runCheck() {
      var raw = input.value.trim();
      chips.forEach(function (c) { c.classList.remove('is-match'); });
  
      if (!raw) {
        show('maybe', 'Enter a neighbourhood, city or postal code',
             'For example: Agincourt, Markham or M1B.', '');
        return;
      }
  
      var postal = checkPostal(raw);
      if (postal) {
        if (postal.state === 'yes') {
          show('yes', postal.title, regionText[postal.region], raw);
        } else if (postal.state === 'maybe') {
          show('maybe', postal.title, 'Send a quote request or call us to confirm your address.', raw);
        } else {
          show('none', postal.title, 'Call us anyway. We may still be able to help.', raw);
        }
        return;
      }
  
      var q = normalize(raw);
      if (q === 'scarborough' || q === 'toronto' || q === 'gta' || q === 'greater toronto area') {
        show('yes', 'Yes, we serve ' + raw + '!',
             'Scarborough is our home base, and we cover Toronto and the wider GTA.', raw);
        return;
      }
  
      var match = findArea(raw);
      if (match) {
        show('yes', 'Yes, we serve ' + match.name + '!', regionText[match.region], match.name);
        highlight(match);
      } else {
        show('none', 'We could not find "' + raw + '" on our list',
             'Send us your address or call. We may still be able to help.', raw);
      }
    }
  
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      runCheck();
    });
  
    // Picking a suggestion from the dropdown checks it straight away
    input.addEventListener('change', function () {
      var picked = areas.some(function (a) { return a.name === input.value; });
      if (picked) runCheck();
    });
  });





//   CONTACT JS 


/* ==========================================================
   CONTACT FORM  (paste into script.js)
   Validates, sends the message without reloading the page,
   then shows a success state. It only runs when the form is
   on the page.
   ========================================================== */
   document.addEventListener('DOMContentLoaded', function () {
    var form = document.getElementById('contactForm');
    if (!form) return;
  
    var submitBtn = document.getElementById('cSubmit');
    var statusEl  = document.getElementById('cStatus');
    var success   = document.getElementById('cSuccess');
    var againBtn  = document.getElementById('cAgain');
    var message   = document.getElementById('cMessage');
    var counter   = document.getElementById('cCount');
  
    /* ---------- Character counter ---------- */
    function updateCount() { counter.textContent = message.value.length; }
    message.addEventListener('input', updateCount);
  
    /* ---------- Validation ---------- */
    var rules = {
      full_name: function (v) { return v.trim().length >= 2 ? '' : 'Please enter your name.'; },
      email: function (v) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? '' : 'Please enter a valid email address.';
      },
      phone: function (v) {
        if (!v.trim()) return ''; // optional
        return v.replace(/\D/g, '').length >= 7 ? '' : 'Please enter a valid phone number.';
      },
      topic: function (v) { return v ? '' : 'Please choose a topic.'; },
      message: function (v) { return v.trim().length >= 10 ? '' : 'Please write at least a short message (10+ characters).'; }
    };
  
    function fieldWrap(input) { return input.closest('.ct-field'); }
  
    function setError(input, text) {
      var wrap = fieldWrap(input);
      var col = wrap.parentNode;
      var old = col.querySelector('.ct-error');
      if (old) old.remove();
  
      if (text) {
        wrap.classList.add('is-invalid');
        input.setAttribute('aria-invalid', 'true');
        var err = document.createElement('div');
        err.className = 'ct-error';
        err.textContent = text;
        wrap.insertAdjacentElement('afterend', err);
        // keep the character counter under the textarea, not above the error
        var count = col.querySelector('.ct-count');
        if (count) err.insertAdjacentElement('afterend', count);
      } else {
        wrap.classList.remove('is-invalid');
        input.removeAttribute('aria-invalid');
      }
    }
  
    function validateField(name) {
      var input = form.elements[name];
      var text = rules[name](input.value);
      setError(input, text);
      return !text;
    }
  
    Object.keys(rules).forEach(function (name) {
      var input = form.elements[name];
      input.addEventListener('blur', function () { validateField(name); });
      input.addEventListener('input', function () {
        if (fieldWrap(input).classList.contains('is-invalid')) validateField(name);
      });
    });
  
    /* ---------- Status helper ---------- */
    function showStatus(text) {
      statusEl.textContent = text || '';
      statusEl.classList.toggle('is-error', !!text);
    }
  
    /* ---------- Submit ---------- */

/* ---------- Submit ---------- */
form.addEventListener('submit', async function (e) {
    e.preventDefault();
    showStatus('');
  
    // Validate all fields before sending.
    var firstBad = null;
  
    Object.keys(rules).forEach(function (name) {
      if (!validateField(name) && !firstBad) {
        firstBad = form.elements[name];
      }
    });
  
    if (firstBad) {
      firstBad.focus();
      return;
    }
  
    submitBtn.disabled = true;
    submitBtn.classList.add('is-loading');
  
    try {
      const response = await fetch(form.action, {
        method: 'POST',
        body: new FormData(form),
        headers: {
          'X-Requested-With': 'XMLHttpRequest'
        }
      });
  
      // Read the response as text first.
      const responseText = await response.text();
  
      console.log('Contact form HTTP status:', response.status);
      console.log('Contact form server response:', responseText);
  
      // Try to convert the response into JSON.
      let data;
  
      try {
        data = JSON.parse(responseText);
      } catch (error) {
        throw new Error(
          'The server did not return JSON. Check your Flask terminal for errors.'
        );
      }
  
      // Check whether Flask accepted the submission.
      if (!response.ok || data.ok === false) {
        throw new Error(
          data.error || data.message || 'The server could not save your message.'
        );
      }
  
      // Hide the form after successful submission.
      form.hidden = true;
  
      const cardHead = document.querySelector('#message .ct-card-head');
      const success = document.getElementById('cSuccess');
  
      if (cardHead) {
        cardHead.hidden = true;
      }
  
      if (success) {
        success.hidden = false;
        success.scrollIntoView({
          behavior: 'smooth',
          block: 'center'
        });
      } else {
        // The success message element is missing.
        showStatus('Your message was received successfully. Thank you!');
      }
  
    } catch (error) {
      console.error('Contact form submission error:', error);
  
      showStatus(
        (error.message || 'Something went wrong.') +
        ' Please try again or call us at +1 (437) 535-6244.'
      );
  
    } finally {
      submitBtn.disabled = false;
      submitBtn.classList.remove('is-loading');
    }
  });
  
  
    /* ---------- Send another ---------- */
/* ---------- Send another ---------- */
if (againBtn) {
    againBtn.addEventListener('click', function () {
      form.reset();
      updateCount();
  
      Object.keys(rules).forEach(function (name) {
        setError(form.elements[name], '');
      });
  
      var success = document.getElementById('cSuccess');
      var cardHead = document.querySelector('#message .ct-card-head');
  
      if (success) success.hidden = true;
      if (cardHead) cardHead.hidden = false;
  
      form.hidden = false;
      form.elements.full_name.focus();
    });
  }
  });







  document.addEventListener('DOMContentLoaded', () => {
    const modalEl = document.getElementById('quoteModal');
    const form    = document.getElementById('quoteModalForm');
    if (!modalEl || !form) return;
  
    const $ = id => document.getElementById(id);
    const status  = $('qmStatus'),  submit = $('qmSubmit'),  success = $('qmSuccess'),
          select  = $('qmService'), photos = $('qmPhotos'),  drop    = $('qmDrop'),
          list    = $('qmFiles'),   dateEl = $('qmDate'),    body    = modalEl.querySelector('.qm-body');
  
    const MAX_FILES = 3, MAX_SIZE = 5 * 1024 * 1024;
    const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
    let files = [];
  
    const store = {
      get: k => { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
      del: k => { try { sessionStorage.removeItem(k); } catch (e) {} }
    };
  
    // Can't pick a date in the past (uses the visitor's local date)
    if (dateEl) {
      const t = new Date();
      dateEl.min = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
    }
  
    // Pre-select a service, either from a trigger's data-service or a clicked service card
    const setService = name => {
      if (!name) return;
      const opt = [...select.options].find(o => o.text.trim().toLowerCase() === name.trim().toLowerCase());
      if (opt) select.value = opt.value || opt.text;
    };
    modalEl.addEventListener('show.bs.modal', e => {
      const trigger = e.relatedTarget;
      setService((trigger && trigger.dataset.service) || store.get('apexService'));
    });
  
    // Focus the first field on desktop (skipped on phones so the keyboard doesn't jump up)
    modalEl.addEventListener('shown.bs.modal', () => {
      if (!window.matchMedia('(pointer: coarse)').matches && !form.hidden) $('qmName').focus();
    });
  
    // ----- Photos -----
    const showError = msg => {
      status.textContent = msg || '';
      status.classList.toggle('is-error', !!msg);
    };
  
    const renderFiles = () => {
      list.innerHTML = '';
      files.forEach((f, i) => {
        const li = document.createElement('li');
        li.innerHTML = '<i class="bi bi-image-fill"></i><span></span>' +
                       '<button type="button" aria-label="Remove photo"><i class="bi bi-x"></i></button>';
        li.querySelector('span').textContent = f.name;
        li.querySelector('button').addEventListener('click', () => { files.splice(i, 1); renderFiles(); });
        list.appendChild(li);
      });
    };
  
    const addFiles = incoming => {
      let problem = '';
      [...incoming].forEach(f => {
        if (files.length >= MAX_FILES) { problem = `You can add up to ${MAX_FILES} photos.`; return; }
        if (!TYPES.includes(f.type))   { problem = 'Photos must be JPG, PNG or WebP.'; return; }
        if (f.size > MAX_SIZE)         { problem = 'Each photo must be under 5 MB.'; return; }
        files.push(f);
      });
      renderFiles();
      showError(problem);
    };
  
    photos.addEventListener('change', () => { addFiles(photos.files); photos.value = ''; });
    ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('is-over'); }));
    ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('is-over'); }));
    drop.addEventListener('drop', e => addFiles(e.dataTransfer.files));
  
    // ----- Validation -----
    const validate = () => {
      let ok = true, first = null;
      form.querySelectorAll('[required]').forEach(el => {
        const bad = !el.value.trim();
        el.closest('.qt-field').classList.toggle('has-error', bad);
        if (bad) { ok = false; first = first || el; }
      });
      const email = form.email;
      if (email.value && !email.checkValidity()) {
        email.closest('.qt-field').classList.add('has-error');
        ok = false; first = first || email;
      }
      if (first) first.focus({ preventScroll: false });
      return ok;
    };
  
    form.addEventListener('input', e => {
      const f = e.target.closest('.qt-field');
      if (f) f.classList.remove('has-error');
    });
  
    // ----- Submit (same route as the page form) -----
    form.addEventListener('submit', async e => {
      e.preventDefault();
      showError('');
      if (!validate()) { showError('Please fill in the highlighted fields.'); return; }
  
      const data = new FormData(form);          // includes csrf_token + honeypot
      data.delete('photos');
      files.forEach(f => data.append('photos', f));
  
      submit.disabled = true;
      submit.classList.add('is-loading');
  
      try {
        const res = await fetch(form.action, { method: 'POST', body: data });
        let json = null;
        try { json = await res.json(); } catch (_) {}
  
        if (!res.ok || !json || !json.ok) {
          if (!json && (res.status === 400 || res.status === 419)) {
            throw new Error('Your session expired. Please refresh the page and try again.');
          }
          throw new Error((json && json.error) || 'Something went wrong.');
        }
  
        form.hidden = true;
        success.hidden = false;
        body.scrollTop = 0;
        store.del('apexService');
      } catch (err) {
        showError((err.message || 'Something went wrong.') + ' You can also call +1 (437) 535-6244.');
      } finally {
        submit.disabled = false;
        submit.classList.remove('is-loading');
      }
    });
  
    // ----- Reset helpers -----
    const resetAll = () => {
      form.reset();
      files = []; renderFiles(); showError('');
      form.querySelectorAll('.has-error').forEach(el => el.classList.remove('has-error'));
      success.hidden = true;
      form.hidden = false;
    };
    $('qmAgain').addEventListener('click', () => { resetAll(); $('qmName').focus(); });
    // After a successful send, start fresh next time. If they just closed it, keep what they typed.
    modalEl.addEventListener('hidden.bs.modal', () => { if (!success.hidden) resetAll(); });
  });




  document.addEventListener('DOMContentLoaded', () => {
    const toc = document.querySelector('.lp-toc');
    if (!toc) return;
  
    const links = [...toc.querySelectorAll('a')];
    const map = new Map(links.map(a => [a.getAttribute('href').slice(1), a]));
    const sections = [...document.querySelectorAll('.lp-sec')];
  
    const setActive = id => {
      links.forEach(a => a.classList.remove('is-active'));
      const a = map.get(id);
      if (!a) return;
      a.classList.add('is-active');
      // on mobile the list scrolls sideways: bring the active chip into view
      if (toc.scrollWidth > toc.clientWidth) {
        toc.scrollTo({ left: a.offsetLeft - toc.clientWidth / 2 + a.offsetWidth / 2, behavior: 'smooth' });
      }
    };
  
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting) setActive(e.target.id); });
    }, { rootMargin: '-20% 0px -70% 0px' });   // active = the section near the top of the screen
  
    sections.forEach(s => io.observe(s));
    setActive(sections[0].id);
  });