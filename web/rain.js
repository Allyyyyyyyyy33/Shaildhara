/* Rain forecast add-on for glacial lake panels. Weather only, not a flood prediction. */
(function () {
  var panel = document.getElementById('chainpanel');
  if (!panel) return;
  var lakes = null, lastKey = '';

  function loadLakes() {
    if (!lakes) lakes = fetch('data/glacial_lakes.geojson').then(function (r) { return r.json(); });
    return lakes;
  }
  function centre(geom) {
    var x = [], y = [];
    (function walk(c) {
      if (typeof c[0] === 'number') { x.push(c[0]); y.push(c[1]); } else c.forEach(walk);
    })(geom.coordinates);
    return { lon: (Math.min.apply(null, x) + Math.max.apply(null, x)) / 2,
             lat: (Math.min.apply(null, y) + Math.max.apply(null, y)) / 2 };
  }
  function day(s) {
    return new Date(s + 'T12:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  }

  function update() {
    var h = panel.querySelector('h2'), body = panel.querySelector('#chain-body');
    if (!h || !body || panel.textContent.indexOf('Glacial lake (static inventory)') < 0) return;
    if (panel.querySelector('#rain-card')) return;
    var title = h.textContent.trim();
    var card = document.createElement('div');
    card.id = 'rain-card';
    card.className = 'card';
    card.textContent = 'Loading rain forecast…';
    body.parentNode.insertBefore(card, body);
    var key = lastKey = title + Date.now();

    loadLakes().then(function (g) {
      var f = g.features.filter(function (f) {
        var p = f.properties;
        return p.name === title || 'Glacial lake ' + p.lid === title;
      });
      if (f.length !== 1) throw new Error('lake not matched');
      var c = centre(f[0].geometry);
      return fetch('https://api.open-meteo.com/v1/forecast?latitude=' + c.lat.toFixed(4) +
        '&longitude=' + c.lon.toFixed(4) +
        '&daily=precipitation_probability_max,precipitation_sum&forecast_days=3&timezone=Asia%2FKolkata');
    }).then(function (r) {
      if (!r.ok) throw new Error('forecast unavailable');
      return r.json();
    }).then(function (j) {
      if (key !== lastKey) return;
      var d = j.daily;
      var rows = d.time.map(function (t, i) {
        var p = d.precipitation_probability_max[i], mm = d.precipitation_sum[i];
        return '<li><strong>' + day(t) + ':</strong> ' + (p == null ? 'n/a' : Number(p) + '% chance') +
          (mm == null ? '' : ', ' + Number(mm) + ' mm expected') + '</li>';
      }).join('');
      card.innerHTML = '<strong>Rain and snow forecast near this lake</strong><ul>' + rows + '</ul>' +
        '<div class="small">Weather model forecast from <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a> ' +
        '(not an official Indian source). Chance of precipitation only. It is not a flood or lake outburst prediction.</div>';
    }).catch(function () {
      if (key === lastKey) card.textContent = 'Rain forecast not available right now.';
    });
  }
  new MutationObserver(update).observe(panel, { childList: true, subtree: true });
})();
