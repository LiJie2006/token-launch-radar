// Token Radar dashboard: board, detail view, method, live comps. No network:
// all data comes from window.RADAR (data.js). Views are hash-routed so each
// can be opened directly: #/ board, #/p/<slug> detail, #/method, #/live.
// Filters also read the query string (?q=&cat=&chain=&watch=1&mintvl=&sort=).
(function () {
  'use strict';
  var R = window.RADAR;
  var view = document.getElementById('view');
  var headline = document.getElementById('headline');
  var sourceLine = document.getElementById('source-line');
  if (!R) { view.innerHTML = '<div class="card"><h2>No data</h2><p>data.js did not load.</p></div>'; return; }

  var rows = R.rows.slice();
  var bySlug = {};
  rows.forEach(function (r) { bySlug[r.slug] = r; });

  var cats = [], chains = [];
  rows.forEach(function (r) {
    if (r.category && cats.indexOf(r.category) < 0) cats.push(r.category);
    r.chains.forEach(function (c) { if (chains.indexOf(c) < 0) chains.push(c); });
  });
  cats.sort(); chains.sort();

  function money(n) {
    if (n === null || n === undefined) return '—';
    var abs = Math.abs(n);
    if (abs >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (abs >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (abs >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + Math.round(n);
  }
  function moneyFull(n) {
    if (n === null || n === undefined) return '—';
    return '$' + Math.round(n).toLocaleString('en-US');
  }
  function pct(n) {
    if (n === null || n === undefined) return '—';
    var s = (n > 0 ? '+' : '') + n.toFixed(1) + '%';
    var cls = n > 0 ? 'up' : n < 0 ? 'down' : 'flat';
    return '<span class="' + cls + '">' + s + '</span>';
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function params() { return new URLSearchParams(location.search); }
  function setParam(k, v) {
    var p = params();
    if (v === '' || v === null || v === undefined) p.delete(k); else p.set(k, v);
    history.replaceState(null, '', location.pathname + (p.toString() ? '?' + p : '') + location.hash);
  }

  var SORTS = {
    value: function (a, b) { return b.implied_value_usd - a.implied_value_usd; },
    tvl: function (a, b) { return b.tvl_usd - a.tvl_usd; },
    growth: function (a, b) { return (b.change_7d || 0) - (a.change_7d || 0); },
    age: function (a, b) { return (b.age_days || 0) - (a.age_days || 0); },
    name: function (a, b) { return a.name.localeCompare(b.name); },
  };

  function filtered() {
    var p = params();
    var q = (p.get('q') || '').toLowerCase();
    var cat = p.get('cat') || '';
    var chain = p.get('chain') || '';
    var watch = p.get('watch') === '1';
    var minTvl = parseFloat(p.get('mintvl') || '0') || 0;
    var sort = SORTS[p.get('sort')] ? p.get('sort') : 'value';
    var list = rows.filter(function (r) {
      if (watch && !r.on_watchlist) return false;
      if (cat && r.category !== cat) return false;
      if (chain && r.chains.indexOf(chain) < 0) return false;
      if (r.tvl_usd < minTvl) return false;
      if (q && (r.name + ' ' + r.slug + ' ' + (r.category || '')).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    list.sort(SORTS[sort]);
    return { list: list, sort: sort, q: q, cat: cat, chain: chain, watch: watch, minTvl: minTvl };
  }

  function option(value, current, label) {
    return '<option value="' + esc(value) + '"' + (value === current ? ' selected' : '') + '>' + esc(label || value) + '</option>';
  }

  function renderBoard() {
    var f = filtered();
    var p = params();
    var ctl = '<div class="controls">'
      + '<label>Search<input type="search" id="f-q" placeholder="Name, slug or category" value="' + esc(f.q) + '"></label>'
      + '<label>Category<select id="f-cat">' + option('', f.cat, 'All categories') + cats.map(function (c) { return option(c, f.cat); }).join('') + '</select></label>'
      + '<label>Chain<select id="f-chain">' + option('', f.chain, 'All chains') + chains.map(function (c) { return option(c, f.chain); }).join('') + '</select></label>'
      + '<label>Min TVL<select id="f-mintvl">'
      + option('', f.minTvl ? String(f.minTvl) : '', 'Any')
      + option('50000000', f.minTvl === 50000000 ? '50000000' : '', '$50M+')
      + option('100000000', f.minTvl === 100000000 ? '100000000' : '', '$100M+')
      + option('500000000', f.minTvl === 500000000 ? '500000000' : '', '$500M+')
      + option('1000000000', f.minTvl === 1000000000 ? '1000000000' : '', '$1B+')
      + '</select></label>'
      + '<label>Sort by<select id="f-sort">'
      + option('value', f.sort, 'Implied value') + option('tvl', f.sort, 'TVL')
      + option('growth', f.sort, '7-day growth') + option('age', f.sort, 'Age')
      + option('name', f.sort, 'Name')
      + '</select></label>'
      + '<label class="check"><input type="checkbox" id="f-watch"' + (f.watch ? ' checked' : '') + '> Watchlist only</label>'
      + '<span class="count">Showing <b>' + f.list.length + '</b> of <b>' + rows.length + '</b> pre-token protocols</span>'
      + '</div>';
    var head = '<tr><th>#</th><th>Protocol</th><th>Category</th><th>Chains</th>'
      + '<th class="num">TVL</th><th class="num">7d</th><th class="num">Implied value</th><th class="num">Peer ×</th></tr>';
    var body = f.list.map(function (r) {
      return '<tr data-slug="' + esc(r.slug) + '"><td>' + r.rank + '</td>'
        + '<td><span class="name">' + esc(r.name) + '</span>'
        + (r.on_watchlist ? '<span class="badge watch">WATCHLIST</span>' : '')
        + '<br><span class="note">' + esc(r.slug) + '</span></td>'
        + '<td>' + esc(r.category || '—') + '</td>'
        + '<td>' + esc(r.chains.slice(0, 3).join(', ') || '—') + '</td>'
        + '<td class="num">' + money(r.tvl_usd) + '</td>'
        + '<td class="num">' + pct(r.change_7d) + '</td>'
        + '<td class="num"><b>' + money(r.implied_value_usd) + '</b></td>'
        + '<td class="num">' + r.peer_multiple.toFixed(2) + '×</td></tr>';
    }).join('');
    view.innerHTML = ctl + '<table><thead>' + head + '</thead><tbody>'
      + (body || '<tr><td colspan="8">No protocols match these filters.</td></tr>') + '</tbody></table>'
      + '<p class="note">Click a row for the detail view and farm plan. Implied value = TVL × peer multiple × growth × maturity × breadth. Ranks are fixed by implied value; sorting reorders the display only.</p>';
    document.getElementById('f-q').addEventListener('input', function (e) { setParam('q', e.target.value); renderBoardKeepFocus(); });
    document.getElementById('f-cat').addEventListener('change', function (e) { setParam('cat', e.target.value); renderBoard(); });
    document.getElementById('f-chain').addEventListener('change', function (e) { setParam('chain', e.target.value); renderBoard(); });
    document.getElementById('f-mintvl').addEventListener('change', function (e) { setParam('mintvl', e.target.value); renderBoard(); });
    document.getElementById('f-sort').addEventListener('change', function (e) { setParam('sort', e.target.value); renderBoard(); });
    document.getElementById('f-watch').addEventListener('change', function (e) { setParam('watch', e.target.checked ? '1' : ''); renderBoard(); });
    view.querySelectorAll('tbody tr[data-slug]').forEach(function (tr) {
      tr.addEventListener('click', function () { location.hash = '#/p/' + tr.getAttribute('data-slug'); });
    });
  }
  function renderBoardKeepFocus() {
    var pos = document.getElementById('f-q');
    var val = pos.value, sel = pos.selectionStart;
    renderBoard();
    var again = document.getElementById('f-q');
    again.focus(); again.setSelectionRange(sel, sel);
  }

  function renderDetail(slug) {
    var r = bySlug[slug];
    if (!r) { view.innerHTML = '<div class="card"><h2>Not on the board</h2><p>No ranked protocol has the slug ' + esc(slug) + '.</p></div>'; return; }
    var peers = R.live.filter(function (l) { return l.category === r.category; }).slice(0, 5);
    var steps = r.farm_steps.map(function (s, i) { return '<li><b>Step ' + (i + 1) + '.</b> ' + esc(s) + '</li>'; }).join('');
    view.innerHTML = '<a class="back" href="#/">← Back to the board</a>'
      + '<div class="card"><h2>' + esc(r.name) + (r.on_watchlist ? ' <span class="badge watch">WATCHLIST</span>' : '') + '</h2>'
      + '<p>Rank <b>#' + r.rank + '</b> of ' + rows.length + ' · ' + esc(r.category || 'Uncategorised') + ' · ' + esc(r.chains.join(', ') || '—')
      + ' · Tracked since ' + esc(r.listed_at || 'unknown') + (r.age_days !== null ? ' (' + r.age_days + ' days)' : '') + '</p>'
      + '<h3>Implied value: ' + moneyFull(r.implied_value_usd) + '</h3>'
      + '<table class="kv"><tbody>'
      + '<tr><td>TVL</td><td><b>' + moneyFull(r.tvl_usd) + '</b></td></tr>'
      + '<tr><td>7-day TVL change</td><td><b>' + (r.change_7d === null ? 'not reported' : (r.change_7d > 0 ? '+' : '') + r.change_7d.toFixed(1) + '%') + '</b></td></tr>'
      + '<tr><td>Peer multiple (' + esc(r.peer_category) + ')</td><td><b>' + r.peer_multiple.toFixed(2) + '×</b></td></tr>'
      + '<tr><td>Growth multiplier</td><td><b>' + r.growth_multiplier.toFixed(2) + '×</b></td></tr>'
      + '<tr><td>Maturity multiplier</td><td><b>' + r.maturity_multiplier.toFixed(2) + '×</b></td></tr>'
      + '<tr><td>Breadth multiplier (' + r.chains.length + ' chain' + (r.chains.length === 1 ? '' : 's') + ')</td><td><b>' + r.breadth_multiplier.toFixed(2) + '×</b></td></tr>'
      + '</tbody></table>'
      + '<p class="note">Implied value = ' + moneyFull(r.tvl_usd) + ' × ' + r.peer_multiple.toFixed(2) + ' × '
      + r.growth_multiplier.toFixed(2) + ' × ' + r.maturity_multiplier.toFixed(2) + ' × ' + r.breadth_multiplier.toFixed(2)
      + '. The peer multiple is the median market-cap / TVL of live-token protocols in the same category, from this snapshot.</p>'
      + '<h3>How to farm it</h3><ol class="steps">' + steps + '</ol>'
      + '<p class="note">The protocol records no token in the snapshot. That is the record, not proof it has none — and no farm plan can promise a token or an airdrop.</p>'
      + (peers.length ? '<h3>Live peers in ' + esc(r.category || 'the same category') + '</h3><table class="kv"><tbody>'
        + peers.map(function (l) { return '<tr><td>' + esc(l.name) + '</td><td>MCap ' + money(l.mcap_usd) + ' · TVL ' + money(l.tvl_usd) + ' · ' + (l.multiple === null ? '—' : l.multiple.toFixed(2) + '×') + '</td></tr>'; }).join('')
        + '</tbody></table>' : '')
      + '</div>';
  }

  function renderMethod() {
    var m = R.model;
    var rowsHtml = R.peer_multiples.map(function (pm) {
      return '<tr><td>' + esc(pm.category) + '</td><td class="num">' + pm.peers + '</td><td class="num"><b>' + pm.multiple.toFixed(2) + '×</b></td></tr>';
    }).join('');
    view.innerHTML = '<div class="card"><h2>How it is priced</h2>'
      + '<p><b>Model ' + esc(R.model_version) + ' — peer multiples.</b> A pre-token protocol is worth what the market already pays for the same kind of business. For each category, the multiple is the median market-cap / TVL of the live-token protocols in that category, taken from this same sealed snapshot. Categories with fewer than ' + m.min_peers + ' live peers use the global median of <b>' + R.global_multiple.toFixed(2) + '×</b>. Multiples are clamped to ' + m.multiple_floor + '–' + m.multiple_cap + '×.</p>'
      + '<p class="mono">implied = TVL × peerMultiple × growth × maturity × breadth\n'
      + 'growth   = 1 + clamp(7d change, ' + m.growth_floor + '%, +' + m.growth_cap + '%) / 100 × ' + m.growth_weight + '\n'
      + 'maturity = ' + m.maturity_floor + ' + ' + m.maturity_range + ' × min(age, ' + m.maturity_days + 'd) / ' + m.maturity_days + 'd   (unknown age: ' + m.unknown_age_factor + ')\n'
      + 'breadth  = 1 + ' + m.breadth_per_chain + ' × min(chains − 1, ' + m.breadth_max_chains + ')</p>'
      + '<p>No protocol name is special-cased: the same function scores all ' + rows.length + ' rows. The board ranks every protocol the snapshot records as pre-token that is not a wrapped, staked or bridged product, not a CEX, not a versioned pool and not an exchange product — all ' + R.watchlist_size + ' watchlist slugs plus ' + (rows.length - R.watchlist_size) + ' early ones below the $' + (R.floor_usd / 1e6) + 'M watchlist floor. Live-token protocols are never ranked; they are the comps.</p>'
      + '<h3>Peer multiples by category</h3>'
      + '<table><thead><tr><th>Category</th><th class="num">Live peers</th><th class="num">Median mcap / TVL</th></tr></thead><tbody>' + rowsHtml + '</tbody></table>'
      + '<p class="note">Global fallback multiple: ' + R.global_multiple.toFixed(2) + '× across all live-token protocols with a market cap and TVL.</p>'
      + '</div>';
  }

  function renderLive() {
    var body = R.live.map(function (l) {
      return '<tr><td><span class="name">' + esc(l.name) + '</span><br><span class="note">' + esc(l.slug) + '</span></td>'
        + '<td>' + esc(l.category || '—') + '</td>'
        + '<td class="num">' + money(l.mcap_usd) + '</td>'
        + '<td class="num">' + money(l.tvl_usd) + '</td>'
        + '<td class="num">' + (l.multiple === null ? '—' : l.multiple.toFixed(2) + '×') + '</td>'
        + '<td class="num">' + pct(l.change_7d) + '</td></tr>';
    }).join('');
    view.innerHTML = '<div class="card"><h2>Live-token comps</h2>'
      + '<p>The ' + R.live.length + ' largest protocols whose token already trades, at the market\'s own values. They are the comparables the peer multiples are built from — they are never ranked on the board, because their launch already happened.</p></div>'
      + '<table><thead><tr><th>Protocol</th><th>Category</th><th class="num">Market cap</th><th class="num">TVL</th><th class="num">mcap / TVL</th><th class="num">7d</th></tr></thead><tbody>' + body + '</tbody></table>';
  }

  function route() {
    var h = location.hash || '#/';
    document.querySelectorAll('.tabs a').forEach(function (a) { a.removeAttribute('aria-current'); });
    var tab = 'board';
    if (h.indexOf('#/p/') === 0) { renderDetail(h.slice(4)); }
    else if (h === '#/method') { tab = 'method'; renderMethod(); }
    else if (h === '#/live') { tab = 'live'; renderLive(); }
    else { renderBoard(); }
    var active = document.querySelector('.tabs a[data-tab="' + tab + '"]');
    if (active) active.setAttribute('aria-current', 'page');
    view.setAttribute('aria-busy', 'false');
    window.scrollTo(0, 0);
  }

  headline.textContent = rows.length + ' pre-token protocols ranked by implied value · '
    + R.watchlist_size + ' on the watchlist · snapshot as of ' + R.as_of
    + ' · top implied value ' + money(rows[0].implied_value_usd) + ' (' + rows[0].name + ')';
  sourceLine.textContent = 'Source: ' + R.source + '. Snapshot floor for the watchlist: $' + (R.floor_usd / 1e6) + 'M TVL.';
  window.addEventListener('hashchange', route);
  route();
})();
