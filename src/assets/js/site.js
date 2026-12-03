// Mobile navigation toggle
(function () {
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("site-nav");
  if (!toggle || !nav) return;
  toggle.addEventListener("click", function () {
    var open = toggle.getAttribute("aria-expanded") === "true";
    toggle.setAttribute("aria-expanded", String(!open));
    document.body.classList.toggle("nav-open", !open);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && document.body.classList.contains("nav-open")) {
      toggle.setAttribute("aria-expanded", "false");
      document.body.classList.remove("nav-open");
      toggle.focus();
    }
  });
})();

// Solid header once the page scrolls past the top (home page hero)
(function () {
  var header = document.querySelector(".site-header");
  if (!header) return;
  var onScroll = function () { header.classList.toggle("scrolled", window.scrollY > 40); };
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });
})();

// Booking form: compose an email in the visitor's mail app.
// No server needed; works on a static Cloudflare Pages site.
(function () {
  var form = document.getElementById("booking-form");
  if (!form) return;

  // Pre-select from links like /contact/?trip=river-run or ?species=Lake%20Trout
  var params = new URLSearchParams(window.location.search);
  ["trip", "species"].forEach(function (key) {
    var value = params.get(key);
    var field = form.elements[key];
    if (!value || !field) return;
    Array.prototype.forEach.call(field.options, function (opt) {
      if (opt.value === value || opt.text === value) field.value = opt.value;
    });
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!form.reportValidity()) return;
    var f = form.elements;
    var tripText = f.trip.options[f.trip.selectedIndex].text;
    var lines = [
      "Name: " + f.name.value,
      "Email: " + f.email.value,
      f.phone.value ? "Phone: " + f.phone.value : null,
      "Preferred dates: " + f.dates.value,
      "Trip: " + tripText,
      "Target species: " + f.species.value,
      "Group size: " + f.group.value,
      "Experience: " + f.experience.value,
      "",
      f.message.value
    ].filter(function (l) { return l !== null; });
    var subject = "Trip inquiry: " + tripText + " (" + f.dates.value + ")";
    var href = "mailto:" + form.dataset.to +
      "?subject=" + encodeURIComponent(subject) +
      "&body=" + encodeURIComponent(lines.join("\n"));
    window.location.href = href;
    var note = document.getElementById("booking-sent");
    if (note) note.hidden = false;
  });
})();
