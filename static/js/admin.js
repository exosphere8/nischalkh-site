// The admin page at /unicorn-world/: write, edit and delete posts.
//
// Every request carries the sign-in cookie, and the API checks on each one
// that it is my GitHub account (api/src/auth.ts), so this page holds
// nothing secret. Photos are shrunk here in the browser to at most 1600
// pixels before they upload, which also drops the hidden data phones
// store in them, such as where the photo was taken.
(function () {
  "use strict";

  var root = document.querySelector("[data-admin]");
  if (!root) return;
  var API = (root.dataset.api || "").replace(/\/$/, "");
  var MAX_PHOTOS = 10;
  var MAX_SIDE = 1600;
  var MAX_BYTES = 2 * 1024 * 1024;

  function $(selector) {
    return root.querySelector(selector);
  }
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }
  function button(text, className) {
    var b = el("button", "btn " + (className || "btn-line"), text);
    b.type = "button";
    return b;
  }

  var status = $("[data-status]");
  var signin = $("[data-signin]");
  var signedIn = $("[data-signed-in]");
  var form = $("[data-composer]");
  var bodyField = form.elements.body;
  var titleField = form.elements.title;
  var summaryField = form.elements.summary;
  var photoList = $("[data-photos]");
  var photoInput = $("[data-photo-input]");
  var linkBox = $("[data-link]");
  var submit = $("[data-submit]");
  var cancel = $("[data-cancel]");
  var formStatus = $("[data-form-status]");
  var composerTitle = $("[data-composer-title]");
  var more = $("[data-more]");
  var list = $("[data-list]");
  var listEmpty = $("[data-list-empty]");

  var editing = null; // the id of the post being edited, or null
  var photos = []; // { name, url, width, height, alt } or { pending: true }
  var link = null; // the link preview card, or null
  var dismissed = ""; // a link whose preview I removed
  var posts = [];
  var dateFormat = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kathmandu",
  });

  // Every call goes to the API with the sign-in cookie.
  function call(path, options) {
    options = options || {};
    options.credentials = "include";
    return fetch(API + path, options).then(function (res) {
      return res
        .json()
        .catch(function () {
          return {};
        })
        .then(function (data) {
          return { status: res.status, data: data };
        });
    });
  }
  function sendJson(method, path, value) {
    return call(path, {
      method: method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(value),
    });
  }

  // ---------- signing in and out ----------

  function showSignin(message) {
    signedIn.hidden = true;
    signin.hidden = false;
    status.textContent = message || "";
  }

  function start() {
    status.textContent = "Checking whether you're signed in…";
    call("/api/admin/me")
      .then(function (r) {
        if (r.status === 200) {
          status.textContent = "";
          signin.hidden = true;
          signedIn.hidden = false;
          loadList();
        } else if (r.status === 401) {
          showSignin("");
        } else {
          status.textContent =
            "Something went wrong (" + r.status + "). Reload to try again.";
        }
      })
      .catch(function () {
        status.textContent =
          "Couldn't reach the server. Check your connection and reload.";
      });
  }

  function signedOut() {
    showSignin("You were signed out. Sign in again to carry on.");
  }

  $("[data-signout]").addEventListener("click", function () {
    call("/auth/logout", { method: "POST" })
      .catch(function () {})
      .then(function () {
        reset();
        showSignin("Signed out.");
      });
  });

  // ---------- photos ----------

  function decode(file) {
    function viaImage() {
      return new Promise(function (resolve, reject) {
        var url = URL.createObjectURL(file);
        var img = new Image();
        img.onload = function () {
          URL.revokeObjectURL(url);
          resolve(img);
        };
        img.onerror = function () {
          URL.revokeObjectURL(url);
          reject(new Error("this browser can't open it. Try a JPEG"));
        };
        img.src = url;
      });
    }
    if (!window.createImageBitmap) return viaImage();
    return createImageBitmap(file, { imageOrientation: "from-image" }).catch(
      viaImage,
    );
  }

  function encode(canvas, type, quality) {
    return new Promise(function (resolve) {
      canvas.toBlob(resolve, type, quality);
    });
  }

  // Draws the photo at most 1600 pixels wide or high and saves it as WebP
  // (JPEG where the browser can't make WebP), well under the 2 MB limit.
  function shrink(file) {
    return decode(file).then(function (picture) {
      var w = picture.naturalWidth || picture.width;
      var h = picture.naturalHeight || picture.height;
      var scale = Math.min(1, MAX_SIDE / Math.max(w, h));
      var canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      canvas
        .getContext("2d")
        .drawImage(picture, 0, 0, canvas.width, canvas.height);
      if (picture.close) picture.close();
      return encode(canvas, "image/webp", 0.85)
        .then(function (blob) {
          if (blob && blob.type === "image/webp") return blob;
          return encode(canvas, "image/jpeg", 0.85);
        })
        .then(function (blob) {
          if (blob && blob.size > MAX_BYTES) {
            return encode(canvas, blob.type, 0.6);
          }
          return blob;
        })
        .then(function (blob) {
          if (!blob) throw new Error("it could not be saved");
          if (blob.size > MAX_BYTES) throw new Error("it is still over 2 MB");
          return { blob: blob, width: canvas.width, height: canvas.height };
        });
    });
  }

  function addPhoto(file) {
    var item = { pending: true, alt: "" };
    photos.push(item);
    renderPhotos();
    shrink(file)
      .then(function (out) {
        return call("/api/admin/photos?w=" + out.width + "&h=" + out.height, {
          method: "POST",
          headers: { "Content-Type": out.blob.type },
          body: out.blob,
        });
      })
      .then(function (r) {
        if (r.status === 401) {
          signedOut();
          throw new Error("you were signed out");
        }
        if (!r.data.ok) throw new Error(r.data.error || "the upload failed");
        item.pending = false;
        item.name = r.data.photo.name;
        item.url = r.data.photo.url;
        item.width = r.data.photo.width;
        item.height = r.data.photo.height;
      })
      .catch(function (err) {
        photos.splice(photos.indexOf(item), 1);
        setError(
          "photos",
          "Couldn't add " + file.name + ": " + err.message + ".",
        );
      })
      .then(function () {
        renderPhotos();
      });
  }

  photoInput.addEventListener("change", function () {
    var files = Array.prototype.slice.call(photoInput.files);
    photoInput.value = "";
    setError("photos", "");
    var room = MAX_PHOTOS - photos.length;
    if (files.length > room) {
      setError("photos", "A post can have at most 10 photos.");
      files = files.slice(0, Math.max(room, 0));
    }
    files.forEach(addPhoto);
  });

  function renderPhotos() {
    photoList.innerHTML = "";
    photos.forEach(function (item, i) {
      var li = el("li", "composer-photo");
      if (item.pending) {
        li.classList.add("is-pending");
        li.appendChild(
          el("span", "composer-photo-wait", "Shrinking and uploading…"),
        );
        photoList.appendChild(li);
        return;
      }
      var img = el("img");
      img.src = item.url;
      img.alt = "";
      li.appendChild(img);
      var label = el("label", "composer-alt");
      label.appendChild(el("span", "", "Describe photo " + (i + 1)));
      var alt = el("input");
      alt.type = "text";
      alt.maxLength = 300;
      alt.value = item.alt || "";
      alt.placeholder = "For people who can't see it";
      alt.addEventListener("input", function () {
        item.alt = alt.value;
      });
      label.appendChild(alt);
      li.appendChild(label);
      var remove = button("Remove", "btn-line btn-small");
      remove.setAttribute("aria-label", "Remove photo " + (i + 1));
      remove.addEventListener("click", function () {
        photos.splice(photos.indexOf(item), 1);
        renderPhotos();
        bodyField.focus();
      });
      li.appendChild(remove);
      photoList.appendChild(li);
    });
    var busy = photos.some(function (p) {
      return p.pending;
    });
    submit.disabled = busy;
    if (busy) formStatus.textContent = "Uploading photos…";
    else if (formStatus.textContent === "Uploading photos…") {
      formStatus.textContent = "";
    }
  }

  // ---------- link preview ----------

  var linkTimer = null;
  var URL_IN_TEXT = /https?:\/\/[^\s<>()[\]]*[^\s<>()[\].,;:!?'"]/i;

  bodyField.addEventListener("input", function () {
    clearTimeout(linkTimer);
    linkTimer = setTimeout(findLink, 700);
  });

  function findLink() {
    if (link) return; // keep the card until I remove it
    var m = URL_IN_TEXT.exec(bodyField.value);
    if (!m || m[0] === dismissed) return;
    var url = m[0];
    linkBox.innerHTML = "";
    linkBox.appendChild(el("p", "muted", "Getting a preview of the link…"));
    sendJson("POST", "/api/admin/link-preview", { url: url })
      .then(function (r) {
        if (r.status === 401) return signedOut();
        if (r.data.ok && !link) link = r.data.link;
        renderLink();
      })
      .catch(function () {
        renderLink();
      });
  }

  function renderLink() {
    linkBox.innerHTML = "";
    if (!link) return;
    var box = el("div", "composer-link");
    var card = el("div", "link-card");
    if (link.image) {
      var img = el("img", "link-image");
      img.src = link.image;
      img.alt = "";
      card.appendChild(img);
    }
    var text = el("span", "link-text");
    if (link.site !== link.title) {
      text.appendChild(el("span", "link-site", link.site));
    }
    text.appendChild(el("span", "link-title", link.title));
    if (link.description) {
      text.appendChild(el("span", "link-desc", link.description));
    }
    card.appendChild(text);
    box.appendChild(card);
    var remove = button("Remove preview", "btn-line btn-small");
    remove.addEventListener("click", function () {
      dismissed = link.url;
      link = null;
      renderLink();
      bodyField.focus();
    });
    box.appendChild(remove);
    linkBox.appendChild(box);
  }

  // ---------- writing and saving ----------

  function setError(name, message) {
    var slot = $('[data-error="' + name + '"]');
    if (slot) slot.textContent = message;
    var field = form.elements[name];
    if (field && field.setAttribute) {
      if (message) field.setAttribute("aria-invalid", "true");
      else field.removeAttribute("aria-invalid");
    }
  }

  function clearErrors() {
    ["body", "photos", "link"].forEach(function (name) {
      setError(name, "");
    });
  }

  function reset() {
    editing = null;
    form.reset();
    photos = [];
    link = null;
    dismissed = "";
    renderPhotos();
    renderLink();
    clearErrors();
    more.open = false;
    composerTitle.textContent = "Write a post";
    submit.textContent = "Post";
    cancel.hidden = true;
  }

  function dirty() {
    return Boolean(
      bodyField.value.trim() ||
      titleField.value.trim() ||
      photos.length ||
      link,
    );
  }

  cancel.addEventListener("click", function () {
    reset();
    formStatus.textContent = "";
    bodyField.focus();
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    clearErrors();
    if (
      photos.some(function (p) {
        return p.pending;
      })
    ) {
      formStatus.textContent = "Wait for the photos to finish uploading.";
      return;
    }
    var payload = {
      title: titleField.value,
      summary: summaryField.value,
      body: bodyField.value,
      photos: photos.map(function (p) {
        return { name: p.name, alt: p.alt, width: p.width, height: p.height };
      }),
      link: link,
    };
    var wasEditing = editing;
    submit.disabled = true;
    formStatus.textContent = wasEditing ? "Saving…" : "Posting…";
    sendJson(
      wasEditing ? "PUT" : "POST",
      wasEditing ? "/api/admin/posts/" + wasEditing : "/api/admin/posts",
      payload,
    )
      .then(function (r) {
        if (r.status === 401) return signedOut();
        if (r.data.errors) {
          Object.keys(r.data.errors).forEach(function (name) {
            setError(name, r.data.errors[name]);
          });
          formStatus.textContent = "Please fix the marked parts.";
          return;
        }
        if (!r.data.ok) {
          formStatus.textContent = r.data.error || "Something went wrong.";
          return;
        }
        reset();
        formStatus.textContent = "";
        formStatus.appendChild(
          document.createTextNode(
            (wasEditing ? "Saved." : "Posted.") + " It's on the feed now. ",
          ),
        );
        var see = el("a", "text-link", "See the post");
        see.href = r.data.post.url;
        formStatus.appendChild(see);
        loadList();
      })
      .catch(function () {
        formStatus.textContent =
          "Couldn't reach the server. Your post is still here; try again.";
      })
      .then(function () {
        submit.disabled = false;
      });
  });

  window.addEventListener("beforeunload", function (e) {
    if (!signedIn.hidden && dirty()) {
      e.preventDefault();
      e.returnValue = "";
    }
  });

  // ---------- my posts ----------

  function loadList() {
    call("/api/admin/posts")
      .then(function (r) {
        if (r.status === 401) return signedOut();
        posts = r.data.posts || [];
        renderList();
      })
      .catch(function () {
        status.textContent = "Couldn't load your posts. Reload to try again.";
      });
  }

  function nameOf(p) {
    if (p.title) return p.title;
    var text = (p.body || "").replace(/\s+/g, " ").trim();
    if (text) return text.length > 80 ? text.slice(0, 79) + "…" : text;
    if (p.photos.length) return "Photos";
    return p.link ? p.link.title : "Post";
  }

  function renderList() {
    list.innerHTML = "";
    listEmpty.hidden = posts.length > 0;
    posts.forEach(function (p) {
      var li = el("li", "admin-post");
      var text = el("div", "admin-post-text");
      var open = el("a", "admin-post-name", nameOf(p));
      open.href = p.url;
      text.appendChild(open);
      var bits = [dateFormat.format(new Date(p.createdAt))];
      if (p.photos.length) {
        bits.push(
          p.photos.length + (p.photos.length === 1 ? " photo" : " photos"),
        );
      }
      if (p.link) bits.push("a link");
      text.appendChild(el("span", "muted", bits.join(", ")));
      li.appendChild(text);
      li.appendChild(actions(p));
      list.appendChild(li);
    });
  }

  function actions(p) {
    var box = el("div", "admin-post-actions");
    var edit = button("Edit");
    edit.setAttribute("aria-label", "Edit " + nameOf(p));
    edit.addEventListener("click", function () {
      startEditing(p);
    });
    var del = button("Delete");
    del.setAttribute("aria-label", "Delete " + nameOf(p));
    del.addEventListener("click", function () {
      box.innerHTML = "";
      box.appendChild(el("span", "admin-confirm", "Delete this post?"));
      var yes = button("Delete", "btn-danger");
      var no = button("Keep it");
      yes.addEventListener("click", function () {
        yes.disabled = true;
        call("/api/admin/posts/" + p.id, { method: "DELETE" })
          .then(function (r) {
            if (r.status === 401) return signedOut();
            if (!r.data.ok) throw new Error();
            if (editing === p.id) reset();
            posts = posts.filter(function (x) {
              return x.id !== p.id;
            });
            renderList();
            status.textContent = "Deleted.";
          })
          .catch(function () {
            status.textContent = "Couldn't delete it. Try again.";
            renderList();
          });
      });
      no.addEventListener("click", function () {
        renderList();
      });
      box.appendChild(yes);
      box.appendChild(no);
      no.focus();
    });
    box.appendChild(edit);
    box.appendChild(del);
    return box;
  }

  function startEditing(p) {
    reset();
    editing = p.id;
    bodyField.value = p.body || "";
    titleField.value = p.title || "";
    summaryField.value = p.summary || "";
    photos = p.photos.map(function (ph) {
      return {
        name: ph.name,
        url: ph.url,
        width: ph.width,
        height: ph.height,
        alt: ph.alt || "",
      };
    });
    link = p.link;
    renderPhotos();
    renderLink();
    more.open = Boolean(p.title || p.summary);
    composerTitle.textContent = "Edit post";
    submit.textContent = "Save changes";
    cancel.hidden = false;
    formStatus.textContent = "";
    form.scrollIntoView({ block: "start" });
    bodyField.focus({ preventScroll: true });
  }

  start();
})();
