// Token Radar v2 dashboard: board, detail with multiplier waterfall, method
// with shrinkage audit, live comps. No network: data is window.RADAR.
// Hash routes: #/ board, #/p/<slug> detail, #/method, #/live. Filters also
// read the query string (?q=&cat=&chain=&watch=1&mintvl=&sort=&chip=).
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
    var a = Math.abs(n);
    if (a >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (a >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (a >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + Math.round(n);
  }
  function moneyFull(n) {
    return n === null || n === undefined ? '—' : '$' + Math.round(n).toLocaleString('en-US');
  }
  function pct(n) {
    if (n === null || n === undefined) return '—';
    var cls = n > 0 ? 'up' : n < 0 ? 'down' : 'flat';
    return '<span class="' + cls + '">' + (n > 0 ? '+' : '') + n.toFixed(1) + '%</span>';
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
    multiple: function (a, b) { return b.peer_multiple - a.peer_multiple; },
    name: function (a, b) { return a.name.localeCompare(b.name); }
  };
  var CHIPS = [
    ['watch', 'Watchlist 40'], ['top25', 'Top 25'], ['growing', 'Growing 7d'],
    ['big', 'TVL $50M+'], ['multi', 'Multi-chain'], ['conf', 'High confidence']
  ];
  function chipHit(chip, r) {
    if (chip === 'watch') return r.on_watchlist;
    if (chip === 'top25') return r.rank <= 25;
    if (chip === 'growing') return (r.change_7d || 0) > 0;
    if (chip === 'big') return r.tvl_usd >= R.floor_usd;
    if (chip === 'multi') return r.chains.length >= 4;
    if (chip === 'conf') return r.confidence === 'high';
    return true;
  }
  function filtered() {
    var p = params();
    var q = (p.get('q') || '').toLowerCase();
    var cat = p.get('cat') || '', chain = p.get('chain') || '', chip = p.get('chip') || '';
    var watch = p.get('watch') === '1';
    var minTvl = parseFloat(p.get('mintvl') || '0') || 0;
    var sort = SORTS[p.get('sort')] ? p.get('sort') : 'value';
    var list = rows.filter(function (r) {
      if (watch && !r.on_watchlist) return false;
      if (chip && !chipHit(chip, r)) return false;
      if (cat && r.category !== cat) return false;
      if (chain && r.chains.indexOf(chain) < 0) return false;
      if (r.tvl_usd < minTvl) return false;
      if (q && (r.name + ' ' + r.slug + ' ' + (r.category || '') + ' ' + r.family).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    list.sort(SORTS[sort]);
    return { list: list, sort: sort, q: q, cat: cat, chain: chain, chip: chip, watch: watch, minTvl: minTvl };
  }
  function option(value, current, label) {
    return '<option value="' + esc(value) + '"' + (value === current ? ' selected' : '') + '>' + esc(label || value) + '</option>';
  }

  // Inline SVG histogram of implied values (log-spaced buckets from data.js).
  function histogramSvg() {
    var h = R.histogram, max = 1;
    h.forEach(function (b) { if (b.rows > max) max = b.rows; });
    var bars = h.map(function (b, i) {
      var bh = Math.round(64 * b.rows / max), x = 8 + i * 52;
      return '<rect x="' + x + '" y="' + (78 - bh) + '" width="38" height="' + bh + '" rx="3" class="bar"></rect>'
        + '<text x="' + (x + 19) + '" y="' + (72 - bh) + '" class="svgnum">' + b.rows + '</text>'
        + '<text x="' + (x + 19) + '" y="94" class="svglab">' + esc(b.label) + '</text>';
    }).join('');
    return '<svg viewBox="0 0 330 102" role="img" aria-label="Implied value distribution">' + bars + '</svg>';
  }
  // Inline SVG bars: implied value by category (top 8).
  function categorySvg() {
    var c = R.category_totals, max = c.length ? c[0].implied_usd : 1;
    return c.map(function (e) {
      var w = Math.max(2, Math.round(100 * e.implied_usd / max));
      return '<div class="catrow"><span class="catname">' + esc(e.category) + ' <span class="note">(' + e.rows + ')</span></span>'
        + '<span class="catbar"><span style="width:' + w + '%"></span></span>'
        + '<span class="catval">' + money(e.implied_usd) + '</span></div>';
    }).join('');
  }
  function kpiStrip() {
    var k = [
      [rows.length, 'pre-token ranked'], [R.watchlist_size + '/40', 'watchlist covered'],
      [money(R.total_implied_usd), 'total implied value'], [money(R.median_implied_usd), 'median implied'],
      [R.global_multiple.toFixed(2) + '×', 'global peer multiple'], [R.growing_count, 'growing in 7d']
    ];
    return '<div class="kpis">' + k.map(function (e) {
      return '<div class="kpi"><b>' + e[0] + '</b><span>' + e[1] + '</span></div>';
    }).join('') + '</div>';
  }

  function renderBoard() {
    var f = filtered();
    var chips = '<div class="chips">' + CHIPS.map(function (c) {
      return '<button type="button" class="chip' + (f.chip === c[0] ? ' on' : '') + '" data-chip="' + c[0] + '">' + c[1] + '</button>';
    }).join('') + (f.chip ? '<button type="button" class="chip clear" data-chip="">Clear</button>' : '') + '</div>';
    var ctl = '<div class="controls">'
      + '<label>Search<input type="search" id="f-q" placeholder="Name, slug, category" value="' + esc(f.q) + '"></label>'
      + '<label>Category<select id="f-cat">' + option('', f.cat, 'All categories') + cats.map(function (c) { return option(c, f.cat); }).join('') + '</select></label>'
      + '<label>Chain<select id="f-chain">' + option('', f.chain, 'All chains') + chains.map(function (c) { return option(c, f.chain); }).join('') + '</select></label>'
      + '<label>Min TVL<select id="f-mintvl">' + option('', f.minTvl ? String(f.minTvl) : '', 'Any')
      + option('50000000', f.minTvl === 50000000 ? '50000000' : '', '$50M+')
      + option('100000000', f.minTvl === 100000000 ? '100000000' : '', '$100M+')
      + option('500000000', f.minTvl === 500000000 ? '500000000' : '', '$500M+')
      + option('1000000000', f.minTvl === 1000000000 ? '1000000000' : '', '$1B+') + '</select></label>'
      + '<label>Sort by<select id="f-sort">' + option('value', f.sort, 'Implied value')
      + option('tvl', f.sort, 'TVL') + option('growth', f.sort, '7-day growth')
      + option('age', f.sort, 'Age') + option('multiple', f.sort, 'Peer multiple')
      + option('name', f.sort, 'Name') + '</select></label>'
      + '<span class="count">Showing <b>' + f.list.length + '</b> of <b>' + rows.length + '</b></span></div>';
    var head = '<tr><th>#</th><th>Protocol</th><th>Category</th><th class="num">TVL</th>'
      + '<th class="num">7d</th><th class="num">Implied value (IQR)</th><th class="num">Peer ×</th><th>Conf.</th></tr>';
    var body = f.list.map(function (r) {
      return '<tr data-slug="' + esc(r.slug) + '"><td>' + r.rank + '</td>'
        + '<td><span class="name">' + esc(r.name) + '</span>'
        + (r.on_watchlist ? '<span class="badge watch">WATCHLIST</span>' : '')
        + '<br><span class="note">' + esc(r.chains.slice(0, 3).join(', ') || '—') + '</span></td>'
        + '<td>' + esc(r.category || '—') + '<br><span class="note">' + esc(r.family) + '</span></td>'
        + '<td class="num">' + money(r.tvl_usd) + '</td>'
        + '<td class="num">' + pct(r.change_7d) + '</td>'
        + '<td class="num"><b>' + money(r.implied_value_usd) + '</b><br><span class="note">'
        + money(r.implied_low_usd) + '–' + money(r.implied_high_usd) + '</span></td>'
        + '<td class="num">' + r.peer_multiple.toFixed(2) + '×</td>'
        + '<td><span class="conf ' + r.confidence + '">' + r.confidence + '</span></td></tr>';
    }).join('');
    view.innerHTML = kpiStrip()
      + '<div class="panels"><div class="card panel"><h3>Implied-value distribution</h3>' + histogramSvg()
      + '<p class="note">Rows per value bucket. The board is a long tail: most pre-token value sits in a few large protocols.</p></div>'
      + '<div class="card panel"><h3>Implied value by category</h3>' + categorySvg()
      + '<p class="note">Top categories by summed implied value; counts are ranked rows.</p></div></div>'
      + chips + ctl
      + '<table><thead>' + head + '</thead><tbody>'
      + (body || '<tr><td colspan="8">No protocols match these filters.</td></tr>') + '</tbody></table>'
      + '<p class="note">Click a row for the multiplier waterfall and farm plan. Implied = TVL × shrunk peer multiple × six proxy multipliers; the range is the peer IQR. Ranks are strictly decreasing in implied value.</p>';
    document.getElementById('f-q').addEventListener('input', function (e) { setParam('q', e.target.value); renderBoardKeepFocus(); });
    document.getElementById('f-cat').addEventListener('change', function (e) { setParam('cat', e.target.value); renderBoard(); });
    document.getElementById('f-chain').addEventListener('change', function (e) { setParam('chain', e.target.value); renderBoard(); });
    document.getElementById('f-mintvl').addEventListener('change', function (e) { setParam('mintvl', e.target.value); renderBoard(); });
    document.getElementById('f-sort').addEventListener('change', function (e) { setParam('sort', e.target.value); renderBoard(); });
    view.querySelectorAll('.chip').forEach(function (b) {
      b.addEventListener('click', function () { setParam('chip', b.getAttribute('data-chip')); renderBoard(); });
    });
    view.querySelectorAll('tbody tr[data-slug]').forEach(function (tr) {
      tr.addEventListener('click', function () { location.hash = '#/p/' + tr.getAttribute('data-slug'); });
    });
  }
  function renderBoardKeepFocus() {
    var pos = document.getElementById('f-q'), sel = pos.selectionStart;
    renderBoard();
    var again = document.getElementById('f-q');
    again.focus(); again.setSelectionRange(sel, sel);
  }

  // Waterfall: running value after each multiplier, bar = log scale position.
  function waterfall(r) {
    var m = r.multipliers;
    var steps = [
      ['TVL', null, r.tvl_usd],
      ['× peer multiple ' + r.peer_multiple.toFixed(2) + '× (' + r.peer_category + ', ' + r.peer_count + ' live peers)', r.peer_multiple, null],
      ['× momentum proxy (7d ' + (r.change_7d === null ? 'not reported' : (r.change_7d > 0 ? '+' : '') + r.change_7d.toFixed(1) + '%') + ')', m.momentum, null],
      ['× readiness proxy (' + (r.age_days === null ? 'age unknown' : r.age_days + ' days, no token') + ')', m.readiness, null],
      ['× breadth proxy (' + r.chains.length + ' chain' + (r.chains.length === 1 ? '' : 's') + ')', m.breadth, null],
      ['× scale proxy (log TVL)', m.scale, null],
      ['× validation proxy (size/age/breadth evidence)', m.validation, null],
      ['× dominance proxy (' + Math.round(r.category_tvl_share * 100) + '% of category TVL)', m.dominance, null]
    ];
    var run = r.tvl_usd, lo = Math.log10(Math.max(1, Math.min(r.tvl_usd, r.implied_low_usd)));
    var hi = Math.log10(Math.max(r.implied_high_usd, r.tvl_usd));
    var html = steps.map(function (s) {
      if (s[1] !== null) run = run * s[1];
      var w = Math.max(2, Math.round(100 * (Math.log10(Math.max(1, run)) - lo) / Math.max(0.1, hi - lo)));
      return '<div class="wfrow"><span class="wflab">' + esc(s[0]) + '</span>'
        + '<span class="wfbar"><span style="width:' + w + '%"></span></span>'
        + '<span class="wfval">' + money(run) + '</span></div>';
    }).join('');
    return html + '<p class="note">Proxy product ' + m.product.toFixed(2) + '× (clamped). '
      + 'IQR interval ' + moneyFull(r.implied_low_usd) + ' – ' + moneyFull(r.implied_high_usd)
      + ' from peer multiples ' + r.peer_low_multiple.toFixed(2) + '×–' + r.peer_high_multiple.toFixed(2)
      + '×. The snapshot has no revenue, funding or points data, so every multiplier is a labelled proxy, not an observation.</p>';
  }

  function renderDetail(slug) {
    var r = bySlug[slug];
    if (!r) { view.innerHTML = '<div class="card"><h2>Not on the board</h2><p>No ranked protocol has the slug ' + esc(slug) + '.</p></div>'; return; }
    var peers = R.live.filter(function (l) { return l.category === r.category; }).slice(0, 5);
    var steps = r.farm_steps.map(function (s, i) { return '<li><b>Step ' + (i + 1) + '.</b> ' + esc(s) + '</li>'; }).join('');
    view.innerHTML = '<a class="back" href="#/">← Back to the board</a>'
      + '<div class="card"><h2>' + esc(r.name) + (r.on_watchlist ? ' <span class="badge watch">WATCHLIST</span>' : '')
      + ' <span class="conf ' + r.confidence + '">' + r.confidence + ' confidence</span></h2>'
      + '<p>Rank <b>#' + r.rank + '</b> of ' + rows.length + ' · ' + esc(r.category || 'Uncategorised')
      + ' (' + esc(r.family) + ') · ' + esc(r.chains.join(', ') || '—')
      + ' · tracked since ' + esc(r.listed_at || 'unknown')
      + (r.age_days !== null ? ' (' + r.age_days + ' days)' : '') + '</p>'
      + '<h3>Implied value: ' + moneyFull(r.implied_value_usd) + '</h3>'
      + waterfall(r)
      + '<h3>How to farm it (' + r.farm_steps.length + ' steps)</h3><ol class="steps">' + steps + '</ol>'
      + '<p class="note">The protocol records no token in the snapshot. That is the record, not proof it has none — and no farm plan can promise a token or an airdrop.</p>'
      + (peers.length ? '<h3>Live peers in ' + esc(r.category || 'the same category') + '</h3><table class="kv"><tbody>'
        + peers.map(function (l) {
          return '<tr><td>' + esc(l.name) + '</td><td>MCap ' + money(l.mcap_usd) + ' · TVL ' + money(l.tvl_usd)
            + ' · ' + (l.multiple === null ? '—' : l.multiple.toFixed(2) + '×') + '</td></tr>';
        }).join('') + '</tbody></table>' : '')
      + '</div>';
  }

  function renderMethod() {
    var m = R.model;
    var famRows = R.family_multiples.map(function (f) {
      return '<tr><td>' + esc(f.family) + '</td><td class="num">' + f.peers + '</td><td class="num"><b>' + f.multiple.toFixed(2) + '×</b></td></tr>';
    }).join('');
    var catRows = R.peer_multiples.map(function (pm) {
      return '<tr><td>' + esc(pm.category) + (pm.thin ? ' <span class="badge">thin</span>' : '') + '</td>'
        + '<td>' + esc(pm.family) + '</td><td class="num">' + pm.peers + '</td>'
        + '<td class="num">' + pm.raw_median.toFixed(2) + '×</td>'
        + '<td class="num"><b>' + pm.multiple.toFixed(2) + '×</b></td>'
        + '<td class="num">' + pm.low.toFixed(2) + '–' + pm.high.toFixed(2) + '×</td></tr>';
    }).join('');
    view.innerHTML = '<div class="card"><h2>How it is priced</h2>'
      + '<p><b>Model ' + esc(R.model_version) + '.</b> A pre-token protocol is worth what the market already pays for the same kind of business — but a raw category median is noisy, so this model shrinks it twice before trusting it.</p>'
      + '<p class="mono">implied = TVL × peerMultiple × momentum × readiness × breadth × scale × validation × dominance\n'
      + 'peer ratios winsorised to [' + R.winsor_low.toFixed(2) + '×, ' + R.winsor_high.toFixed(2) + '×] (global 2–98th pct, hard cap ' + m.multiple_cap + '×)\n'
      + 'family median shrunk to global ' + R.global_multiple.toFixed(2) + '× (k=' + m.family_shrink_k + '); category shrunk to family (k=' + m.category_shrink_k + ', thin k=' + m.thin_category_shrink_k + ', cap ' + m.thin_multiple_cap + '×)\n'
      + 'momentum = 1 + ' + m.momentum_weight + '·tanh(7d% / ' + m.momentum_scale_pct + ')   readiness = ' + m.readiness_floor + '–' + (m.readiness_floor + m.readiness_range).toFixed(2) + ' by log age\n'
      + 'breadth = 1 + ' + m.breadth_per_chain + '·min(chains−1, ' + m.breadth_max_chains + ')   scale/validation/dominance: bounded proxies, product clamped [' + m.adjustment_floor + ', ' + m.adjustment_cap + ']</p>'
      + '<p><b>Honest limits.</b> The snapshot carries ten fields and no revenue, funding, points or user data. Momentum, readiness, scale, validation and dominance are <b>proxies</b> built from TVL, 7-day change, age, chains and category share — labelled as proxies everywhere, never as observations. CEX and Chain peers are excluded from comps. The IQR range beside each value is the peer quartiles, shrunk the same way.</p>'
      + '<p>No name is special-cased: one function scores all ' + rows.length + ' rows — all ' + R.watchlist_size
      + ' watchlist slugs plus ' + (rows.length - R.watchlist_size) + ' early protocols below the $'
      + (R.floor_usd / 1e6) + 'M floor. Values are strictly decreasing by rank. Live-token protocols are never ranked; they are the comps.</p>'
      + '<h3>Family multiples (shrunk toward global)</h3>'
      + '<table><thead><tr><th>Family</th><th class="num">Live peers</th><th class="num">Multiple</th></tr></thead><tbody>' + famRows + '</tbody></table>'
      + '<h3>Category multiples: raw median → shrunk (audit)</h3>'
      + '<table><thead><tr><th>Category</th><th>Family</th><th class="num">Peers</th><th class="num">Raw median</th><th class="num">Used</th><th class="num">IQR</th></tr></thead><tbody>' + catRows + '</tbody></table>'
      + '<p class="note">Thin = fewer than ' + m.thin_peer_threshold + ' live peers: stronger shrinkage (k=' + m.thin_category_shrink_k + ') and a tighter cap, so one explosive comp cannot price a category.</p></div>';
  }

  function renderLive() {
    var body = R.live.map(function (l) {
      return '<tr><td><span class="name">' + esc(l.name) + '</span><br><span class="note">' + esc(l.slug) + '</span></td>'
        + '<td>' + esc(l.category || '—') + '</td><td class="num">' + money(l.mcap_usd) + '</td>'
        + '<td class="num">' + money(l.tvl_usd) + '</td>'
        + '<td class="num">' + (l.multiple === null ? '—' : l.multiple.toFixed(2) + '×') + '</td>'
        + '<td class="num">' + pct(l.change_7d) + '</td></tr>';
    }).join('');
    view.innerHTML = '<div class="card"><h2>Live-token comps</h2>'
      + '<p>The ' + R.live.length + ' largest protocols whose token already trades, at the market\'s own values. They build the peer multiples and are never ranked — their launch already happened. The board separates them from the pre-token rows by construction.</p></div>'
      + '<table><thead><tr><th>Protocol</th><th>Category</th><th class="num">Market cap</th><th class="num">TVL</th><th class="num">mcap / TVL</th><th class="num">7d</th></tr></thead><tbody>' + body + '</tbody></table>';
  }

  function route() {
    var h = location.hash || '#/';
    document.querySelectorAll('.tabs a').forEach(function (a) { a.removeAttribute('aria-current'); });
    var tab = 'board';
    if (h.indexOf('#/p/') === 0) renderDetail(decodeURIComponent(h.slice(4)));
    else if (h === '#/method') { tab = 'method'; renderMethod(); }
    else if (h === '#/live') { tab = 'live'; renderLive(); }
    else renderBoard();
    var active = document.querySelector('.tabs a[data-tab="' + tab + '"]');
    if (active) active.setAttribute('aria-current', 'page');
    view.setAttribute('aria-busy', 'false');
    window.scrollTo(0, 0);
  }
  headline.textContent = rows.length + ' pre-token protocols ranked by implied value · '
    + R.watchlist_size + ' on the watchlist · snapshot as of ' + R.as_of
    + ' · top ' + money(rows[0].implied_value_usd) + ' (' + rows[0].name + ')';
  sourceLine.textContent = 'Source: ' + R.source + '. Watchlist floor: $' + (R.floor_usd / 1e6) + 'M TVL.';
  window.addEventListener('hashchange', route);
  route();
})();
