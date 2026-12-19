(function () {
  var link = document.getElementById("home-link");
  if (!link) return;
  var path = location.pathname.replace(/\/[^/]*$/, "/");
  if (!path.endsWith("/")) path += "/";
  link.setAttribute("href", path);
})();
