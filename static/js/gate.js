// "Wanna know me?" The first thing a new visitor sees.
//   Yes: the question fades away and the site opens.
//   No:  a unicorn war breaks out. Five gold unicorns (my teal, gold and
//        cream) against five dark ones (silver, black mane, diamond
//        horn). Lasers fly from the horns, hit unicorns shatter into
//        shards, and the winner is random. Then the question comes back.
// It shows once per browser, and never when someone opens a shared link
// such as /#projects. The tiny script in head.html decides that before
// the page paints, so the site never flashes behind it.
(function () {
  var root = document.documentElement;
  var gate = document.getElementById("gate");
  if (!gate || !root.classList.contains("gate-open")) return;

  var KEY = "nk-gate";
  var card = gate.querySelector(".gate-card");
  var question = gate.querySelector(".gate-q");
  var banner = gate.querySelector(".gate-banner");
  var skip = gate.querySelector(".gate-skip");
  var canvas = gate.querySelector(".gate-war");
  var ctx = canvas.getContext("2d");
  var calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var buttons = Array.prototype.slice.call(gate.querySelectorAll("button"));

  // ---------- opening and closing ----------

  function open() {
    var yes = gate.querySelector('[data-gate="yes"]');
    if (yes) yes.focus();
  }

  function close() {
    try {
      localStorage.setItem(KEY, "1");
    } catch (e) {
      /* private mode: they may see the question again next time */
    }
    stop();
    gate.classList.add("gate-leaving");
    setTimeout(
      function () {
        root.classList.remove("gate-open");
        gate.remove();
        var first = document.querySelector(".tabs [aria-current]");
        if (first) first.focus({ preventScroll: true });
      },
      calm ? 0 : 450,
    );
  }

  gate.addEventListener("click", function (e) {
    var b = e.target.closest("[data-gate]");
    if (!b) return;
    if (b.dataset.gate === "yes") close();
    else if (b.dataset.gate === "no") war();
    else if (b.dataset.gate === "skip") finish(true);
  });

  // Keep the keyboard inside the question while it is open.
  gate.addEventListener("keydown", function (e) {
    if (e.key !== "Tab") return;
    var live = buttons.filter(function (b) {
      return !b.hidden && b.offsetParent !== null;
    });
    if (!live.length) return;
    var i = live.indexOf(document.activeElement);
    var next = e.shiftKey ? i - 1 : i + 1;
    if (next < 0) next = live.length - 1;
    if (next >= live.length) next = 0;
    e.preventDefault();
    live[next].focus();
  });

  // ---------- the war ----------

  var TEAMS = {
    gold: {
      laser: "#F4B03E",
      glow: "rgba(244, 176, 62, 0.55)",
      shards: ["#F4B03E", "#F7C462", "#FFFDF8", "#E39A2B", "#0E5C6A"],
      win: "Gold wins!",
    },
    dark: {
      laser: "#8FE3FF",
      glow: "rgba(143, 227, 255, 0.55)",
      shards: ["#C9CED6", "#8FE3FF", "#FFFFFF", "#2A2D33", "#9AA1AB"],
      win: "The dark side wins!",
    },
  };
  // Horn tip inside the sprite, as a share of its width and height.
  var HORN = { x: 0.775, y: 0.094 };

  var W, H, dpr, size, units, beams, shards, flashes, pieces, plan, raf, t0;
  var shake = 0;
  var winner = null;
  var ended = false;
  var sprites = {};

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = gate.clientWidth;
    H = gate.clientHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    size = Math.max(70, Math.min(150, W * 0.11));
  }

  function loadSprites(done) {
    var need = 4;
    ["gold", "dark"].forEach(function (team) {
      sprites[team] = [0, 1].map(function (wing) {
        var img = window.NKUnicorn.sprite(team, wing, size * dpr);
        img.onload = img.onerror = function () {
          need -= 1;
          if (need === 0) done();
        };
        return img;
      });
    });
  }

  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var x = a[i];
      a[i] = a[j];
      a[j] = x;
    }
    return a;
  }

  function makeArmy() {
    units = [];
    ["gold", "dark"].forEach(function (team) {
      for (var i = 0; i < 5; i++) {
        var left = team === "gold";
        var col = i % 2;
        var tx = left
          ? W * (0.1 + col * 0.13) + size / 2
          : W * (0.9 - col * 0.13) - size / 2;
        units.push({
          team: team,
          flip: !left,
          x: left ? -size * (1 + i * 0.4) : W + size * (1 + i * 0.4),
          y: H * (0.18 + i * 0.15),
          sx: left ? -size * (1 + i * 0.4) : W + size * (1 + i * 0.4),
          tx: tx,
          ty: H * (0.18 + i * 0.15) + (Math.random() * 20 - 10),
          alive: true,
          phase: Math.random() * Math.PI * 2,
          kick: 0,
        });
      }
    });
  }

  // Who falls, and in what order. The loser loses all five; the winner
  // keeps one to three. The last unicorn to fall is always a loser.
  function makePlan() {
    winner = Math.random() < 0.5 ? "gold" : "dark";
    var loser = winner === "gold" ? "dark" : "gold";
    var keep = 1 + Math.floor(Math.random() * 3);
    var losers = shuffle(
      units.filter(function (u) {
        return u.team === loser;
      }),
    );
    var fallen = shuffle(
      units.filter(function (u) {
        return u.team === winner;
      }),
    ).slice(0, 5 - keep);
    var last = losers.pop();
    var order = shuffle(losers.concat(fallen));
    order.push(last);

    plan = [];
    var at = 1500;
    order.forEach(function (victim) {
      // A miss or two before most hits, for the drama.
      var misses = Math.random() < 0.6 ? 1 + Math.floor(Math.random() * 2) : 0;
      for (var m = 0; m < misses; m++) {
        plan.push({ at: at, victim: victim, miss: true });
        at += 260 + Math.random() * 200;
      }
      plan.push({ at: at, victim: victim, miss: false });
      at += 520 + Math.random() * 380;
    });
    plan.end = at + 600;
  }

  function hornOf(u) {
    var w = size;
    var h = (size * 170) / 240;
    var dx = (HORN.x - 0.5) * w;
    return { x: u.x + (u.flip ? -dx : dx), y: u.y + (HORN.y - 0.5) * h };
  }

  function shooterFor(victim) {
    var enemies = units.filter(function (u) {
      return u.alive && u.team !== victim.team;
    });
    return enemies[Math.floor(Math.random() * enemies.length)];
  }

  function fire(step, now) {
    var victim = step.victim;
    if (!victim.alive) return;
    var shooter = shooterFor(victim);
    if (!shooter) return;
    var from = hornOf(shooter);
    var to = step.miss
      ? {
          x: victim.x + (Math.random() * 2 - 1) * size * 1.2,
          y:
            victim.y +
            (Math.random() < 0.5 ? -1 : 1) * size * (0.6 + Math.random() * 0.5),
        }
      : { x: victim.x, y: victim.y };
    shooter.kick = 1;
    flashes.push({
      x: from.x,
      y: from.y,
      age: 0,
      life: 200,
      team: shooter.team,
    });
    beams.push({
      x1: from.x,
      y1: from.y,
      x2: to.x,
      y2: to.y,
      team: shooter.team,
      born: now,
      life: 280,
      hit: step.miss ? null : victim,
      done: false,
    });
  }

  function burst(x, y, team, count, power) {
    var colors = TEAMS[team].shards;
    for (var i = 0; i < count; i++) {
      var a = Math.random() * Math.PI * 2;
      var v = (0.15 + Math.random() * 0.55) * power;
      shards.push({
        x: x,
        y: y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 0.25 * power,
        r: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.02,
        s: 4 + Math.random() * (size * 0.14),
        c: colors[Math.floor(Math.random() * colors.length)],
        life: 1400 + Math.random() * 900,
        age: 0,
      });
    }
  }

  // A hit unicorn cracks into four pieces that spin away, inside a
  // burst of shards and a shockwave. No blood: they break like glass.
  function shatter(u) {
    u.alive = false;
    var w = size;
    var h = (size * 170) / 240;
    for (var i = 0; i < 4; i++) {
      var cx = i % 2;
      var cy = Math.floor(i / 2);
      var dx = (cx - 0.5) * (u.flip ? -1 : 1);
      var dy = cy - 0.5;
      pieces.push({
        team: u.team,
        flip: u.flip,
        cx: cx,
        cy: cy,
        x: u.x + dx * w * 0.5,
        y: u.y + dy * h * 0.5,
        vx: dx * (0.18 + Math.random() * 0.25),
        vy: dy * 0.2 - 0.25 - Math.random() * 0.2,
        r: 0,
        vr: (Math.random() - 0.5) * 0.012,
        age: 0,
        life: 1300,
      });
    }
    burst(u.x, u.y, u.team, 60, 1.25);
    flashes.push({
      x: u.x,
      y: u.y,
      age: 0,
      life: 420,
      team: u.team,
      ring: true,
    });
    shake = 16;
  }

  function drawPiece(pc) {
    var a = 1 - pc.age / pc.life;
    if (a <= 0) return;
    var img = sprites[pc.team][0];
    var sw = img.naturalWidth / 2;
    var sh = img.naturalHeight / 2;
    var w = size / 2;
    var h = (size * 170) / 240 / 2;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(pc.x, pc.y);
    ctx.rotate(pc.r);
    if (pc.flip) ctx.scale(-1, 1);
    ctx.drawImage(img, pc.cx * sw, pc.cy * sh, sw, sh, -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  function drawUnicorn(u, now) {
    var w = size;
    var h = (size * 170) / 240;
    var bob = Math.sin(now / 260 + u.phase) * 6;
    var tilt = Math.sin(now / 420 + u.phase) * 0.05;
    if (ended && u.alive && u.team === winner) {
      // Victory: rear up and bounce.
      tilt = -0.35 + Math.sin(now / 140 + u.phase) * 0.12;
      bob = -Math.abs(Math.sin(now / 200 + u.phase)) * 18;
    }
    var back = u.kick * size * 0.12;
    var frame = Math.floor(now / 130 + u.phase) % 2;
    ctx.save();
    ctx.translate(u.x + (u.flip ? back : -back), u.y + bob);
    if (u.flip) ctx.scale(-1, 1);
    ctx.rotate(tilt);
    ctx.drawImage(sprites[u.team][frame], -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  function drawBeam(b, now) {
    var p = (now - b.born) / b.life;
    var team = TEAMS[b.team];
    var a = p < 0.2 ? p / 0.2 : 1 - (p - 0.2) / 0.8;
    ctx.save();
    ctx.globalAlpha = Math.max(0, a);
    ctx.lineCap = "round";
    ctx.strokeStyle = team.glow;
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(b.x1, b.y1);
    ctx.lineTo(b.x2, b.y2);
    ctx.stroke();
    ctx.strokeStyle = team.laser;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  function drawShard(s) {
    var a = 1 - s.age / s.life;
    if (a <= 0) return;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(s.x, s.y);
    ctx.rotate(s.r);
    ctx.fillStyle = s.c;
    ctx.beginPath();
    ctx.moveTo(0, -s.s);
    ctx.lineTo(s.s * 0.6, s.s * 0.5);
    ctx.lineTo(-s.s * 0.5, s.s * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawFlash(f) {
    var p = f.age / f.life;
    if (p >= 1) return;
    if (f.ring) {
      ctx.save();
      ctx.globalAlpha = 1 - p;
      ctx.strokeStyle = TEAMS[f.team].laser;
      ctx.lineWidth = 4 * (1 - p) + 1;
      ctx.beginPath();
      ctx.arc(f.x, f.y, size * (0.3 + p * 1.6), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    var r = size * (0.4 + p * 1.3);
    var g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, r);
    g.addColorStop(0, "rgba(255,255,255," + (1 - p) + ")");
    g.addColorStop(
      0.4,
      TEAMS[f.team].glow.replace("0.55", String(0.6 * (1 - p))),
    );
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  var last = 0;
  function frame(now) {
    var t = now - t0;
    var dt = Math.min(50, now - (last || now));
    last = now;

    // March in.
    units.forEach(function (u) {
      var p = Math.min(1, t / 1300);
      var e = 1 - Math.pow(1 - p, 3);
      u.x = u.sx + (u.tx - u.sx) * e;
      u.y = u.ty;
      u.kick = Math.max(0, u.kick - dt / 180);
    });

    // Shots that are due.
    while (plan.length && plan[0].at <= t) fire(plan.shift(), now);

    // Beams land.
    beams.forEach(function (b) {
      if (!b.done && now - b.born > b.life * 0.35) {
        b.done = true;
        if (b.hit) shatter(b.hit);
        else {
          burst(b.x2, b.y2, b.team, 10, 0.6);
          flashes.push({ x: b.x2, y: b.y2, age: 0, life: 220, team: b.team });
        }
      }
    });
    beams = beams.filter(function (b) {
      return now - b.born < b.life;
    });

    shards.forEach(function (s) {
      s.age += dt;
      s.vy += 0.0012 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.r += s.vr * dt;
    });
    shards = shards.filter(function (s) {
      return s.age < s.life;
    });
    flashes.forEach(function (f) {
      f.age += dt;
    });
    pieces.forEach(function (pc) {
      pc.age += dt;
      pc.vy += 0.0011 * dt;
      pc.x += pc.vx * dt;
      pc.y += pc.vy * dt;
      pc.r += pc.vr * dt;
    });
    pieces = pieces.filter(function (pc) {
      return pc.age < pc.life;
    });
    flashes = flashes.filter(function (f) {
      return f.age < f.life;
    });

    // Draw.
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (shake > 0.2) {
      ctx.translate(
        (Math.random() - 0.5) * shake,
        (Math.random() - 0.5) * shake,
      );
      shake *= 0.88;
    }
    units.forEach(function (u) {
      if (u.alive) drawUnicorn(u, now);
    });
    beams.forEach(function (b) {
      drawBeam(b, now);
    });
    pieces.forEach(drawPiece);
    shards.forEach(drawShard);
    flashes.forEach(drawFlash);

    if (!ended && !plan.length && t > plan.end) finish(false);
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = null;
  }

  // The battle is over (or skipped): show who won, then ask again.
  function finish(skipped) {
    if (ended) return;
    ended = true;
    if (skipped) {
      plan.length = 0;
      units.forEach(function (u) {
        if (u.team !== winner) {
          if (u.alive) shatter(u);
        }
        u.x = u.tx;
      });
    }
    skip.hidden = true;
    banner.textContent = TEAMS[winner].win;
    banner.className = "gate-banner gate-banner-" + winner;
    banner.hidden = false;
    setTimeout(
      function () {
        question.textContent = "Okay… now wanna know me?";
        card.classList.remove("gate-card-away");
        var yes = gate.querySelector('[data-gate="yes"]');
        if (yes) yes.focus();
      },
      skipped ? 600 : 1800,
    );
  }

  function war() {
    stop();
    ended = false;
    banner.hidden = true;
    card.classList.add("gate-card-away");
    resize();
    makeArmy();
    beams = [];
    shards = [];
    flashes = [];
    pieces = [];
    makePlan();
    if (calm) {
      // No motion: the two armies stand facing each other, and the
      // question comes straight back.
      loadSprites(function () {
        units.forEach(function (u) {
          u.x = u.tx;
          u.y = u.ty;
        });
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);
        units.forEach(function (u) {
          drawUnicorn(u, 0);
        });
        question.textContent = "Okay… now wanna know me?";
        card.classList.remove("gate-card-away");
      });
      return;
    }
    skip.hidden = false;
    skip.focus();
    loadSprites(function () {
      t0 = performance.now();
      last = 0;
      raf = requestAnimationFrame(frame);
    });
  }

  window.addEventListener("resize", function () {
    if (!raf) return;
    var oldW = W;
    var oldH = H;
    resize();
    units.forEach(function (u) {
      u.tx = (u.tx / oldW) * W;
      u.sx = (u.sx / oldW) * W;
      u.ty = (u.ty / oldH) * H;
    });
  });

  open();
})();
