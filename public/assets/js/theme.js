// Light or dark, before anything is drawn (so a dark page never flashes white). It is a plain script in the <head>
// of index.html, admin/index.html and admin/preview.html; the buttons that change it are in lib/look.js.
//   html[data-theme] = light | dark                -> the colours in site.css and base.css
//   localStorage 'kb-theme' = light | dark, or nothing = the same as the visitor's phone or computer
(function () {
  var device = window.matchMedia('(prefers-color-scheme: dark)');
  function apply() {
    var choice = null;
    try { choice = localStorage.getItem('kb-theme'); } catch (e) { /* storage blocked: like the device */ }
    if (choice !== 'light' && choice !== 'dark') choice = device.matches ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', choice);
  }
  apply();
  if (device.addEventListener) device.addEventListener('change', apply);
  window.addEventListener('storage', apply);    // changed in another tab
  window.addEventListener('kb-theme', apply);   // changed here
}());
