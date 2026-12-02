// Fenrir Realm-P reader script.
//
// Fenrir Realm gives chapter text only to its own reader page, which passes the
// site's check and decrypts the chapter in the browser. In Nekori the plugin
// returns a placeholder (div.fenrir-reader) instead of text; Nekori runs this
// script in its reader, whose page address is the chapter's own fenrirealm.com
// address. For each placeholder the script loads the site's reader page in a
// frame of the reader (same site, so its text can be read), waits until the
// page shows the chapter, and puts that text in place of the placeholder.
// Nothing is solved or imitated here: the site's own page does its own work in
// a real WebView. If the page needs the person (a visible check, a sign-in),
// the frame is shown so they can act on it.
//
// The text-cleaning rules are the plugin's (readerText in fenrirealm.js);
// test/fenrir_reader_test.js holds both copies to the same fixtures.
(function () {
  'use strict';
  var api = window.nekori;
  // LNReader and other hosts never receive a placeholder from the plugin.
  if (!api || window.__fenrirReader) return;
  window.__fenrirReader = true;

  // Tests shorten the waits through this; the app never sets it.
  var tuning = window.__fenrirReaderTuning || {};
  var TIMEOUT_MS = tuning.timeoutMs || 45000;
  var REVEAL_MS = tuning.revealMs || 12000;
  var POLL_MS = 250;
  var SETTLE_MS = 500;

  var DROP = '[aria-hidden="true"], .reader-attribution, [data-fr-attr], style, script, noscript, template, ' +
    'button, svg, form, input, select, textarea, iframe';
  var KEEP_ATTRS = { a: ['href'], img: ['src', 'alt'], td: ['colspan', 'rowspan'], th: ['colspan', 'rowspan'] };
  var INVISIBLE = /[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g;

  function log(message) { console.log('[fenrir-reader] ' + message); }
  function collapse(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }

  // The page's text as a reader sees it: without the source of its scripts and styles.
  function pageText(doc) {
    if (!doc || !doc.body) return '';
    var out = [];
    var walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        return n.parentElement && n.parentElement.closest('script, style, noscript, template')
          ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      },
    });
    for (var node = walker.nextNode(); node; node = walker.nextNode()) out.push(node.data);
    return out.join(' ');
  }

  // {html} once the chapter is shown, {pending: what the box shows} before.
  function readerText(doc, uuid) {
    var area = doc && doc.getElementById('reader-area-' + uuid);
    if (!area) return { pending: 'no reader box yet' };
    var shown = Array.prototype.filter.call(area.querySelectorAll('p:not([aria-hidden="true"])'), function (p) {
      return collapse(p.textContent).length > 0;
    });
    if (!shown.length) return { pending: collapse(area.textContent).slice(0, 80) || 'empty reader box' };
    var box = area.cloneNode(true);
    Array.prototype.forEach.call(box.querySelectorAll(DROP), function (el) { el.remove(); });
    Array.prototype.forEach.call(box.querySelectorAll('p, div, span, small'), function (el) {
      var t = el.textContent.trim();
      if (t.indexOf('Copy reference:') === 0 || t.indexOf('Bookmark:') === 0) el.remove();
    });
    Array.prototype.forEach.call(box.querySelectorAll('*'), function (el) {
      var keep = KEEP_ATTRS[el.tagName.toLowerCase()] || [];
      Array.prototype.slice.call(el.attributes).forEach(function (attr) {
        var name = attr.name.toLowerCase();
        if (keep.indexOf(name) === -1 || ((name === 'href' || name === 'src') && !/^https?:/i.test(attr.value))) {
          el.removeAttribute(attr.name);
        }
      });
    });
    var walker = doc.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    for (var node = walker.nextNode(); node; node = walker.nextNode()) {
      node.data = node.data.replace(INVISIBLE, '');
    }
    var text = collapse(box.textContent.replace(INVISIBLE, ''));
    if (text.length < 20) return { pending: 'reader box holds no chapter text yet' };
    return { html: box.innerHTML.trim() };
  }

  function setStatus(box, message, isError) {
    var status = box.querySelector('.fenrir-reader-status');
    if (!status) {
      status = document.createElement('p');
      status.className = 'fenrir-reader-status';
      box.insertBefore(status, box.firstChild);
    }
    status.textContent = message;
    status.style.fontStyle = isError ? 'normal' : 'italic';
    status.style.fontWeight = isError ? 'bold' : 'normal';
  }

  var restoredMain = false;
  // The reader restored the saved position while the placeholder was showing;
  // once the text is in, the same position is applied again, once, for the
  // chapter the reader was opened on.
  function afterInsert(box) {
    var layout = api.layout;
    if (layout && layout.enabled) layout.reflow(true);
    var main = api.config && api.config.chapter;
    var chapterEl = box.closest('[data-nekori-chapter-id]');
    if (restoredMain || !main || !chapterEl || chapterEl.getAttribute('data-nekori-chapter-id') !== String(main.id)) return;
    restoredMain = true;
    var progress = Number(main.progress);
    if (!(progress > 0 && progress < 100)) return;
    log('restoring the saved position, ' + progress + '%');
    if (layout && layout.enabled) {
      layout.seekPercent(progress);
      return;
    }
    // Nekori's own vertical seek (reader-runtime scroll.seekVertical).
    var maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo(0, maxScroll * progress / 100);
  }

  function fail(box, frame, message) {
    if (frame) { frame.src = 'about:blank'; frame.remove(); }
    // Stays taller than the screen (reader.css): a chapter that shows only an
    // error must not look finished to the reader's read tracking.
    box.setAttribute('data-fenrir-state', 'failed');
    log('failed: ' + message);
    setStatus(box, message, true);
    var retry = box.querySelector('.fenrir-reader-retry');
    if (!retry) {
      retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'fenrir-reader-retry';
      retry.textContent = 'Try again';
      retry.addEventListener('click', function () {
        retry.remove();
        box.removeAttribute('data-fenrir-state');
        enqueue(box);
      });
      box.appendChild(retry);
    }
  }

  function load(box) {
    return new Promise(function (resolve) {
      var page = box.getAttribute('data-fenrir-page');
      var uuid = box.getAttribute('data-fenrir-uuid');
      var target;
      try { target = new URL(page); } catch (e) { target = null; }
      if (!target || !uuid) {
        fail(box, null, 'This placeholder does not name a Fenrir Realm chapter page. Reload the chapter.');
        return resolve();
      }
      if (target.origin !== window.location.origin) {
        fail(box, null, 'The reader is showing this chapter from ' + window.location.origin + ', not from ' +
          target.origin + ', so it cannot read Fenrir Realm\'s page. Open the chapter in WebView instead.');
        return resolve();
      }
      box.setAttribute('data-fenrir-state', 'loading');
      box.style.minHeight = '110vh';
      setStatus(box, 'Loading this chapter from Fenrir Realm\'s reader page…');
      log('loading ' + page);

      var frame = document.createElement('iframe');
      // Without allow-top-navigation and allow-popups the page's own redirects
      // and popups (ads) cannot replace the reader. Being same-origin, a page
      // that set out to could still reach into the reader; it is the site's own
      // page, whose origin the reader already has.
      frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms');
      frame.className = 'fenrir-reader-frame';
      frame.style.cssText = 'display:block;width:100%;height:1px;border:0;opacity:0;pointer-events:none;';
      var loaded = false;
      frame.addEventListener('load', function () { loaded = true; });
      frame.src = page;
      box.appendChild(frame);

      var started = Date.now(), revealed = false, lastHtml = null, sameSince = 0, lastPending = '';
      (function poll() {
        if (!box.isConnected) { log('placeholder left the page; stopped'); return resolve(); }
        var elapsed = Date.now() - started;
        var doc = frame.contentDocument;
        if (loaded && !doc) {
          fail(box, frame, 'Fenrir Realm\'s page moved to another site, so its text cannot be read here. Open the chapter in WebView.');
          return resolve();
        }
        var got = readerText(doc, uuid);
        // Only while no chapter is shown: a story may use the phrase itself.
        if (!got.html && /too many attempts/i.test(pageText(doc))) {
          fail(box, frame, 'Fenrir Realm is rate limiting reads (too many attempts). Wait a minute, then tap Try again.');
          return resolve();
        }
        if (got.html) {
          if (got.html === lastHtml && Date.now() - sameSince >= SETTLE_MS) {
            frame.src = 'about:blank';
            frame.remove();
            box.innerHTML = got.html;
            box.setAttribute('data-fenrir-state', 'done');
            box.style.minHeight = '';
            log('loaded ' + page + ' in ' + elapsed + ' ms');
            afterInsert(box);
            return resolve();
          }
          if (got.html !== lastHtml) { lastHtml = got.html; sameSince = Date.now(); }
        } else {
          lastPending = got.pending;
        }
        if (!revealed && elapsed >= REVEAL_MS && !got.html) {
          revealed = true;
          frame.style.cssText = 'display:block;width:100%;height:75vh;border:1px solid currentColor;opacity:1;pointer-events:auto;';
          setStatus(box, 'Fenrir Realm\'s page has not shown the text yet ("' + lastPending + '"). The page is shown ' +
            'below in case it asks for a check or a sign-in; the chapter replaces it once it appears.');
          log('revealed the page after ' + elapsed + ' ms: ' + lastPending);
        }
        if (elapsed >= TIMEOUT_MS) {
          fail(box, frame, 'Fenrir Realm\'s reader page did not show the chapter within ' + Math.round(TIMEOUT_MS / 1000) +
            ' seconds (it showed: "' + lastPending + '"). Tap Try again, or open the chapter in WebView.');
          return resolve();
        }
        setTimeout(poll, POLL_MS);
      })();
    });
  }

  // One page at a time: each load costs the site a check and a token.
  var queue = [], busy = false;
  function enqueue(box) {
    box.setAttribute('data-fenrir-state', 'queued');
    queue.push(box);
    if (!busy) next();
  }
  function next() {
    var box = queue.shift();
    if (!box) { busy = false; return; }
    busy = true;
    load(box).then(next);
  }
  function scan() {
    Array.prototype.forEach.call(
      document.querySelectorAll('.fenrir-reader[data-fenrir-page]:not([data-fenrir-state])'), enqueue);
  }
  // Chapters appended later (infinite scroll) bring their own placeholders.
  var pending = false;
  new MutationObserver(function () {
    if (pending) return;
    pending = true;
    setTimeout(function () { pending = false; scan(); }, 50);
  }).observe(document.documentElement, { childList: true, subtree: true });
  scan();
})();
