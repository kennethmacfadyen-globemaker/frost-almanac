/* The Frost Almanac — client-side engine. No server, no keys, no tracking. */
(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };
  var UNLOCK_KEY = "frostalmanac_unlocked";
  var MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  var MONTHS_SHORT = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

  function getJSON(url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error("The weather archive answered " + r.status + ".");
      return r.json();
    });
  }

  /* ---------- date helpers ---------- */
  function parseISO(s) { return new Date(s + "T12:00:00Z"); }
  function doy(d) {
    var start = Date.UTC(d.getUTCFullYear(), 0, 0);
    return Math.round((d.getTime() - start) / 86400000);
  }
  function fromDoy(year, n) { return new Date(Date.UTC(year, 0, n, 12)); }
  function fmtDate(d) { return d.getUTCDate() + " " + MONTHS[d.getUTCMonth()]; }
  function addDays(d, n) { return new Date(d.getTime() + n * 86400000); }
  function yearFrac(d) { // position within a calendar year, 0..1, by month/day only
    return (doy(d) - 1) / 366;
  }

  function mean(a) { return a.reduce(function (s, v) { return s + v; }, 0) / a.length; }
  function std(a) {
    if (a.length < 2) return 0;
    var m = mean(a);
    return Math.sqrt(a.reduce(function (s, v) { return s + (v - m) * (v - m); }, 0) / (a.length - 1));
  }

  /* ---------- frost statistics ---------- */
  // Returns {last: {mean:Date, sd, years}, first: {...}, frostYears, totalYears, frostFree}
  function frostStats(times, tmins, lat) {
    var south = lat < 0;
    var byDate = {};
    for (var i = 0; i < times.length; i++) byDate[times[i]] = tmins[i];

    var years = {};
    Object.keys(byDate).forEach(function (iso) {
      var t = byDate[iso];
      if (t === null || t === undefined || t > 0) return;
      var d = parseISO(iso);
      var y = d.getUTCFullYear(), m = d.getUTCMonth(); // 0-based
      var seasonYear, phase;
      if (!south) { seasonYear = y; phase = m < 6 ? "spring" : "autumn"; }
      else {
        if (m >= 6) { seasonYear = y; phase = "spring"; }          // Jul–Dec: their spring side
        else { seasonYear = y - 1; phase = "autumn"; }             // Jan–Jun: autumn of prior season
      }
      var rec = years[seasonYear] || (years[seasonYear] = {});
      if (phase === "spring") {
        if (!rec.last || d > rec.last) rec.last = d;
      } else {
        if (!rec.first || d < rec.first) rec.first = d;
      }
    });

    var startYear = parseISO(times[0]).getUTCFullYear();
    var endYear = parseISO(times[times.length - 1]).getUTCFullYear();
    var totalYears = endYear - startYear + (south ? 0 : 1);

    var lastDoys = [], firstDoys = [];
    Object.keys(years).forEach(function (y) {
      // skip partial edge seasons for the south
      if (south && (+y < startYear || +y >= endYear)) return;
      if (years[y].last) lastDoys.push(doy(years[y].last));
      if (years[y].first) firstDoys.push(doy(years[y].first));
    });

    function pack(doys, cautiousSign) {
      if (doys.length < 3) return null;
      var m = mean(doys), s = std(doys);
      var refYear = new Date().getUTCFullYear();
      return {
        mean: fromDoy(refYear, Math.round(m)),
        cautious: fromDoy(refYear, Math.round(m + cautiousSign * s)),
        sd: Math.round(s), years: doys.length
      };
    }
    var frostYears = Math.max(lastDoys.length, firstDoys.length);
    return {
      last: pack(lastDoys, +1),     // cautious = later than average
      first: pack(firstDoys, -1),   // cautious = earlier than average
      frostYears: frostYears, totalYears: totalYears,
      frostFree: frostYears === 0, rare: frostYears > 0 && frostYears <= 3,
      south: south
    };
  }

  /* ---------- calendar ---------- */
  var ACT_META = {
    si: { label: "Sow under cover", cls: "si" },
    so: { label: "Sow outside", cls: "so" },
    po: { label: "Plant out", cls: "po" },
    h:  { label: "Harvest", cls: "h" }
  };

  function anchorDates(stats) {
    var refYear = new Date().getUTCFullYear();
    var south = stats.south;
    var L = stats.last ? stats.last.mean : fromDoy(refYear, south ? 245 : 60);   // fallback: 1 Sep / 1 Mar
    var F = stats.first ? stats.first.mean : addDays(L, 26 * 7);
    return { L: L, F: F };
  }

  function actRange(act, anchors) {
    var a = anchors[act.from[0]], b = anchors[act.to[0]];
    return { start: addDays(a, act.from[1] * 7), end: addDays(b, act.to[1] * 7 + 6) };
  }

  // Split a range into calendar-year bars by month/day position (year-agnostic)
  function rangeBars(start, end) {
    var bars = [];
    var s = yearFrac(start), e = yearFrac(end);
    var spanDays = (end - start) / 86400000;
    if (spanDays >= 360) return [{ x: 0, w: 1 }];
    if (e >= s) bars.push({ x: s, w: e - s });
    else { bars.push({ x: s, w: 1 - s }); bars.push({ x: 0, w: e }); }
    return bars.filter(function (b) { return b.w > 0.004; });
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  function renderCalendar(stats) {
    var anchors = anchorDates(stats);
    var unlocked = isUnlocked();
    var crops = unlocked ? CROPS : CROPS.filter(function (c) { return c.free; });
    var todayX = yearFrac(new Date()) * 100;

    var html = '<div class="cal-months"><span></span>' +
      MONTHS_SHORT.map(function (m) { return "<span>" + m + "</span>"; }).join("") + "</div>";

    crops.forEach(function (crop) {
      var bars = "";
      crop.acts.forEach(function (act) {
        var r = actRange(act, anchors);
        rangeBars(r.start, r.end).forEach(function (b) {
          bars += '<div class="cal-bar ' + ACT_META[act.t].cls + '" style="left:' +
            (b.x * 100).toFixed(2) + "%;width:" + (b.w * 100).toFixed(2) +
            '%" title="' + ACT_META[act.t].label + " — " + esc(crop.name) + '"></div>';
        });
      });
      html += '<div class="cal-row"><div class="cal-name">' + esc(crop.name) +
        '<span class="grp">' + esc(crop.group) + "</span></div>" +
        '<div class="cal-track"><div class="cal-gridlines">' +
        "<i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>" +
        bars + '<div class="cal-today" style="left:' + todayX.toFixed(2) + '%"></div></div></div>';
    });
    $("cal-chart").innerHTML = html;

    $("cal-lock").hidden = unlocked;
    $("month-jobs").hidden = !unlocked;
    if (unlocked) renderMonthJobs(anchors);
  }

  function renderMonthJobs(anchors) {
    var now = new Date();
    var items = [];
    CROPS.forEach(function (crop) {
      crop.acts.forEach(function (act) {
        var r = actRange(act, anchors);
        // compare by month/day position with wrap handling
        var s = yearFrac(r.start), e = yearFrac(r.end), t = yearFrac(now);
        var inRange = e >= s ? (t >= s && t <= e) : (t >= s || t <= e);
        if (inRange) items.push({ verb: ACT_META[act.t].label, crop: crop.name, note: crop.note });
      });
    });
    var order = ["Sow under cover", "Sow outside", "Plant out", "Harvest"];
    items.sort(function (a, b) { return order.indexOf(a.verb) - order.indexOf(b.verb); });
    $("month-jobs-title").textContent = "This month in your garden — " + MONTHS[now.getUTCMonth()];
    $("month-jobs-list").innerHTML = items.length
      ? items.map(function (i) {
          return '<li><span class="verb">' + esc(i.verb) + "</span> — " + esc(i.crop) + "</li>";
        }).join("")
      : "<li>A quiet month. Sharpen the tools, order seed, read by the fire.</li>";
  }

  /* ---------- outlook ---------- */
  function renderOutlook(fc) {
    var t = fc.daily.time, v = fc.daily.temperature_2m_min;
    var strip = "", firstFrost = null, chillDays = 0;
    for (var i = 0; i < t.length; i++) {
      if (v[i] === null || v[i] === undefined) continue; // API pads trailing days with null
      var d = parseISO(t[i]);
      var cls = v[i] <= 0 ? "frost" : v[i] < 3 ? "chill" : "";
      if (cls === "frost" && !firstFrost) firstFrost = d;
      if (cls) chillDays++;
      strip += '<div class="day-cell ' + cls + '"><span class="d">' +
        MONTHS_SHORT[d.getUTCMonth()] + " " + d.getUTCDate() + '</span><span class="t">' +
        (v[i] <= 0 ? "✳ " : "") + Math.round(v[i]) + "°</span></div>";
    }
    $("outlook-strip").innerHTML = strip;
    $("outlook-verdict").textContent = firstFrost
      ? "Frost is forecast for the night of " + fmtDate(firstFrost) + " — shelter anything tender."
      : chillDays > 0
        ? "No air frost in sight, but " + chillDays + (chillDays === 1 ? " night dips" : " nights dip") + " below 3 °C — keep fleece to hand."
        : "Not a whisper of frost in the next sixteen days.";
  }

  /* ---------- dates panel ---------- */
  function renderDates(stats, place) {
    $("place-name").textContent = place.name;
    $("place-meta").textContent = [place.admin1, place.country].filter(Boolean).join(", ") +
      " · " + Math.abs(place.latitude).toFixed(2) + "°" + (place.latitude >= 0 ? "N" : "S") +
      ", elevation " + Math.round(place.elevation || 0) + " m";

    if (stats.frostFree) {
      $("last-frost").textContent = "None";
      $("first-frost").textContent = "None";
      $("season-len").textContent = "All year";
      $("last-frost-sub").textContent = "No air frost recorded in ten years";
      $("first-frost-sub").textContent = "No air frost recorded in ten years";
      $("season-sub").textContent = "A garden without winter";
      $("dates-note").textContent = "Your climate is effectively frost-free. The calendar below is anchored to early spring as a starting rhythm — you have far more latitude than most.";
      return;
    }
    var L = stats.last, F = stats.first;
    $("last-frost").textContent = L ? fmtDate(L.mean) : "—";
    $("last-frost-sub").textContent = L ? "cautious gardeners wait until " + fmtDate(L.cautious) + " (± " + L.sd + " days over " + L.years + " years)" : "too few frosts to average";
    $("first-frost").textContent = F ? fmtDate(F.mean) : "—";
    $("first-frost-sub").textContent = F ? "plan tender harvests before " + fmtDate(F.cautious) + " to be safe" : "too few frosts to average";
    if (L && F) {
      var days = Math.round((F.mean - L.mean) / 86400000);
      if (days < 0) days += 365;
      $("season-len").textContent = days + " days";
      $("season-sub").textContent = "between average frosts — your growing window";
    } else {
      $("season-len").textContent = "Long";
      $("season-sub").textContent = "frost is a rare visitor here";
    }
    $("dates-note").textContent = stats.rare
      ? "Frost visits your garden only occasionally — " + stats.frostYears + " of the last " + stats.totalYears + " years saw an air frost. Treat the dates as a light caution rather than a rule."
      : "Averaged from " + stats.totalYears + " years of nightly records at your coordinates. An air frost is a night at or below 0 °C at two metres; ground frost can strike a degree or two sooner.";
  }

  /* ---------- unlock ---------- */
  function isUnlocked() {
    try { return localStorage.getItem(UNLOCK_KEY) === "yes"; } catch (e) { return false; }
  }
  function applyOfferState() {
    var b = $("offer-unlock-btn");
    if (b && isUnlocked()) { b.textContent = "✓ The full almanac is open on this device"; b.disabled = true; }
  }

  /* ---------- search flow ---------- */
  var lastStats = null, searching = false;

  function setStatus(html, isError) {
    var el = $("result-status");
    el.innerHTML = html;
    el.className = "result-status" + (isError ? " error" : "");
    el.hidden = false;
    $("result").hidden = false;
    $("result-body").hidden = true;
  }

  function consult(place) {
    if (searching) return;
    searching = true;
    $("place-btn").disabled = true;
    $("place-suggest").hidden = true;
    setStatus('<span class="quill"></span>Reading ten years of nights over ' + esc(place.name) + "…");
    $("result").scrollIntoView({ behavior: "smooth", block: "start" });

    var y = new Date().getUTCFullYear();
    var archiveURL = "https://archive-api.open-meteo.com/v1/archive?latitude=" + place.latitude +
      "&longitude=" + place.longitude + "&start_date=" + (y - 10) + "-01-01&end_date=" + (y - 1) +
      "-12-31&daily=temperature_2m_min&timezone=auto";
    var forecastURL = "https://api.open-meteo.com/v1/forecast?latitude=" + place.latitude +
      "&longitude=" + place.longitude + "&daily=temperature_2m_min&forecast_days=16&timezone=auto";

    Promise.all([getJSON(archiveURL), getJSON(forecastURL)]).then(function (res) {
      var stats = frostStats(res[0].daily.time, res[0].daily.temperature_2m_min, place.latitude);
      lastStats = stats;
      renderDates(stats, place);
      renderOutlook(res[1]);
      renderCalendar(stats);
      $("result-status").hidden = true;
      $("result-body").hidden = false;
      try { history.replaceState(null, "", "?q=" + encodeURIComponent(place.name)); } catch (e) {}
    }).catch(function (err) {
      setStatus("The archive is unreachable just now (" + esc(err.message) + "). Do try again in a moment.", true);
    }).finally(function () {
      searching = false;
      $("place-btn").disabled = false;
    });
  }

  function geocode(q) {
    return getJSON("https://geocoding-api.open-meteo.com/v1/search?name=" +
      encodeURIComponent(q) + "&count=6&language=en").then(function (d) { return d.results || []; });
  }

  /* ---------- suggestions ---------- */
  var sugTimer = null, sugPlaces = [];
  function onPlaceInput() {
    clearTimeout(sugTimer);
    var q = $("place-input").value.trim();
    if (q.length < 2) { $("place-suggest").hidden = true; return; }
    sugTimer = setTimeout(function () {
      geocode(q).then(function (places) {
        sugPlaces = places;
        var ul = $("place-suggest");
        if (!places.length) { ul.hidden = true; return; }
        ul.innerHTML = places.map(function (p, i) {
          var sub = [p.admin1, p.country].filter(Boolean).join(", ");
          return '<li data-i="' + i + '">' + esc(p.name) +
            (sub ? ' <span class="sub">— ' + esc(sub) + "</span>" : "") + "</li>";
        }).join("");
        ul.hidden = false;
      }).catch(function () {});
    }, 250);
  }

  /* ---------- parallax & reveal ---------- */
  function initMotion() {
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduced) {
      var layers = document.querySelectorAll(".hero-art .layer");
      var ticking = false;
      window.addEventListener("scroll", function () {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(function () {
          var yv = window.scrollY;
          layers.forEach(function (l) {
            l.style.transform = "translateY(" + (yv * parseFloat(l.dataset.speed)).toFixed(1) + "px)";
          });
          ticking = false;
        });
      }, { passive: true });
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { threshold: 0.12 });
    document.querySelectorAll(".method-item, .offer-card, .dates-panel, .outlook, .calendar").forEach(function (el) {
      el.classList.add("reveal");
      io.observe(el);
    });
  }

  /* ---------- wire up ---------- */
  document.addEventListener("DOMContentLoaded", function () {
    var now = new Date();
    $("masthead-date").textContent = "Vol. I — " + MONTHS[now.getUTCMonth()] + " " + now.getUTCFullYear();

    $("place-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var q = $("place-input").value.trim();
      if (!q) return;
      if (sugPlaces.length && sugPlaces[0].name.toLowerCase() === q.toLowerCase()) { consult(sugPlaces[0]); return; }
      setStatus('<span class="quill"></span>Finding ' + esc(q) + " on the map…");
      geocode(q).then(function (places) {
        if (!places.length) { setStatus("The gazetteer doesn't know “" + esc(q) + "” — try the nearest town.", true); return; }
        $("place-input").value = places[0].name;
        consult(places[0]);
      }).catch(function (err) { setStatus(esc(err.message), true); });
    });
    $("place-input").addEventListener("input", onPlaceInput);
    $("place-suggest").addEventListener("click", function (e) {
      var li = e.target.closest("li");
      if (!li) return;
      var p = sugPlaces[+li.dataset.i];
      $("place-input").value = p.name;
      $("place-suggest").hidden = true;
      consult(p);
    });
    document.addEventListener("click", function (e) {
      if (!e.target.closest(".place-form")) $("place-suggest").hidden = true;
    });

    function openVeil() { $("unlock-veil").hidden = false; }
    function closeVeil() { $("unlock-veil").hidden = true; }
    $("unlock-btn") && $("unlock-btn").addEventListener("click", openVeil);
    $("offer-unlock-btn").addEventListener("click", openVeil);
    $("veil-close").addEventListener("click", closeVeil);
    $("unlock-veil").addEventListener("click", function (e) { if (e.target === $("unlock-veil")) closeVeil(); });
    $("veil-confirm").addEventListener("click", function () {
      try { localStorage.setItem(UNLOCK_KEY, "yes"); } catch (e) {}
      closeVeil();
      applyOfferState();
      if (lastStats) renderCalendar(lastStats);
    });

    $("print-btn").addEventListener("click", function () { window.print(); });
    $("again-btn").addEventListener("click", function () {
      $("place-input").focus();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    applyOfferState();
    initMotion();

    var q = new URLSearchParams(location.search).get("q");
    if (q) {
      $("place-input").value = q;
      geocode(q).then(function (places) { if (places.length) consult(places[0]); });
    }
  });
})();
