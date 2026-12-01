/* Enfantillage — seasonal theme switch. Loaded in <head> so the theme applies before the page draws.
   Christmas is on for everyone until the end of 31 December 2026, and always for any host containing "christmas"
   (e.g. enfantillage-christmas.vercel.app). Preview with ?theme=christmas; ?theme=default turns it off for that visit. */
(function () {
  var KEY = 'enf_theme', theme = '';
  try {
    var q = new URLSearchParams(location.search).get('theme');
    if (q === 'christmas' || q === 'default') sessionStorage.setItem(KEY, q);
    theme = sessionStorage.getItem(KEY) || '';
  } catch (e) { /* private mode */ }
  // Christmas season on the main site: on for everyone until the end of 31 December 2026 (Beirut time), then the normal look comes back by itself
  var season = Date.now() < Date.parse('2027-01-01T00:00:00+02:00');
  if (season || /christmas|xmas|noel/i.test(location.hostname)) theme = theme === 'default' ? '' : 'christmas';
  if (theme === 'christmas') document.documentElement.classList.add('theme-xmas');
  window.ENF_THEME = theme === 'christmas' ? 'christmas' : 'default';
})();
