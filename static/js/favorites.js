// Favorites tab: picture carousels and the "Graphic: tap to show" blur.
// The carousels are plain scrolling rows (swipe works on its own); the
// arrows and dots are a convenience on top.
(function () {
  document.addEventListener("click", function (e) {
    var reveal = e.target.closest("[data-reveal]");
    if (reveal) {
      reveal.closest(".carousel-slide").classList.add("is-revealed");
      reveal.remove();
      return;
    }
    var btn = e.target.closest(".carousel-btn");
    if (!btn) return;
    var track = btn.closest("[data-carousel]").querySelector(".carousel-track");
    track.scrollBy({
      left: Number(btn.dataset.dir) * track.clientWidth,
      behavior: "smooth",
    });
  });

  Array.prototype.forEach.call(
    document.querySelectorAll("[data-carousel]"),
    function (c) {
      var track = c.querySelector(".carousel-track");
      var dots = c.querySelectorAll(".carousel-dots span");
      if (!dots.length) return;
      track.addEventListener(
        "scroll",
        function () {
          var n = Math.round(track.scrollLeft / track.clientWidth);
          Array.prototype.forEach.call(dots, function (d, i) {
            d.classList.toggle("on", i === n);
          });
        },
        { passive: true },
      );
    },
  );
})();
