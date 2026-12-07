/* RTFMT. Released under the MIT License. */
$(function () {
  'use strict';

  const API = 'https://environment.data.gov.uk/flood-monitoring';
  const DAY = 24 * 60 * 60 * 1000;
  const HOUR = DAY / 24;
  const START = 'L2406'; // River Ouse at York
  const UNITS = {
    m: 'Levels are in metres on this station’s own gauge, so compare them with its usual range and not with other stations.',
    mASD: 'Levels are in metres above this station’s own zero point, so compare them with its usual range and not with other stations.',
    mAOD: 'Levels are in metres above Ordnance Datum, which is roughly average sea level.',
  };
  const NAMES = { Stage: 'River level', 'Downstream Stage': 'Downstream level', 'Tidal Level': 'Tide level', Groundwater: 'Groundwater level' };

  const time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' });
  const dayTime = new Intl.DateTimeFormat('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' });
  const metres = (n) => n.toFixed(2).replace(/^-0\.00$/, '0.00').replace('-', '−') + ' m';

  let stations = [];
  let station = null;
  let measure = null;
  let request = null;
  let chart = null;
  let shown = null; // { points, range } on screen now

  // Theme: follow the system unless the reader chooses the other one.
  const $scheme = $('meta[name="color-scheme"]');
  const systemDark = matchMedia('(prefers-color-scheme: dark)');
  const isDark = () => ($scheme.attr('content') === 'light dark' ? systemDark.matches : $scheme.attr('content') === 'dark');

  function setScheme(value) {
    $scheme.attr('content', value || 'light dark');
    if (shown) drawChart();
  }
  $('#theme').on('click', function () {
    const dark = !isDark();
    const value = dark === systemDark.matches ? null : dark ? 'dark' : 'light';
    setScheme(value);
    try {
      if (value) localStorage.setItem('theme', value);
      else localStorage.removeItem('theme');
    } catch { /* the choice lasts until the page closes */ }
  });
  $(window).on('storage', function (e) {
    const { key, newValue } = e.originalEvent;
    if (key === 'theme' || key === null) setScheme(['light', 'dark'].includes(newValue) ? newValue : null);
  });
  systemDark.addEventListener('change', () => shown && drawChart());

  // Search
  const plain = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const placeOf = (s) => [s.river, s.town !== s.name && s.town].filter(Boolean).join(', ');

  function search(term) {
    const words = plain(term).split(' ').filter(Boolean);
    if (!words.length) return [];
    const starts = (s) => (plain(s.name).startsWith(words[0]) || plain(s.town).startsWith(words[0]) ? 0 : 1);
    return stations.filter((s) => words.every((w) => s.find.includes(' ' + w))).sort((a, b) => starts(a) - starts(b)).slice(0, 40);
  }

  const $search = $('#search').autocomplete({
    minLength: 2,
    delay: 80,
    source: (q, done) => done(search(q.term).map((s) => ({ label: s.name, value: s.name, station: s }))),
    focus: () => false,
    select: (e, ui) => { open(ui.item.station, true); $search.val(''); return false; },
    messages: {
      noResults: 'No stations found.',
      results: (n) => (n === 1 ? '1 station found.' : n + ' stations found.') + ' Use the up and down arrow keys.',
    },
    response: (e, ui) => {
      if (!ui.content.length) ui.content.push({ label: stations.length ? 'No stations found' : 'Still loading stations', value: '', none: true });
    },
  });
  const widget = $search.autocomplete('instance');
  widget._resizeMenu = function () { this.menu.element.outerWidth(this.element.outerWidth()); };
  widget._renderItem = function ($list, item) {
    const $row = $('<div>').text(item.label);
    if (item.none) return $('<li class="ui-state-disabled">').append($row).appendTo($list);
    $('<small>').text(placeOf(item.station)).appendTo($row);
    return $('<li>').append($row).appendTo($list);
  };

  // Choosing a station
  function open(next, remember) {
    station = next;
    $('#station').prop('hidden', false);
    $('#name').text(station.name);
    $('#place').text(placeOf(station));
    document.title = station.name + ' water level | RTFMT';
    $('#picks a').each(function () {
      $(this).attr('aria-current', new URL(this.href).searchParams.get('station') === station.id ? 'true' : null);
    });
    if (remember) history.pushState(null, '', '?station=' + encodeURIComponent(station.id));

    $('#measure').empty().append(station.measures.map((m, i) => {
      const same = station.measures.filter((x) => x.kind === m.kind).length > 1;
      const name = NAMES[m.kind] || (/^\d+$/.test(m.kind) ? 'Sensor ' + m.kind : m.kind);
      return $('<option>').val(i).text(name + (same ? ' (' + m.unit + ')' : ''));
    }));
    $('#measure-pick').prop('hidden', station.measures.length < 2);
    measure = station.measures[0];
    load();
  }
  $('#measure').on('change', function () { measure = station.measures[this.value]; load(); });
  $('#retry').on('click', () => (stations.length ? load() : loadStations()));
  $('#picks').on('click', 'a', function (e) {
    const found = stations.find((s) => s.id === new URL(this.href).searchParams.get('station'));
    if (!found || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    open(found, true);
  });

  function say(text, canRetry) {
    $('#message').text(text);
    $('#retry').prop('hidden', !canRetry);
  }

  // Readings
  function load() {
    if (request) request.abort();
    shown = null;
    $('#result').prop('hidden', true);
    drawGauge([], measure.ranged ? station.range : null);
    say('Getting the latest readings. The Environment Agency’s service can take up to half a minute.');

    // Rounded to 15 minutes, so repeat visits can use a cached answer.
    const since = new Date(Math.floor((Date.now() - DAY) / 900000) * 900000).toISOString().replace('.000', '');
    const mine = request = $.ajax({
      url: API + '/id/measures/' + encodeURIComponent(measure.id) + '/readings',
      data: { since, _limit: 2000 },
      dataType: 'json',
      timeout: 45000,
    });
    mine.done(function (data) {
      if (mine !== request) return;
      const points = [].concat(data.items || [])
        .map((r) => ({ x: Date.parse(r.dateTime), y: r.value }))
        .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y))
        .sort((a, b) => a.x - b.x);
      if (!points.length) return say('This station has sent no readings in the last 24 hours. Try another one nearby.', true);
      say('');
      show(points);
    }).fail(function () {
      if (mine === request) say('The readings didn’t load. The Environment Agency’s service may be busy.', true);
    });
  }

  function show(points) {
    const last = points[points.length - 1];
    const range = measure.ranged ? station.range : null;
    shown = { points, range };

    // Compare with the reading closest to an hour earlier.
    const before = points.reduce((a, b) => (Math.abs(b.x - last.x + HOUR) < Math.abs(a.x - last.x + HOUR) ? b : a));
    const change = last.y - before.y;
    const known = Math.abs(last.x - before.x - HOUR) <= HOUR / 2;
    $('#level').text(metres(last.y));
    $('#trend').text(!known ? '' : Math.abs(change) < 0.01 ? 'Steady over the last hour' : (change > 0 ? 'Up ' : 'Down ') + Math.round(Math.abs(change) * 100) + ' cm in an hour');

    const above = range && last.y > range[1];
    $('#range').toggleClass('above', !!above).text(!range ? '' :
      (above ? 'Above' : last.y < range[0] ? 'Below' : 'Within') + ' its usual range of ' + metres(range[0]) + ' to ' + metres(range[1]));
    $('#when').text('Measured ' + dayTime.format(last.x) + (Date.now() - last.x > 3 * HOUR ? '. This station hasn’t reported since.' : ''));
    $('#unit').text(UNITS[measure.unit]);
    $('#rows').empty().append(points.slice().reverse().map((p) =>
      $('<tr>').append($('<td>').text(dayTime.format(p.x)), $('<td>').text(p.y.toFixed(3).replace('-', '−') + ' m'))));

    $('#result').prop('hidden', false);
    drawGauge(points, range);
    drawChart();
  }

  // Gauge board
  function drawGauge(points, range) {
    const level = points.length ? points[points.length - 1].y : null;
    const values = points.map((p) => p.y).concat(range || []);
    if (!values.length) values.push(0, 1);
    let min = Math.min(...values);
    let max = Math.max(...values);
    const spread = Math.max(max - min, 0.2);
    const step = [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50].find((s) => spread / s <= 6) || 100;
    min = Math.floor(min / step - 0.25) * step;
    max = Math.ceil(max / step + 0.25) * step;

    const top = 10, bottom = 450, left = 40, width = 100;
    const y = (v) => bottom - ((v - min) / (max - min)) * (bottom - top);
    const svg = [`<rect class="plate" x="${left}" y="${top}" width="${width}" height="${bottom - top}"/>`];
    const steps = Math.round((max - min) / step);
    const bar = (bottom - top) / steps / 10;
    for (let i = 0; i < steps; i++) {
      const base = y(min + i * step);
      for (let b = 0; b < 10; b += 2) svg.push(`<rect class="mark" x="${left + (b === 0 ? 0 : 8)}" y="${base - (b + 1) * bar}" width="${b === 0 ? 40 : 24}" height="${bar}"/>`);
      svg.push(`<rect class="mark" x="${left}" y="${base - 10 * bar}" width="8" height="${10 * bar}"/>`);
      svg.push(`<text class="num" x="${left + 48}" y="${base - 4}">${(min + i * step).toFixed(step < 0.1 ? 2 : 1).replace(/^-0\.0+$/, '0.0').replace('-', '−')}</text>`);
    }
    if (range) {
      const a = y(range[1]), b = y(range[0]), mid = (a + b) / 2;
      svg.push(`<path class="usual" d="M150 ${a}h12V${b}h-12"/><text class="usual-text" transform="translate(182 ${Math.min(Math.max(mid, 60), 400)}) rotate(-90)">usual range</text>`);
    }
    if (level !== null) {
      const w = y(level);
      const wave = `M10 ${w}q17.5 -8 35 0t35 0 35 0 35 0`;
      svg.push(`<path class="flood" d="${wave}V${bottom}H10z"/><path class="surface" d="${wave}"/>`);
    }
    $('#gauge').html(svg.join('')).attr('aria-label', level === null ? 'Gauge board, waiting for a reading' : 'Gauge board showing the water at ' + metres(level));
  }

  // Chart
  function colour(name) {
    const $probe = $('<i>').css('color', `var(${name})`).appendTo('body');
    const value = $probe.css('color');
    $probe.remove();
    return value;
  }

  function drawChart() {
    const { points, range } = shown;
    const water = colour('--water'), soft = colour('--soft'), line = colour('--line'), band = colour('--band');
    const end = Math.max(Date.now(), points[points.length - 1].x);
    const start = Math.min(end - DAY, points[0].x);
    const edge = (v) => ({ data: [{ x: start, y: v }, { x: end, y: v }], borderColor: band, borderWidth: 1.5, borderDash: [5, 5], pointRadius: 0, pointHitRadius: 0 });
    // Show a range limit only when the water is near it, so small changes stay visible.
    const values = points.map((p) => p.y);
    const low = Math.min(...values), high = Math.max(...values), room = Math.max(high - low, 0.1);
    const limits = (range || []).filter((v) => v > low - room && v < high + room);

    if (chart) chart.destroy();
    Chart.defaults.font.family = 'Ubuntu, system-ui, sans-serif';
    chart = new Chart($('#chart')[0], {
      type: 'line',
      data: { datasets: [{ data: points, borderColor: water, backgroundColor: water, borderWidth: 2.5, pointRadius: 0, pointHoverRadius: 5 }, ...limits.map(edge)] },
      options: {
        animation: false,
        maintainAspectRatio: false,
        interaction: { mode: 'nearest', axis: 'x', intersect: false },
        scales: {
          x: {
            type: 'linear', min: start, max: end,
            grid: { display: false }, border: { color: line },
            afterBuildTicks: (axis) => {
              const gap = (axis.width < 420 ? 6 : 3) * HOUR;
              axis.ticks = [];
              for (let t = Math.ceil(start / gap) * gap; t <= end; t += gap) axis.ticks.push({ value: t });
            },
            ticks: { color: soft, maxRotation: 0, callback: (v) => time.format(v) },
          },
          y: { suggestedMin: low - room * 0.15, suggestedMax: high + room * 0.15, grid: { color: line }, border: { display: false }, ticks: { color: soft, maxTicksLimit: 6, callback: (v) => metres(v) } },
        },
        plugins: {
          legend: { display: false },
          tooltip: { displayColors: false, filter: (i) => i.datasetIndex === 0, callbacks: { title: (i) => (i.length ? dayTime.format(i[0].parsed.x) : ''), label: (i) => i.parsed.y.toFixed(3) + ' m' } },
        },
      },
    });
  }

  // Start
  function fromAddress() {
    const id = new URLSearchParams(location.search).get('station');
    const found = stations.find((s) => s.id === id);
    open(found || stations.find((s) => s.id === START) || stations[0], false);
    if (id && !found) $('#place').prepend(document.createTextNode('That station isn’t in the list, so here is another. '));
  }

  function loadStations() {
    say('Loading stations.');
    $.ajax({ url: 'data/stations.json', dataType: 'json' }).done(function (data) {
      stations = data.stations.map(([id, name, river, town, range, measures]) => ({
        id, name, river, town, range,
        find: ' ' + plain([name, river, town, id].join(' ')),
        measures: measures.map(([mid, kind, unit, ranged]) => ({ id: mid, kind, unit, ranged: !!ranged })),
      }));
      $('#updated').text('Station list updated ' + new Date(data.updated).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) + '.');
      fromAddress();
    }).fail(function () {
      $('#station').prop('hidden', false);
      $('#name').text('Stations didn’t load');
      say('Check your connection and try again.', true);
    });
  }
  $(window).on('popstate', () => stations.length && fromAddress());
  loadStations();
});
