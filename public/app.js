/* LET'S NOT TALK ABOUT WORK. — the camera
   Every question is a shot taken at the table. Hold the shutter, let go, flash.
   No frameworks, no tracking, no backend. */
(function () {
  "use strict";

  var C = window.EST_CONTENT, MODES = C.modes, KINDS = C.kinds, CHOOSERS = C.choosers;
  var BYID = {}, POOL = {};
  C.prompts.forEach(function (p) { BYID[p.id] = p; (POOL[p.m] = POOL[p.m] || []).push(p); });
  var CORE = Object.keys(MODES);
  var MIX = { key: "S", name: "Surprise Us", line: "A bit of everything. You choose what’s in it." };
  var info = function (k) { return k === "S" ? MIX : MODES[k]; };

  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var rand = function (a) { return a[Math.floor(Math.random() * a.length)]; };
  var pad = function (n) { return ("00" + (n % 1000)).slice(-3); };
  var motionOK = function () { return !window.matchMedia || !window.matchMedia("(prefers-reduced-motion: reduce)").matches; };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  /* ───────────── Date stamp: seven-segment, like a point-and-shoot ───────────── */
  var SEG = { a: "M2.2 1h5.6", b: "M9 2.2v5.6", c: "M9 10.2v5.6", d: "M2.2 17h5.6", e: "M1 10.2v5.6", f: "M1 2.2v5.6", g: "M2.2 9h5.6" };
  var DIG = ["abcdef", "bc", "abged", "abgcd", "fgbc", "afgcd", "afgedc", "abc", "abcdefg", "abcdfg"];
  function stamp(d) {
    d = d || new Date();
    var s = "'" + String(d.getFullYear()).slice(-2) + " " + ("0" + (d.getMonth() + 1)).slice(-2) + " " + ("0" + d.getDate()).slice(-2);
    var x = 0, out = "";
    for (var i = 0; i < s.length; i++) {
      var ch = s[i];
      if (ch === " ") { x += 7; continue; }
      if (ch === "'") { out += '<path d="M' + (x + 2) + ' 1l-1 4"/>'; x += 5; continue; }
      var segs = DIG[+ch];
      for (var j = 0; j < segs.length; j++) out += '<path transform="translate(' + x + ' 0)" d="' + SEG[segs[j]] + '"/>';
      x += 13;
    }
    return '<svg class="stamp" viewBox="-1 0 ' + (x + 1) + ' 18" aria-label="' + s + '"><g transform="skewX(-8)">' + out + "</g></svg>";
  }

  /* ───────────── Copy ───────────── */
  var COPY = {
    hints: ["Tap the shutter for the next question.", "Swipe the shot away for the next. Tap the little photo to go back."],
    after: { side: "Minority, explain yourselves. If it’s a tie or unanimous, either side can start.", point: "Most fingers? Explain yourself." },
    milestones: { 10: "Ten shots in. Nobody’s mentioned work. Probably.", 25: "Twenty-five. The table is officially warm.", 50: "Fifty. You lot are excellent company.", 100: "One hundred. Has anyone checked the time?" },
    saved: ["Saved. Good taste.", "Into the keepers.", "Saved for the next dinner."],
    unsaved: ["Unsaved. Harsh but fair.", "Back into the dark it goes."],
    copied: ["Link copied. Pass it under the table.", "Copied. Go start something in another group chat."],
    fast: ["Tough crowd.", "Picky table, this.", "Skipping is allowed. Encouraged, even."],
    rollover: "That’s every shot in this mood. Starting the roll again.",
    first: "That’s the first shot of the night.",
    sent: "sent to you"
  };

  /* ───────────── Storage ───────────── */
  var KEY = "est.v1";
  function defaults() { return { seen: {}, kept: [], count: 0, mode: null, mix: { U: true, H: true, A: false, D: false }, sound: false, visits: 0, hints: 0 }; }
  var S = (function () {
    var d = defaults();
    try { var raw = JSON.parse(localStorage.getItem(KEY) || "{}"); for (var k in raw) d[k] = raw[k]; } catch (e) {}
    return d;
  })();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  S.visits = (S.visits || 0) + 1;
  S.kept = (S.kept || []).filter(function (id) { return BYID[id]; });
  S.hints = Math.min(S.hints || 0, COPY.hints.length); save();

  /* ───────────── State ───────────── */
  var mode = S.mode && (MODES[S.mode] || S.mode === "S") ? S.mode : "U";
  var history = [], idx = -1, sessionSeen = {}, usedWho = new Set(), busy = false, lastNexts = [], lastFast = 0;
  var app = $("#app"), frame = $("#frame"), shot = $("#shot"), flashEl = $("#flash");

  /* ───────────── Sound: off by default, synthesised ───────────── */
  var Sound = (function () {
    var ac = null, nb = null, whine = null;
    function ctx() {
      if (!S.sound) return null;
      if (!ac) {
        var A = window.AudioContext || window.webkitAudioContext; if (!A) return null;
        ac = new A(); nb = ac.createBuffer(1, ac.sampleRate * 0.3, ac.sampleRate);
        var d = nb.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ac.state === "suspended") ac.resume();
      return ac;
    }
    function noise(t, dur, f, q, gain) {
      var s = ac.createBufferSource(); s.buffer = nb;
      var bp = ac.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = f; bp.Q.value = q;
      var g = ac.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(bp); bp.connect(g); g.connect(ac.destination); s.start(t); s.stop(t + dur + 0.02);
    }
    function tone(t, f1, f2, dur, gain, type) {
      var o = ac.createOscillator(); o.type = type || "sine";
      o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur);
      var g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + dur + 0.03);
      return o;
    }
    return {
      charge: function () { if (!ctx()) return; whine = tone(ac.currentTime, 700, 3400, 0.5, 0.025); },
      shutter: function () { if (!ctx()) return; var t = ac.currentTime; noise(t, 0.03, 3500, 2, 0.5); noise(t + 0.06, 0.04, 2200, 2, 0.35); tone(t, 5200, 2600, 0.12, 0.03); },
      tick: function () { if (!ctx()) return; noise(ac.currentTime, 0.02, 1800, 4, 0.4); },
      point: function () { if (!ctx()) return; var t = ac.currentTime; tone(t, 140, 60, 0.25, 0.2); noise(t, 0.05, 3500, 1.5, 0.5); },
      soft: function () { if (!ctx()) return; tone(ac.currentTime, 880, 660, 0.12, 0.05); }
    };
  })();
  function buzz(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }

  /* ───────────── Toast ───────────── */
  var toastT;
  function toast(msg, ms) {
    var t = $("#toast"); t.textContent = msg; t.classList.add("show");
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove("show"); }, ms || 2200);
  }

  /* ───────────── Picking without repetition ───────────── */
  function activeKeys(m) {
    if (m !== "S") return [m];
    var ks = CORE.filter(function (k) { return S.mix[k]; });
    return ks.length ? ks : ["U"];
  }
  function pick(m) {
    var keys = activeKeys(m), cands = [], avoid = {};
    history.slice(-12).forEach(function (h) { avoid[h.p.id] = 1; });
    keys.forEach(function (k) {
      var seen = {}; (S.seen[k] || []).forEach(function (id) { seen[id] = 1; });
      POOL[k].forEach(function (p) { if (!seen[p.id] && !sessionSeen[p.id]) cands.push(p); });
    });
    if (!cands.length) {
      keys.forEach(function (k) { S.seen[k] = []; }); sessionSeen = {}; save();
      toast(COPY.rollover, 2800);
      keys.forEach(function (k) { POOL[k].forEach(function (p) { if (!avoid[p.id]) cands.push(p); }); });
    }
    // don't serve the same mechanic three times running
    var last2 = history.slice(-2).map(function (h) { return h.p.k; });
    if (last2.length === 2 && last2[0] === last2[1]) {
      var varied = cands.filter(function (p) { return p.k !== last2[0]; });
      if (varied.length) cands = varied;
    }
    if (m === "S") { var by = {}; cands.forEach(function (p) { (by[p.m] = by[p.m] || []).push(p); }); return rand(by[rand(Object.keys(by))]); }
    return rand(cands);
  }
  function markSeen(p) {
    sessionSeen[p.id] = 1;
    var l = S.seen[p.m] = S.seen[p.m] || [];
    if (l.indexOf(p.id) < 0) l.push(p.id);
    save();
  }
  function commit(p, extra) {
    S.count = (S.count || 0) + 1;
    var e = { p: p, no: S.count, who: null, done: false, shown: false };
    for (var k in extra) e[k] = extra[k];
    markSeen(p);
    history = history.slice(0, idx + 1); history.push(e); idx = history.length - 1;
    if (COPY.milestones[e.no]) setTimeout(function () { toast(COPY.milestones[e.no], 2600); }, 900);
    return e;
  }

  /* ───────────── Rendering a shot ───────────── */
  function shotHTML(e) {
    var p = e.p, K = KINDS[p.k], act = "";
    var selected = p.k === "up" || p.k === "confess";
    var waiting = selected && !e.shown;
    var q = esc(waiting ? (e.who || "Picking someone…") : p.t);
    if (selected) {
      act = waiting ? '<button type="button" class="cue reveal-question" data-act="reveal">Reveal the question <span aria-hidden="true">→</span></button><button type="button" class="reroll" data-act="reroll">Not them? Pick someone else</button>' : '<p class="selected-caption">' + esc(e.who || "") + ' <span>· Anyone can join in or pass.</span></p>';
    } else if (p.k === "side") {
      act = '<div class="sides"><div class="side a"><small>1</small><b>' + esc(p.s[0]) + '</b></div><div class="side b"><small>2</small><b>' + esc(p.s[1]) + '</b></div></div>' +
        (e.done ? '<p class="after">' + COPY.after.side + '</p>' : '<button type="button" class="cue" data-act="count">Count us in <span aria-hidden="true">3 · 2 · 1</span></button>');
    } else if (p.k === "point") {
      act = e.done ? '<p class="after">' + COPY.after.point + '</p>' : '<button type="button" class="cue" data-act="count">Count us in <span aria-hidden="true">3 · 2 · 1</span></button>';
    }
    var how = waiting ? "This one’s for…" : K.how;
    return '<div class="s-head"><span class="mech">' + K.name + '</span><span class="how">' + esc(how) + "</span></div>" +
      '<div class="s-q"><p' + (waiting ? ' class="selector-question"' : "") + "><span>" + q + "</span></p></div>" +
      '<div class="s-act">' + act + "</div>" +
      '<div class="s-meta"><span>No. ' + pad(e.no) + " · " + esc(MODES[p.m].name) + "</span>" + (e.sent ? '<span class="sent">' + COPY.sent + "</span>" : "") + stamp() + "</div>";
  }
  function fit(root) {
    var box = $(".s-q", root), p = box && $("p", box);
    if (!p) return;
    var cs = getComputedStyle(box);
    var H = box.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom), W = box.clientWidth;
    if (H <= 0 || W <= 0) return;
    var m = root.getAttribute("data-m") || frame.getAttribute("data-m");
    var lo = 16, hi = { U: 62, H: 76, A: 68, D: 64 }[m] || 60, best = lo;
    for (var i = 0; i < 9; i++) {
      var mid = (lo + hi) / 2; p.style.fontSize = mid + "px";
      if (p.scrollHeight <= H && p.scrollWidth <= W + 1) { best = mid; lo = mid; } else hi = mid;
    }
    p.style.fontSize = Math.floor(best) + "px";
  }
  function mount(e, develop) {
    frame.setAttribute("data-m", e.p.m);
    if ((e.p.k === "up" || e.p.k === "confess") && !e.who) chooseWho(e);
    shot.innerHTML = shotHTML(e);
    shot.dataset.stage = ((e.p.k === "up" || e.p.k === "confess") && !e.shown) ? "selector" : "question";
    updateUI();
    fit(frame);
    requestAnimationFrame(function () { if (history[idx] === e) fit(frame); });
    if (develop && motionOK()) { frame.classList.remove("developing"); void frame.offsetWidth; frame.classList.add("developing"); }
  }
  function chooseWho(e) {
    var list = CHOOSERS[e.p.m] || CHOOSERS.U;
    var available = list.filter(function (x) { return x !== e.who && !usedWho.has(x); });
    if (!available.length) { usedWho.clear(); available = list.filter(function (x) { return x !== e.who; }); }
    e.who = rand(available.length ? available : list); usedWho.add(e.who);
  }
  function shuffleWho(e) { chooseWho(e); mount(e); Sound.soft(); buzz(6); }
  function updateUI() {
    var e = history[idx]; if (!e) return;
    $("#moodName").textContent = info(mode).name;
    var saved = S.kept.indexOf(e.p.id) >= 0;
    $("#keepBtn").setAttribute("aria-pressed", saved ? "true" : "false");
    $("#keepBtn").setAttribute("aria-label", saved ? "Unsave this question" : "Save this question");
    var t = $("#thumb"), prev = history[idx - 1];
    t.disabled = !prev;
    t.innerHTML = prev ? '<span class="t-mini" data-m="' + prev.p.m + '"><span class="light"></span><i>' + esc(prev.p.t.split(" ").slice(0, 7).join(" ")) + "…</i></span>" : "";
    document.title = "Let’s not talk about work. · " + info(mode).name;
  }

  /* ───────────── Flash + motion ───────────── */
  function anim(el, frames, o) { if (!el || !el.animate) return { finished: Promise.resolve() }; return el.animate(frames, o); }
  function flash(strength) {
    if (!motionOK()) return;
    anim(flashEl, [{ opacity: strength || 1 }, { opacity: 0 }], { duration: 560, easing: "cubic-bezier(.05,.7,.3,1)" });
  }
  function ghostOf(e) { // a copy of the current shot, to fly into the camera roll
    var r = frame.getBoundingClientRect(), a = app.getBoundingClientRect();
    var g = document.createElement("div");
    g.className = "ghost"; g.setAttribute("data-m", e.p.m);
    g.style.width = r.width + "px"; g.style.height = r.height + "px";
    g.style.left = (r.left - a.left) + "px"; g.style.top = (r.top - a.top) + "px";
    g.innerHTML = '<div class="light"></div>';
    var s = shot.cloneNode(true); s.removeAttribute("id"); s.setAttribute("aria-hidden", "true");
    s.style.top = shot.offsetTop + "px"; s.style.height = shot.offsetHeight + "px"; s.style.bottom = "auto";
    g.appendChild(s);
    app.appendChild(g);
    return g;
  }
  function thumbXform() {
    var r = frame.getBoundingClientRect(), t = $("#thumb").getBoundingClientRect();
    var sc = t.width / r.width;
    return { x: t.left - r.left, y: t.top - r.top + (t.height - r.height * sc) / 2, s: sc };
  }

  // Take the next shot.
  function shoot(opts) {
    opts = opts || {};
    if (counting || (busy && !opts.force)) return;
    busy = true;
    var now = Date.now();
    lastNexts = lastNexts.filter(function (t) { return now - t < 6000; }); lastNexts.push(now);
    if (lastNexts.length >= 6 && now - lastFast > 30000) { lastFast = now; setTimeout(function () { toast(rand(COPY.fast)); }, 600); }

    var old = history[idx], g = null;
    if (old && motionOK() && app.getAttribute("data-screen") === "game") g = ghostOf(old);
    flash(.38); Sound.shutter(); buzz(12);

    if (opts.p) commit(opts.p, { sent: !!opts.sent });
    else if (idx < history.length - 1 && !opts.fresh) idx++;
    else commit(pick(mode));
    mount(history[idx], true);

    if (g) {
      var x = thumbXform();
      anim(g, [{ transform: "none", borderRadius: "0px" }, { transform: "translate(" + x.x + "px," + x.y + "px) scale(" + x.s + ")", borderRadius: (10 / x.s) + "px" }],
        { duration: 560, delay: 60, easing: "cubic-bezier(.55,0,.25,1)", fill: "forwards" }).finished.then(function () { g.remove(); }, function () { g.remove(); });
    }
    if (S.hints < COPY.hints.length && history.length >= S.hints + 1) { var h = COPY.hints[S.hints++]; save(); setTimeout(function () { toast(h, 3200); }, 1100); }
    setTimeout(function () { busy = false; }, 340);
  }

  // Go back to the last shot: it grows out of the camera roll.
  function back() {
    if (busy || counting) return;
    if (idx <= 0) { toast(COPY.first); return; }
    busy = true;
    var prev = history[idx - 1];
    if (!motionOK()) { idx--; mount(prev); busy = false; return; }
    var cur = history[idx];
    idx--;
    mount(prev);
    // fly a ghost of the shot we're leaving down to the roll? No: grow the old one out instead.
    var g = ghostOf(prev), x = thumbXform();
    shot.style.visibility = "hidden";
    anim(g, [{ transform: "translate(" + x.x + "px," + x.y + "px) scale(" + x.s + ")", borderRadius: (10 / x.s) + "px" }, { transform: "none", borderRadius: "0px" }],
      { duration: 420, easing: "cubic-bezier(.2,.8,.2,1)" }).finished.then(done, done);
    function done() { g.remove(); shot.style.visibility = ""; busy = false; }
    Sound.soft();
    void cur;
  }

  /* ───────────── Mechanics ───────────── */
  var counting = false;
  function countdown() {
    var e = history[idx]; if (!e || counting) return;
    counting = true;
    var ov = $("#count");
    ov.classList.add("on");
    var steps = ["3", "2", "1"];
    var go = function (i) {
      if (!counting) return;
      if (i < steps.length) {
        ov.innerHTML = "<b>" + steps[i] + "</b>"; Sound.tick(); buzz(8);
        anim($("b", ov), [{ transform: "scale(1.35)", opacity: 0 }, { transform: "scale(1)", opacity: 1, offset: 0.25 }, { transform: "scale(.94)", opacity: 1 }], { duration: 640, easing: "cubic-bezier(.2,.8,.2,1)" });
        setTimeout(function () { go(i + 1); }, 650);
      } else {
        ov.innerHTML = '<b class="word">' + (e.p.k === "side" ? "Vote<em>!</em>" : "Point<em>!</em>") + "</b>";
        flash(.38); Sound.point(); buzz([30, 40, 30]);
        setTimeout(function () { end(); }, 950);
      }
    };
    function end() {
      counting = false; ov.classList.remove("on"); ov.innerHTML = "";
      e.done = true; if (history[idx] === e) { mount(e); }
    }
    ov.onclick = function () { if (counting) end(); };
    go(0);
  }

  shot.addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-act]"); if (!b) return;
    var e = history[idx], act = b.getAttribute("data-act");
    if (act === "reroll") shuffleWho(e);
    else if (act === "count") countdown();
    else if (act === "reveal") { e.shown = true; mount(e); flash(.25); Sound.shutter(); }
  });
  shot.addEventListener("contextmenu", function (ev) { ev.preventDefault(); });

  // Swipe the shot: left = next, right = back. Double-tap = save.
  var sw = null, lastTap = 0;
  shot.addEventListener("pointerdown", function (ev) {
    if (ev.target.closest("button")) return;
    sw = { x: ev.clientX, y: ev.clientY, t: Date.now(), id: ev.pointerId };
  });
  shot.addEventListener("pointerup", function (ev) {
    if (!sw || ev.pointerId !== sw.id) return;
    var dx = ev.clientX - sw.x, dy = ev.clientY - sw.y, dt = Date.now() - sw.t; sw = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.4 && dt < 700) { if (dx < 0) shoot(); else back(); return; }
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) {
      var now = Date.now();
      if (now - lastTap < 320) { lastTap = 0; toggleSave(); } else lastTap = now;
    }
  });

  /* ───────────── The shutter: hold to charge, release to fire ───────────── */
  (function () {
    var btn = $("#shutter"), armed = false;
    function arm(ev) {
      if (busy || counting) return;
      armed = true; btn.classList.add("charging"); frame.classList.add("arming"); Sound.charge(); buzz(4);
      try { btn.setPointerCapture(ev.pointerId); } catch (e) {}
    }
    function disarm() { armed = false; btn.classList.remove("charging"); frame.classList.remove("arming"); }
    btn.addEventListener("pointerdown", function (ev) { if (ev.pointerType === "mouse" && ev.button !== 0) return; arm(ev); });
    btn.addEventListener("pointerup", function () { if (!armed) return; disarm(); shoot(); });
    btn.addEventListener("pointercancel", disarm);
    btn.addEventListener("click", function (ev) { if (ev.detail === 0) shoot(); }); // keyboard
  })();

  /* ───────────── Save / share ───────────── */
  function toggleSave() {
    var e = history[idx]; if (!e) return;
    var i = S.kept.indexOf(e.p.id);
    if (i >= 0) { S.kept.splice(i, 1); toast(rand(COPY.unsaved)); }
    else { S.kept.unshift(e.p.id); toast(rand(COPY.saved)); buzz(10); Sound.soft(); flash(0.25); }
    save(); updateUI(); updateSavedCount();
  }
  function updateSavedCount() { $$(".saved-count").forEach(function (el) { el.textContent = S.kept.length; el.setAttribute("data-n", S.kept.length); }); }

  var SHARE_STYLE = ($('meta[name="est-share"]') || {}).content;
  function shareUrl(id) {
    var o = location.origin && location.origin !== "null" ? location.origin : "";
    if (SHARE_STYLE === "path") return o + "/q/" + id;
    if (SHARE_STYLE === "hash") return location.href.split("#")[0] + "#q-" + id;
    return o + location.pathname.replace(/\/q\/[A-Z]-\d+\/?$/, "/") + "?q=" + id;
  }
  function share() {
    var e = history[idx]; if (!e) return;
    var url = shareUrl(e.p.id), text = "“" + e.p.t + "”";
    if (navigator.share) navigator.share({ title: "Let’s not talk about work.", text: text, url: url }).catch(function (err) { if (err && err.name !== "AbortError") copy(url); });
    else copy(url);
  }
  function copy(str) {
    var ok = function () { toast(rand(COPY.copied)); };
    var fb = function () {
      var ta = document.createElement("textarea"); ta.value = str; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;top:-100px;opacity:0";
      document.body.appendChild(ta); ta.select(); var r = false; try { r = document.execCommand("copy"); } catch (e) {} ta.remove();
      if (r) ok(); else toast("Couldn’t copy. Here it is: " + str, 5000);
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(str).then(ok, fb); else fb();
  }

  /* ───────────── Screens ───────────── */
  function show(screen, push) {
    app.setAttribute("data-screen", screen);
    if (screen === "game" && push) { try { window.history.pushState({ lntaw: 1 }, ""); } catch (e) {} }
    if (screen === "moods") renderLanding();
  }
  window.addEventListener("popstate", function () {
    if (openSheet) { closeSheets(); return; }
    if (app.getAttribute("data-screen") === "game") show("moods");
    else show("landing");
  });
  function startMode(m, p) {
    mode = m; S.mode = m; save();
    closeSheets();
    var fromLanding = app.getAttribute("data-screen") !== "game";
    if (fromLanding) {
      show("game", true); shoot({ force: true, fresh: true, p: p });
    } else shoot({ force: true, fresh: true, p: p });
  }

  /* ───────────── Landing ───────────── */
  function rowHTML(k, where) {
    var I = info(k), h = new Date().getHours(), tag = "";
    if (where === "landing") {
      if (k === "A" && (h >= 21 || h < 4)) tag = "Open late";
      else if (S.count > 0 && S.mode === k && S.visits > 1) tag = "Last time";
    }
    var name = k === "A" ? "After Hours" : esc(I.name);
    var sw = k === "S" ? '<span class="row-sw"></span>' : '<span class="row-sw" data-m="' + k + '"><span class="light"></span><b>' + esc(KINDS[MODES[k].kind].name) + "</b></span>";
    var now = where === "sheet" && k === mode ? ' <span class="now">· playing</span>' : "";
    return '<button type="button" class="row" data-mood="' + k + '"><span class="row-name">' + name + "</span>" + sw +
      '<span class="row-line">' + esc(I.line) + now + (tag ? '<span class="tag">' + tag + "</span>" : "") + "</span></button>";
  }
  function renderMenu(el, where) { el.innerHTML = CORE.concat("S").map(function (k) { return rowHTML(k, where); }).join(""); }
  function renderLanding() { renderMenu($("#landingMenu"), "landing"); }
  function onRow(ev) {
    var b = ev.target.closest("[data-mood]"); if (!b) return;
    var k = b.getAttribute("data-mood");
    if (k === "S") { openS("mix"); return; }
    startMode(k);
  }
  $("#landingMenu").addEventListener("click", onRow);
  $("#sheetMenu").addEventListener("click", onRow);

  $("#startBtn").addEventListener("click", function () { show("moods"); });
  $("#moodBack").addEventListener("click", function () { show("landing"); });

  /* ───────────── Mix ───────────── */
  function renderMix() {
    $("#mixOpts").innerHTML = CORE.map(function (k) {
      return '<button type="button" class="mix-opt" data-m="' + k + '" data-mix="' + k + '" aria-pressed="' + (S.mix[k] ? "true" : "false") + '"><span class="light"></span>' +
        "<b>" + esc(MODES[k].name) + '</b><span class="tick"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span></button>';
    }).join("");
  }
  $("#mixOpts").addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-mix]"); if (!b) return;
    var k = b.getAttribute("data-mix");
    if (S.mix[k] && activeKeys("S").length === 1) { toast("Leave at least one in. Even we can’t make conversation out of nothing.", 2600); return; }
    S.mix[k] = !S.mix[k]; save(); b.setAttribute("aria-pressed", S.mix[k] ? "true" : "false");
  });
  $("#mixGo").addEventListener("click", function () { startMode("S"); });

  /* ───────────── Sheets ───────────── */
  var openSheet = null, lastFocus = null;
  function openS(name) {
    closeSheets(true);
    var sh = $("#sheet-" + name); if (!sh) return;
    if (name === "moods") renderMenu($("#sheetMenu"), "sheet");
    if (name === "saved") renderSaved();
    if (name === "mix") { S.mix.A = false; if (!CORE.some(function(k) { return S.mix[k]; })) S.mix.U = true; save(); renderMix(); }
    lastFocus = document.activeElement;
    var sc = $("#scrim"); sc.hidden = false; sh.hidden = false; void sh.offsetWidth;
    sc.classList.add("open"); sh.classList.add("open"); openSheet = sh;
  }
  function closeSheets(instant) {
    if (!openSheet) return;
    var sh = openSheet, sc = $("#scrim"); openSheet = null;
    sh.classList.remove("open"); sc.classList.remove("open");
    setTimeout(function () { if (!sh.classList.contains("open")) sh.hidden = true; if (!sc.classList.contains("open")) sc.hidden = true; }, instant ? 0 : 340);
    if (lastFocus && lastFocus.focus) try { lastFocus.focus({ preventScroll: true }); } catch (e) {}
  }
  $("#scrim").addEventListener("click", function () { closeSheets(); });
  document.addEventListener("click", function (ev) { var o = ev.target.closest("[data-open]"); if (o) openS(o.getAttribute("data-open")); });
  $$(".sheet").forEach(function (sh) {
    var y0 = null;
    sh.addEventListener("touchstart", function (ev) { y0 = sh.scrollTop <= 0 ? ev.touches[0].clientY : null; }, { passive: true });
    sh.addEventListener("touchend", function (ev) { if (y0 !== null && ev.changedTouches[0].clientY - y0 > 80) closeSheets(); y0 = null; }, { passive: true });
  });
  function renderSaved() {
    var list = $("#savedList");
    if (!S.kept.length) {
      list.innerHTML = '<li class="saved-empty">Nothing yet. Double-tap a shot, or tap the heart, when a question earns it.</li>';
      $("#savedSub").textContent = "The good ones live here.";
      return;
    }
    $("#savedSub").textContent = S.kept.length + (S.kept.length === 1 ? " question" : " questions") + " worth asking again. Tap one to put it back on the table.";
    list.innerHTML = S.kept.map(function (id) {
      var p = BYID[id];
      return '<li class="saved-item" data-m="' + p.m + '"><span class="light"></span><button type="button" class="saved-open" data-sopen="' + id + '"><small>' + esc(KINDS[p.k].name) + " · " + esc(MODES[p.m].name) + "</small><span>" + esc(p.t) + "</span></button>" +
        '<button type="button" class="saved-del" data-sdel="' + id + '" aria-label="Remove from saved">×</button></li>';
    }).join("");
  }
  $("#savedList").addEventListener("click", function (ev) {
    var o = ev.target.closest("[data-sopen]"), d = ev.target.closest("[data-sdel]");
    if (d) { var id = d.getAttribute("data-sdel"); S.kept = S.kept.filter(function (x) { return x !== id; }); save(); renderSaved(); updateSavedCount(); updateUI(); return; }
    if (o) { var p = BYID[o.getAttribute("data-sopen")]; startMode(p.m, p); }
  });

  /* ───────────── Controls ───────────── */
  $("#thumb").addEventListener("click", back);
  $("#keepBtn").addEventListener("click", toggleSave);
  $("#shareBtn").addEventListener("click", share);
  $("#homeBtn").addEventListener("click", function () {
    if (window.history.state && window.history.state.lntaw) { try { window.history.back(); return; } catch (e) {} }
    show("moods");
  });
  function setSoundUI() { $$(".sound-toggle").forEach(function (b) { b.setAttribute("aria-pressed", S.sound ? "true" : "false"); b.textContent = S.sound ? "Sound on" : "Sound off"; }); }
  document.addEventListener("click", function (ev) {
    if (!ev.target.closest(".sound-toggle")) return;
    S.sound = !S.sound; save(); setSoundUI();
    toast(S.sound ? "Sound on. Shutter clicks only." : "Sound off. Probably wise."); Sound.soft();
  });
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape") { if (openSheet) closeSheets(); else if (app.dataset.screen === "moods") show("landing"); return; }
    if (counting || openSheet || app.getAttribute("data-screen") !== "game" || ev.metaKey || ev.ctrlKey || ev.altKey) return;
    var tag = (ev.target.tagName || "").toLowerCase();
    if (ev.key === "ArrowRight" || (ev.key === " " && tag !== "button")) { ev.preventDefault(); shoot(); }
    else if (ev.key === "ArrowLeft") { ev.preventDefault(); back(); }
    else if (ev.key === "k") toggleSave();
    else if (ev.key === "s") share();
    else if (ev.key === "m") openS("moods");
  });

  /* ───────────── Viewport ───────────── */
  if (!(window.CSS && CSS.supports && CSS.supports("height", "100dvh"))) {
    var setVH = function () { document.documentElement.style.setProperty("--app-h", window.innerHeight + "px"); };
    setVH(); window.addEventListener("resize", setVH);
  }
  var rT;
  window.addEventListener("resize", function () { clearTimeout(rT); rT = setTimeout(function () { if (history[idx]) fit(frame); }, 80); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (history[idx]) fit(frame); });

  /* ───────────── Boot ───────────── */
  setSoundUI(); updateSavedCount(); renderLanding();
  function sharedId() {
    var meta = ($('meta[name="est-q"]') || {}).content;
    if (meta && BYID[meta]) return meta;
    var m = location.pathname.match(/\/q\/([A-Za-z]-\d{3})\/?$/); if (m) return m[1].toUpperCase();
    var q = new URLSearchParams(location.search).get("q") || (location.hash.match(/q[=-]([A-Za-z]-\d{3})/) || [])[1];
    return q ? q.toUpperCase() : null;
  }
  var sid = sharedId();
  if (sid) {
    try { window.history.replaceState(null, "", location.pathname.replace(/\/q\/[A-Za-z]-\d+\/?$/, "/")); } catch (e) {}
    var sp = BYID[sid];
    requestAnimationFrame(function () {
      if (sp) { mode = sp.m; S.mode = sp.m; save(); app.setAttribute("data-screen", "game"); try { window.history.pushState({ lntaw: 1 }, ""); } catch (e) {} shoot({ force: true, fresh: true, p: sp, sent: true }); }
      else { startMode(mode); toast("That shot’s gone missing. Here’s a fresh one."); }
    });
  }
})();
