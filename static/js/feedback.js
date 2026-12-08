// Feedback form on the Feedback tab. Sends the feedback to the Worker API
// and shows a thank-you note when it is saved.
(function () {
  var form = document.getElementById("feedback-form");
  if (!form) return;
  var done = document.getElementById("feedback-done");
  var status = document.getElementById("feedback-status");
  var submit = form.querySelector('button[type="submit"]');

  function clearErrors() {
    form.querySelectorAll(".field-error").forEach(function (p) {
      p.textContent = "";
    });
    form.querySelectorAll("[aria-invalid]").forEach(function (el) {
      el.removeAttribute("aria-invalid");
    });
    status.textContent = "";
    status.classList.remove("is-error");
  }

  function showError(name, text) {
    var slot = document.getElementById("fe-" + name);
    if (slot) slot.textContent = text;
    var field = form.querySelector('[name="' + name + '"]');
    if (field) field.setAttribute("aria-invalid", "true");
  }

  function checkLocally(data) {
    var errors = {};
    if (!data.about) errors.about = "Choose what your feedback is about.";
    if (!data.message.trim()) errors.message = "Write a few words of feedback.";
    if (data.email.trim() && !form.elements.email.validity.valid)
      errors.email = "Enter a valid email, or leave it empty.";
    return errors;
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    clearErrors();

    var data = {};
    new FormData(form).forEach(function (value, key) {
      data[key] = value;
    });
    data.about = data.about || "";
    data.message = data.message || "";
    data.email = data.email || "";
    data.turnstileToken = data["cf-turnstile-response"] || "";
    delete data["cf-turnstile-response"];

    var errors = checkLocally(data);
    var names = Object.keys(errors);
    if (names.length) {
      names.forEach(function (n) {
        showError(n, errors[n]);
      });
      var first = form.querySelector('[name="' + names[0] + '"]');
      if (first) first.focus();
      status.textContent = "Fix the highlighted parts, then send again.";
      status.classList.add("is-error");
      return;
    }

    submit.disabled = true;
    submit.textContent = "Sending...";

    fetch(form.dataset.api, {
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
          form.reset();
          form.hidden = true;
          done.hidden = false;
          done.focus();
        } else if (r.status === 400 && r.body.errors) {
          Object.keys(r.body.errors).forEach(function (n) {
            showError(n, r.body.errors[n]);
          });
          status.textContent = "Fix the highlighted parts, then send again.";
          status.classList.add("is-error");
        } else {
          status.textContent =
            (r.body.error || "Your feedback could not be saved.") +
            " Please try again in a moment.";
          status.classList.add("is-error");
        }
      })
      .catch(function () {
        status.textContent =
          "Your feedback could not be sent. Check your connection.";
        status.classList.add("is-error");
      })
      .then(function () {
        submit.disabled = false;
        submit.textContent = "Send feedback";
        if (window.turnstile) window.turnstile.reset();
      });
  });
})();
