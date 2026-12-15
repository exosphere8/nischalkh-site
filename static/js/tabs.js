// Profile tabs. Shows one section at a time and keeps the address in
// sync, so links like khanal-nischal.com.np/#projects open the right tab.
// A link can also point at something inside a tab, such as
// /#fav-breaking-bad from a post: that opens Favorites and scrolls to
// the card.
// Sections are named panel-<tab>, so the browser never jumps past the
// profile header when a link opens a tab.
// Without JavaScript every section is simply shown one after another.
(function () {
  var panels = Array.prototype.slice.call(document.querySelectorAll(".panel"));
  var tabs = Array.prototype.slice.call(
    document.querySelectorAll(".tabs [data-tab]"),
  );
  if (!panels.length) return;
  var ids = panels.map(function (p) {
    return p.dataset.panel;
  });

  function show(id, focus) {
    if (ids.indexOf(id) === -1) id = ids[0];
    panels.forEach(function (p) {
      p.hidden = p.dataset.panel !== id;
    });
    tabs.forEach(function (t) {
      if (t.dataset.tab === id) t.setAttribute("aria-current", "page");
      else t.removeAttribute("aria-current");
    });
    // On phones the tab bar scrolls sideways: bring the active tab into
    // view without moving the page up or down.
    var nav = document.querySelector(".tabs");
    var active = nav && nav.querySelector('[data-tab="' + id + '"]');
    if (active) {
      var left = active.offsetLeft - nav.offsetLeft;
      if (
        left < nav.scrollLeft ||
        left + active.offsetWidth > nav.scrollLeft + nav.clientWidth
      ) {
        nav.scrollLeft = left - 16;
      }
    }
    if (focus) {
      var heading = document.getElementById("panel-" + id).querySelector("h2");
      if (heading) {
        heading.setAttribute("tabindex", "-1");
        heading.focus({ preventScroll: true });
      }
    }
  }

  document.addEventListener("click", function (e) {
    var link = e.target.closest("[data-tab]");
    if (!link) return;
    e.preventDefault();
    var id = link.dataset.tab;
    history.pushState(null, "", "#" + id);
    show(id, true);
    var nav = document.querySelector(".layout");
    if (nav.getBoundingClientRect().top < 0) {
      var calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      nav.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
    }
  });

  function route() {
    var id = decodeURIComponent(location.hash.slice(1));
    var target = id && ids.indexOf(id) === -1 && document.getElementById(id);
    var panel = target && target.closest(".panel");
    if (!panel) return show(id, false);
    show(panel.dataset.panel, false);
    target.scrollIntoView({ block: "start" });
  }

  window.addEventListener("popstate", route);
  route();
})();
