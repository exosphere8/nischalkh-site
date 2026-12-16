// Posts: keeps the feed and post pages up to date between builds, folds
// long quick posts behind "See more", and opens photos in a viewer.
//
// The pages are built from the posts API when the site deploys
// (docs/posts-decision.md). A new or edited post shows in the API at once,
// but the build takes a minute or two, so this script asks the API too and
// fixes the page: new posts appear, edited ones change, deleted ones go.
// It draws a post the same way layouts/partials/postcard.html does, so keep
// the two in step. Without JavaScript the built pages still work.
(function () {
  "use strict";

  var script = document.currentScript;
  var API = ((script && script.dataset.api) || "").replace(/\/$/, "");
  var BASE = (script && script.dataset.base) || "/";
  var AUTHOR = (script && script.dataset.author) || "";
  var AVATAR = (script && script.dataset.avatar) || "";

  // ---------- drawing a post ----------

  var dateFormat = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kathmandu",
  });

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function postUrl(post) {
    return BASE + "posts/" + post.slug + "/";
  }

  function niceDate(iso) {
    return dateFormat.format(new Date(iso));
  }

  // Hugo's reading time: words / 213, rounded up.
  function readingTime(html) {
    var text = el("div");
    text.innerHTML = html;
    var words = (text.textContent || "").trim().split(/\s+/).filter(Boolean);
    return Math.max(1, Math.ceil(words.length / 213));
  }

  function avatar() {
    var span = el("span", "avatar avatar-sm");
    if (AVATAR) {
      var img = el("img");
      img.src = AVATAR;
      img.alt = AUTHOR;
      span.appendChild(img);
    } else {
      span
        .appendChild(el("span", "", "NK"))
        .setAttribute("aria-hidden", "true");
    }
    return span;
  }

  function timeTag(iso) {
    var time = el("time", "", niceDate(iso));
    time.setAttribute("datetime", iso);
    return time;
  }

  // Same rules as layouts/partials/post-photos.html.
  function photosGrid(photos, limit) {
    if (!photos || !photos.length) return null;
    var shown = limit && photos.length > limit ? limit : photos.length;
    var grid = el(
      "div",
      "photos photos-" + shown + (limit ? "" : " photos-all"),
    );
    photos.forEach(function (p, i) {
      var a = el("a", "photo");
      a.href = p.url;
      if (i >= shown) a.hidden = true;
      var img = el("img");
      img.src = p.url;
      img.alt = p.alt || "";
      img.width = p.width;
      img.height = p.height;
      img.loading = "lazy";
      img.decoding = "async";
      a.appendChild(img);
      if (i + 1 === shown && photos.length > shown) {
        var more = el("span", "photo-more", "+" + (photos.length - shown));
        more.setAttribute("aria-hidden", "true");
        a.appendChild(more);
      }
      grid.appendChild(a);
    });
    return grid;
  }

  // Same as layouts/partials/link-card.html.
  function linkCard(link) {
    if (!link) return null;
    var a = el("a", "link-card");
    a.href = link.url;
    a.target = "_blank";
    a.rel = "noopener noreferrer nofollow";
    if (link.image) {
      var img = el("img", "link-image");
      img.src = link.image;
      img.alt = "";
      img.loading = "lazy";
      a.appendChild(img);
    }
    var text = el("span", "link-text");
    if (link.site !== link.title) {
      text.appendChild(el("span", "link-site", link.site));
    }
    text.appendChild(el("span", "link-title", link.title));
    if (link.description) {
      text.appendChild(el("span", "link-desc", link.description));
    }
    a.appendChild(text);
    return a;
  }

  function append(parent, child) {
    if (child) parent.appendChild(child);
  }

  // A card for the feed, like layouts/partials/postcard.html.
  function card(post) {
    var url = postUrl(post);
    var article = el("article", "card post");
    article.dataset.postId = post.id;
    article.dataset.created = post.createdAt;
    article.dataset.updated = post.updatedAt;

    var meta = el("header", "post-meta");
    meta.appendChild(avatar());
    var who = el("div");
    who.appendChild(el("p", "post-author", AUTHOR));
    var date = el("p", "post-date");
    var dateLink = el("a");
    dateLink.href = url;
    dateLink.appendChild(timeTag(post.createdAt));
    date.appendChild(dateLink);
    if (post.title) {
      date.appendChild(
        document.createTextNode(
          ", " + readingTime(post.bodyHtml) + " min read",
        ),
      );
    }
    who.appendChild(date);
    meta.appendChild(who);
    article.appendChild(meta);

    if (post.title) {
      var h3 = el("h3", "post-title");
      var titleLink = el("a", "", post.title);
      titleLink.href = url;
      h3.appendChild(titleLink);
      article.appendChild(h3);
      if (post.summary) article.appendChild(el("p", "", post.summary));
    } else if (post.bodyHtml) {
      var body = el("div", "post-body prose");
      body.setAttribute("data-fold", "");
      // The API turned the Markdown into HTML and made it safe
      // (api/src/markdown.ts): raw HTML shows as text, links are checked.
      body.innerHTML = post.bodyHtml;
      article.appendChild(body);
    }
    append(article, photosGrid(post.photos, 4));
    append(article, linkCard(post.link));
    if (post.title) {
      var read = el("a", "text-link", "Read post");
      read.href = url;
      article.appendChild(read);
    }
    return article;
  }

  // A post's own page, like layouts/_default/single.html.
  function articleFor(post) {
    var article = el(
      "article",
      "card article" + (post.title ? "" : " article-quick"),
    );
    article.dataset.postId = post.id;
    article.dataset.slug = post.slug;
    article.dataset.updated = post.updatedAt;
    var head = el("header", "article-head");
    if (post.title) {
      head.appendChild(el("h1", "", post.title));
      var date = el("p", "post-date");
      date.appendChild(timeTag(post.createdAt));
      date.appendChild(
        document.createTextNode(
          ", " + readingTime(post.bodyHtml) + " min read",
        ),
      );
      head.appendChild(date);
    } else {
      head.appendChild(el("h1", "visually-hidden", pageName(post)));
      var meta = el("div", "post-meta");
      meta.appendChild(avatar());
      var who = el("div");
      who.appendChild(el("p", "post-author", AUTHOR));
      var when = el("p", "post-date");
      when.appendChild(timeTag(post.createdAt));
      who.appendChild(when);
      meta.appendChild(who);
      head.appendChild(meta);
    }
    article.appendChild(head);
    if (post.bodyHtml) {
      var prose = el("div", "prose");
      prose.innerHTML = post.bodyHtml; // made safe by the API, as above
      article.appendChild(prose);
    }
    append(article, photosGrid(post.photos, 0));
    append(article, linkCard(post.link));
    return article;
  }

  // Like layouts/partials/post-name.html.
  function pageName(post) {
    if (post.title) return post.title;
    var words = (post.summary || "").trim();
    if (words.length > 70) {
      // Like Hugo's truncate: stop at the last whole word, then " …".
      var lastSpace = words.slice(0, 71).lastIndexOf(" ");
      words =
        (lastSpace > 0 ? words.slice(0, lastSpace) : words.slice(0, 70)) + " …";
    }
    return words || "Post from " + niceDate(post.createdAt);
  }

  // ---------- "See more" ----------

  // A post can only be measured once it is on screen (the Posts tab may
  // be hidden), so each one is checked the first time it shows.
  var watcher =
    "IntersectionObserver" in window
      ? new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            watcher.unobserve(entry.target);
            measure(entry.target);
          });
        })
      : null;

  function measure(body) {
    if (body.scrollHeight <= body.clientHeight + 4) {
      body.classList.remove("folded");
      return;
    }
    body.classList.add("is-clipped");
    var more = el("button", "see-more", "See more");
    more.type = "button";
    more.addEventListener("click", function () {
      body.classList.remove("folded", "is-clipped");
      more.remove();
    });
    body.insertAdjacentElement("afterend", more);
  }

  function fold(root) {
    if (!watcher) return; // very old browser: posts just show in full
    var bodies = (root || document).querySelectorAll("[data-fold]");
    Array.prototype.forEach.call(bodies, function (body) {
      if (body.dataset.foldReady) return;
      body.dataset.foldReady = "1";
      body.classList.add("folded");
      watcher.observe(body);
    });
  }

  // ---------- photo viewer ----------

  var viewer, viewerImg, viewerAlt, viewerCount, photos, at;

  function buildViewer() {
    viewer = el("dialog", "viewer");
    viewer.setAttribute("aria-label", "Photo");
    viewerImg = el("img", "viewer-img");
    viewerAlt = el("p", "viewer-alt");
    viewerCount = el("p", "viewer-count");
    var close = el("button", "viewer-btn viewer-close", "×");
    close.type = "button";
    close.setAttribute("aria-label", "Close");
    var prev = el("button", "viewer-btn viewer-prev", "‹");
    prev.type = "button";
    prev.setAttribute("aria-label", "Previous photo");
    var next = el("button", "viewer-btn viewer-next", "›");
    next.type = "button";
    next.setAttribute("aria-label", "Next photo");
    close.addEventListener("click", function () {
      viewer.close();
    });
    prev.addEventListener("click", function () {
      show(at - 1);
    });
    next.addEventListener("click", function () {
      show(at + 1);
    });
    // A click on the dark area around the photo closes it.
    viewer.addEventListener("click", function (e) {
      if (e.target === viewer) viewer.close();
    });
    viewer.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") show(at - 1);
      if (e.key === "ArrowRight") show(at + 1);
    });
    var startX = null;
    viewer.addEventListener("touchstart", function (e) {
      startX = e.touches[0].clientX;
    });
    viewer.addEventListener("touchend", function (e) {
      if (startX === null) return;
      var dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 50) show(at + (dx < 0 ? 1 : -1));
      startX = null;
    });
    viewer.appendChild(close);
    viewer.appendChild(prev);
    viewer.appendChild(viewerImg);
    viewer.appendChild(next);
    viewer.appendChild(viewerAlt);
    viewer.appendChild(viewerCount);
    document.body.appendChild(viewer);
  }

  function show(i) {
    at = (i + photos.length) % photos.length;
    var img = photos[at].querySelector("img");
    viewerImg.src = photos[at].href;
    viewerImg.alt = img ? img.alt : "";
    viewerAlt.textContent = img ? img.alt : "";
    viewerCount.textContent =
      photos.length > 1 ? at + 1 + " of " + photos.length : "";
    viewer.classList.toggle("viewer-single", photos.length < 2);
  }

  document.addEventListener("click", function (e) {
    var link = e.target.closest && e.target.closest(".photos .photo");
    if (!link || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (typeof HTMLDialogElement !== "function") return;
    e.preventDefault();
    if (!viewer) buildViewer();
    photos = Array.prototype.slice.call(
      link.closest(".photos").querySelectorAll(".photo"),
    );
    show(photos.indexOf(link));
    viewer.showModal();
  });

  // ---------- keeping pages up to date ----------

  function getJson(path) {
    return fetch(API + path, { credentials: "omit" }).then(function (res) {
      if (res.status === 404) return { missing: true };
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    });
  }

  // The feed: the 20 newest posts from the API win over what was built.
  function refreshFeed(feed) {
    getJson("/api/posts?limit=20")
      .then(function (data) {
        if (!data.ok) return;
        var posts = data.posts;
        var complete = data.next === null;
        var oldest = posts.length ? posts[posts.length - 1].createdAt : "";
        var ids = {};
        posts.forEach(function (p) {
          ids[p.id] = p;
        });
        var cards = Array.prototype.slice.call(
          feed.querySelectorAll("article.post[data-post-id]"),
        );
        var byId = {};
        cards.forEach(function (c) {
          var p = ids[c.dataset.postId];
          if (!p && (complete || c.dataset.created >= oldest)) {
            c.remove(); // deleted since the build
          } else if (p && c.dataset.updated !== p.updatedAt) {
            var fresh = card(p);
            c.replaceWith(fresh); // edited since the build
            byId[p.id] = fresh;
          } else {
            byId[c.dataset.postId] = c;
          }
        });
        posts.forEach(function (p) {
          if (byId[p.id]) return;
          var fresh = card(p); // written since the build
          var later = Array.prototype.slice
            .call(feed.querySelectorAll("article.post[data-post-id]"))
            .filter(function (c) {
              return c.dataset.created < p.createdAt;
            })[0];
          feed.insertBefore(fresh, later || null);
          byId[p.id] = fresh;
        });
        var empty = feed.querySelector("[data-feed-empty]");
        if (empty && posts.length) empty.remove();
        fold(feed);
      })
      .catch(function () {
        /* Offline or the API is down: the built feed stays. */
      });
  }

  // A post's own page: show the latest version, or say it was deleted.
  function refreshPost(article) {
    getJson("/api/posts/" + encodeURIComponent(article.dataset.slug))
      .then(function (data) {
        if (data.missing) {
          var gone = el("article", "card article");
          gone.appendChild(el("p", "", "This post was deleted."));
          article.replaceWith(gone);
          return;
        }
        if (data.ok && data.post.updatedAt !== article.dataset.updated) {
          article.replaceWith(articleFor(data.post));
        }
      })
      .catch(function () {});
  }

  // The 404 page: a post written a moment ago has no page until the next
  // build, so draw it from the API.
  function missingPost(holder) {
    var path = location.pathname.slice(BASE.length - 1);
    var m = /^\/posts\/([a-z0-9-]{1,80})\/?$/.exec(path);
    if (!m) return;
    var notFound = document.querySelector("[data-not-found]");
    var loading = el("p", "card", "Loading the post…");
    holder.appendChild(loading);
    if (notFound) notFound.hidden = true;
    function giveUp() {
      loading.remove();
      if (notFound) notFound.hidden = false;
    }
    getJson("/api/posts/" + m[1])
      .then(function (data) {
        if (!data.ok || data.missing) return giveUp();
        holder.innerHTML = "";
        holder.appendChild(articleFor(data.post));
        document.title =
          pageName(data.post) + " | " + document.title.split(" | ").pop();
      })
      .catch(giveUp);
  }

  window.NKPosts = { card: card, article: articleFor, fold: fold };

  fold(document);
  if (!API) return;
  Array.prototype.forEach.call(
    document.querySelectorAll("[data-feed]"),
    refreshFeed,
  );
  var single = document.querySelector("article[data-slug]");
  if (single) refreshPost(single);
  var holder = document.querySelector("[data-post-404]");
  if (holder) missingPost(holder);
})();
