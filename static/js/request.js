// Service request form. "Ask about this" opens the form with that service
// chosen; sending saves the request through the Worker API. If anything
// goes wrong the visitor is offered a plain email link instead.
(function () {
  var dialog = document.getElementById("request");
  var form = document.getElementById("request-form");
  if (!dialog || !form || typeof dialog.showModal !== "function") return;

  var done = document.getElementById("request-done");
  var doneText = document.getElementById("request-done-text");
  var status = document.getElementById("request-status");
  var submit = form.querySelector('button[type="submit"]');
  var api = form.dataset.api;
  var email = form.dataset.email;
  var opener = null;

  function open(service, from) {
    opener = from;
    form.hidden = false;
    done.hidden = true;
    clearErrors();
    status.textContent = "";
    if (service) form.elements.service.value = service;
    dialog.showModal();
    form.elements.name.focus();
  }

  function close() {
    dialog.close();
  }

  dialog.addEventListener("close", function () {
    if (opener) opener.focus();
  });

  // Clicking the dark area around the form closes it.
  dialog.addEventListener("click", function (e) {
    if (e.target === dialog) close();
  });

  document.addEventListener("click", function (e) {
    var trigger = e.target.closest("[data-service]");
    if (trigger) {
      e.preventDefault();
      open(trigger.dataset.service, trigger);
      return;
    }
    if (e.target.closest("[data-close]")) close();
  });

  function clearErrors() {
    form.querySelectorAll(".field-error").forEach(function (p) {
      p.textContent = "";
    });
    form.querySelectorAll("[aria-invalid]").forEach(function (el) {
      el.removeAttribute("aria-invalid");
      el.removeAttribute("aria-describedby");
    });
  }

  function showError(name, text) {
    var field = form.elements[name];
    var slot = document.getElementById("e-" + name);
    if (!field) return;
    field.setAttribute("aria-invalid", "true");
    if (slot) {
      slot.textContent = text;
      field.setAttribute("aria-describedby", slot.id);
    }
  }

  // Checks in the browser first, with the same rules as the server.
  function checkLocally() {
    var errors = {};
    var f = form.elements;
    if (!f.name.value.trim()) errors.name = "Enter your name.";
    if (!f.email.value.trim()) errors.email = "Enter your email.";
    else if (!f.email.validity.valid)
      errors.email = "Enter a valid email, like name@example.com.";
    if (
      f.phone.value.trim() &&
      !/^[+0-9][0-9 ()-]{5,}$/.test(f.phone.value.trim())
    )
      errors.phone = "Enter a valid phone number, like +977-98XXXXXXXX.";
    if (!f.message.value.trim())
      errors.message = "Tell me a little about what you need.";
    return errors;
  }

  function mailtoLink() {
    var subject = encodeURIComponent(form.elements.service.value);
    var body = encodeURIComponent(form.elements.message.value);
    return "mailto:" + email + "?subject=" + subject + "&body=" + body;
  }

  function fail(text) {
    status.innerHTML = "";
    status.append(text + " ");
    var a = document.createElement("a");
    a.href = mailtoLink();
    a.textContent = "Send it by email instead";
    status.append(a);
    status.classList.add("is-error");
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    clearErrors();
    status.classList.remove("is-error");

    var errors = checkLocally();
    var names = Object.keys(errors);
    if (names.length) {
      names.forEach(function (n) {
        showError(n, errors[n]);
      });
      form.elements[names[0]].focus();
      status.textContent = "Fix the highlighted fields, then send again.";
      status.classList.add("is-error");
      return;
    }

    var data = {};
    new FormData(form).forEach(function (value, key) {
      data[key] = value;
    });
    data.turnstileToken = data["cf-turnstile-response"] || "";
    delete data["cf-turnstile-response"];

    submit.disabled = true;
    submit.textContent = "Sending...";
    status.textContent = "";

    fetch(api, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    })
      .then(function (res) {
        return res
          .json()
          .catch(function () {
            return {};
          })
          .then(function (body) {
            return { status: res.status, body: body };
          });
      })
      .then(function (r) {
        if (r.status === 201) {
          var first = data.name.split(" ")[0];
          doneText.textContent =
            "Thanks, " +
            first +
            ". I've got your request about " +
            data.service +
            " and I'll reply to " +
            data.email +
            " soon.";
          form.reset();
          form.hidden = true;
          done.hidden = false;
          done.focus();
        } else if (r.status === 400 && r.body.errors) {
          Object.keys(r.body.errors).forEach(function (n) {
            showError(n, r.body.errors[n]);
          });
          status.textContent = "Fix the highlighted fields, then send again.";
          status.classList.add("is-error");
        } else {
          fail(r.body.error || "The request could not be saved.");
        }
      })
      .catch(function () {
        fail("The request could not be sent. Check your connection.");
      })
      .then(function () {
        submit.disabled = false;
        submit.textContent = "Send request";
        if (window.turnstile) window.turnstile.reset();
      });
  });
})();
