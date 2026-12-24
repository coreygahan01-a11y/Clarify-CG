const button = document.querySelector("[data-print]");
if (button) {
  button.addEventListener("click", () => window.print());
}

if (new URLSearchParams(window.location.search).get("print") === "1") {
  window.addEventListener("load", () => window.print());
}
