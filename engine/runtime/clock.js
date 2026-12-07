// The virtual clock. A classic script, injected before any of the page's own scripts (the renderer adds it as
// an init script; a film's index.html also loads it first, for the preview). Running it twice changes nothing.
//
// Inside a film page:
//   - Date.now(), new Date() and performance.now() follow the render time, not the wall clock;
//   - requestAnimationFrame callbacks wait until __scenedesk.setTime() is called, which runs them;
//   - Math.random is seeded (mulberry32 from the film's seed), for code that runs while the page loads. A call
//     made while film.render() runs is counted, because render(t) must be a pure function of t (§6.7).
//
// The seed and the raster mode come from window.__scenedeskConfig when the renderer set it, otherwise from the
// page's query (?seed=…&raster=…), as the preview loads it.
(function installFilmClock() {
  'use strict';
  if (window.__scenedesk && window.__scenedesk.installed) return;

  var config = window.__scenedeskConfig || {};
  var query = new URLSearchParams(window.location.search);
  var seed = typeof config.seed === 'number' ? config.seed >>> 0 : (Number(query.get('seed')) >>> 0) || 0;
  var raster = config.raster || query.get('raster') || 'gpu';
  var EPOCH = Date.UTC(2026, 0, 1);
  var now = 0;

  // Date: new Date() and Date.now() give the film's time; every other form is the real Date.
  var RealDate = Date;
  function FilmDate() {
    var args = Array.prototype.slice.call(arguments);
    if (!(this instanceof FilmDate)) return new RealDate(EPOCH + now).toString();
    if (args.length === 0) return new RealDate(EPOCH + now);
    return new (Function.prototype.bind.apply(RealDate, [null].concat(args)))();
  }
  FilmDate.prototype = RealDate.prototype;
  FilmDate.now = function () { return EPOCH + now; };
  FilmDate.UTC = RealDate.UTC;
  FilmDate.parse = RealDate.parse;
  window.Date = FilmDate;

  try {
    Object.defineProperty(window.performance, 'now', { value: function () { return now; }, configurable: true });
  } catch (e) {
    // performance.now stays real; nothing in a film should read it while rendering
  }

  // requestAnimationFrame: queued, and run by setTime() with the new time.
  var nextId = 1;
  var waiting = new Map();
  window.requestAnimationFrame = function (callback) {
    var id = nextId++;
    waiting.set(id, callback);
    return id;
  };
  window.cancelAnimationFrame = function (id) { waiting.delete(id); };

  // mulberry32, the same generator engine/runtime/random.js uses
  var state = seed >>> 0;
  function mulberry32() {
    state = (state + 0x6d2b79f5) >>> 0;
    var x = state;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  }

  var fk = {
    installed: true,
    raster: raster,
    seed: seed,
    get now() { return now; },
    /** Set the render time in milliseconds, then run the animation-frame callbacks that were waiting. */
    setTime: function (ms) {
      now = Number(ms) || 0;
      var run = waiting;
      waiting = new Map();
      run.forEach(function (callback) {
        try {
          callback(now);
        } catch (err) {
          setTimeout(function () { throw err; });
        }
      });
    },
    inRender: 0,          // > 0 while film.render() runs
    randomInRender: 0,    // Math.random() calls made while rendering
    randomStack: null,    // the stack of the first such call
    lostContexts: 0,      // WebGL contexts lost (engine/runtime/canvas.js counts them)
    textLog: null,        // when a list, drawText() records every text it draws in it
    assetLog: null,       // when a list, the style kit records every asset it draws in it
    eventLog: null,       // when a list, the style kit records what can make a sound in it
  };

  Math.random = function () {
    if (fk.inRender > 0) {
      fk.randomInRender++;
      if (!fk.randomStack) fk.randomStack = new Error('Math.random() was called inside film.render()').stack;
    }
    return mulberry32();
  };

  window.__scenedesk = fk;
})();
