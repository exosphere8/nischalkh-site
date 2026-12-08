// A small flying unicorn that crosses the page about every 3 minutes,
// leaving gold sparkles. Click or tap it and it powers up: a quick jump,
// a golden glow, then a dash off the screen with streaks of light. It is
// decoration only: hidden from screen readers, and it stays away for
// anyone who has asked their device for reduced motion. Add ?unicorn to
// a page address to make it fly straight away.
(function () {
  var calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (calm.matches) return;

  var EVERY = 3 * 60 * 1000; // 3 minutes
  var FLIGHT = 9000; // one crossing takes 9 seconds
  var KEY = "unicorn-last-flight";
  var JUMP = 280; // the hop before the dash, in milliseconds
  var DASH = 650; // the dash itself

  var SVG =
    '<svg aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 160"> <defs> <linearGradient id="u-mane" x1="0" y1="0" x2="1" y2="1"> <stop offset="0" stop-color="#F7C462"/> <stop offset="1" stop-color="#E39A2B"/> </linearGradient> <linearGradient id="u-horn" x1="0" y1="1" x2="1" y2="0"> <stop offset="0" stop-color="#E39A2B"/> <stop offset="1" stop-color="#FFE3A3"/> </linearGradient> <linearGradient id="u-wing" x1="0" y1="1" x2="0" y2="0"> <stop offset="0" stop-color="#FFFFFF"/> <stop offset="1" stop-color="#F3E6C8"/> </linearGradient> </defs> <g stroke="#0B4F5C" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"> <path d="M58 84 C40 80 30 92 18 88 C26 100 14 112 4 110 C22 122 44 108 50 96 C46 108 40 118 30 124 C52 122 62 104 64 92 Z" fill="url(#u-mane)"/> <g class="u-wing-back"> <path d="M112 70 C104 40 86 22 66 14 C74 26 72 34 66 38 C80 42 84 52 82 58 C92 60 98 66 104 74 Z" fill="#E9DDC2" opacity="0.9"/> </g> <path d="M70 92 C62 104 54 110 44 112" fill="none" stroke-width="9" stroke="#0B4F5C"/> <path d="M70 92 C62 104 54 110 44 112" fill="none" stroke-width="5.5" stroke="#FFFDF8"/> <path d="M80 96 C78 110 70 118 60 122" fill="none" stroke-width="9" stroke="#0B4F5C"/> <path d="M80 96 C78 110 70 118 60 122" fill="none" stroke-width="5.5" stroke="#FFFDF8"/> <path d="M132 94 C140 104 150 104 156 112" fill="none" stroke-width="9" stroke="#0B4F5C"/> <path d="M132 94 C140 104 150 104 156 112" fill="none" stroke-width="5.5" stroke="#FFFDF8"/> <path d="M122 98 C124 110 134 114 140 122" fill="none" stroke-width="9" stroke="#0B4F5C"/> <path d="M122 98 C124 110 134 114 140 122" fill="none" stroke-width="5.5" stroke="#FFFDF8"/> <circle cx="44" cy="112" r="3.6" fill="#F4B03E"/> <circle cx="60" cy="122" r="3.6" fill="#F4B03E"/> <circle cx="156" cy="112" r="3.6" fill="#F4B03E"/> <circle cx="140" cy="122" r="3.6" fill="#F4B03E"/> <path d="M60 84 C60 70 78 64 100 66 C112 67 122 66 130 60 C136 50 140 40 150 32 C160 26 172 28 178 36 C184 44 190 50 196 58 C199 63 196 68 190 68 C182 68 176 64 170 60 C166 66 160 74 154 84 C148 96 134 102 114 102 C90 103 62 100 60 84 Z" fill="#FFFDF8"/> <path d="M160 30 L163 16 L170 29 Z" fill="#FFFDF8"/> <g class="u-horn"><path d="M168 30 L186 6 L174 33 Z" fill="url(#u-horn)" stroke="#C98A22" stroke-width="1.5"/> <path d="M171 27 L179 25 M174 21 L181 19 M177 15 L183 14" stroke="#C98A22" stroke-width="1.2"/><path class="u-horn-shine" d="M172 27 L183 10" stroke="#FFFFFF" stroke-width="2.2" fill="none"/></g> <path d="M158 30 C150 28 142 34 138 42 C132 40 128 46 128 52 C122 52 118 58 120 64 C126 62 132 58 134 54 C138 56 142 52 144 48 C148 50 152 46 154 42 C158 42 160 36 158 30 Z" fill="url(#u-mane)"/> <circle cx="176" cy="42" r="2.6" fill="#06323C" stroke="none"/> <circle cx="177" cy="41" r="0.9" fill="#FFFFFF" stroke="none"/> <path d="M186 64 C188 65 191 65 193 63" fill="none" stroke-width="1.4"/> <circle cx="192" cy="58" r="1.1" fill="#0B4F5C" stroke="none"/> <ellipse cx="180" cy="52" rx="4" ry="2.6" fill="#F7C462" opacity="0.45" stroke="none"/> <g class="u-wing-front"> <path d="M100 70 C96 42 104 18 124 2 C122 16 128 22 136 24 C128 30 130 38 138 42 C130 46 128 52 132 58 C122 60 112 66 106 76 Z" fill="url(#u-wing)"/> <path d="M108 66 C108 48 114 30 124 14 M114 66 C118 52 124 42 132 34 M118 68 C122 60 126 54 132 50" fill="none" stroke="#E3C98E" stroke-width="1.4"/> </g> </g> <path class="u-glint" d="M186 -6 L188.5 3.5 L198 6 L188.5 8.5 L186 18 L183.5 8.5 L174 6 L183.5 3.5 Z" fill="#FFF6D8" stroke="#F4B03E" stroke-width="1"/></svg>';

  function lastFlight() {
    try {
      return Number(localStorage.getItem(KEY)) || 0;
    } catch (e) {
      return 0;
    }
  }

  function remember(time) {
    try {
      localStorage.setItem(KEY, String(time));
    } catch (e) {
      /* private mode: the unicorn just forgets */
    }
  }

  function sparkle(x, y) {
    var s = document.createElement("span");
    s.className = "u-spark";
    var size = 5 + Math.random() * 7;
    s.style.width = s.style.height = size + "px";
    s.style.left = x + (Math.random() * 16 - 8) + "px";
    s.style.top = y + (Math.random() * 16 - 8) + "px";
    s.addEventListener("animationend", function () {
      s.remove();
    });
    document.body.appendChild(s);
  }

  // One streak of light left behind during the dash.
  function streak(x, y) {
    var s = document.createElement("span");
    s.className = "u-streak";
    s.style.width = 50 + Math.random() * 90 + "px";
    s.style.left = x + "px";
    s.style.top = y + (Math.random() * 40 - 20) + "px";
    s.addEventListener("animationend", function () {
      s.remove();
    });
    document.body.appendChild(s);
  }

  function fly() {
    remember(Date.now());
    var u = document.createElement("div");
    u.className = "unicorn";
    u.setAttribute("aria-hidden", "true");
    u.innerHTML = SVG;
    document.body.appendChild(u);

    var w = u.offsetWidth;
    var vw = window.innerWidth;
    var baseY = window.innerHeight * (0.12 + Math.random() * 0.4);
    var start = null;
    var lastSpark = 0;
    var dash = null; // set when someone clicks the unicorn
    var x = -w;
    var y = baseY;

    u.addEventListener("pointerdown", function () {
      if (dash) return;
      dash = { at: performance.now(), x: x, y: y };
      u.classList.add("u-powered");
    });

    function frame(now) {
      if (start === null) start = now;
      if (dash) {
        var d = now - dash.at;
        if (d < JUMP) {
          // A quick hop up and back down, nose raised.
          var hop = Math.sin((d / JUMP) * Math.PI);
          x = dash.x - hop * 10;
          y = dash.y - hop * 46;
          u.style.transform =
            "translate(" + x + "px," + y + "px) rotate(" + -14 * hop + "deg)";
        } else {
          // Then it shoots off to the right, faster and faster.
          var p = Math.min((d - JUMP) / DASH, 1);
          x = dash.x + p * p * (vw + w - dash.x);
          y = dash.y - p * 30;
          u.style.transform =
            "translate(" + x + "px," + y + "px) rotate(-4deg) scaleX(1.12)";
          streak(x - 20, y + w * 0.35);
          if (p >= 1) {
            u.remove();
            return;
          }
        }
        requestAnimationFrame(frame);
        return;
      }
      var t = (now - start) / FLIGHT;
      if (t >= 1) {
        u.remove();
        return;
      }
      x = -w + t * (vw + 2 * w);
      var wave = Math.sin(t * Math.PI * 4);
      y = baseY + wave * 22;
      var tilt = Math.cos(t * Math.PI * 4) * -7;
      u.style.transform =
        "translate(" + x + "px," + y + "px) rotate(" + tilt + "deg)";
      if (now - lastSpark > 70) {
        lastSpark = now;
        sparkle(x + w * 0.12, y + w * 0.4);
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    schedule(EVERY);
  }

  // Waits until the tab is visible, so nobody misses it.
  function flyWhenVisible() {
    if (document.visibilityState === "visible") {
      fly();
      return;
    }
    document.addEventListener("visibilitychange", function onShow() {
      if (document.visibilityState !== "visible") return;
      document.removeEventListener("visibilitychange", onShow);
      fly();
    });
  }

  function schedule(wait) {
    setTimeout(flyWhenVisible, wait);
  }

  if (/[?&]unicorn\b/.test(location.search)) {
    schedule(500);
  } else {
    var since = Date.now() - lastFlight();
    schedule(Math.max(4000, EVERY - since));
  }
})();
