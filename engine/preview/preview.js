// The preview (§6.9): the film in an iframe, rendered live at the time of the sound that plays, with a scrubber
// that shows shots and narration lines, a readout, and notes taken at a moment (N).
//
// It plays mix/master.wav, else mix/preview.wav (the animatic mix), else mix/voice.wav, else a silent clock.
// When rendering cannot keep up it drops frames to stay with the sound, and says so.

const $ = (id) => document.getElementById(id);
const pad = (n, w = 2) => String(n).padStart(w, '0');
const clock = (t) => `${pad(Math.floor(t / 60))}:${pad(Math.floor(t % 60))}.${pad(Math.floor((t % 1) * 100))}`;

const state = { t: 0, playing: false, film: null, win: null, timeline: { lines: [] }, fps: 24, duration: 0, renderMs: 0, frames: 0, dropped: 0, lastFrame: -1, silentStart: 0, silentAt: 0 };
const audio = $('audio');

function status(text, error = false) {
  $('status').textContent = text;
  $('status').classList.toggle('error', error);
}

async function boot() {
  const settings = await (await fetch('/@settings', { cache: 'no-store' })).json();
  state.fps = settings.fps;
  const iframe = $('film');
  iframe.width = settings.size.w;
  iframe.height = settings.size.h;
  fit(settings.size);
  window.addEventListener('resize', () => fit(settings.size));
  iframe.src = `/index.html?seed=${settings.seed}&raster=gpu`;
  await new Promise((resolve) => iframe.addEventListener('load', resolve, { once: true }));
  state.win = iframe.contentWindow;
  for (let i = 0; i < 200 && !state.win.film; i++) await new Promise((r) => setTimeout(r, 25));
  if (!state.win.film) throw new Error('the film page never called defineFilm()');
  await state.win.film.ready;
  state.film = state.win.film;
  state.duration = state.film.duration;
  try {
    state.timeline = await (await fetch('/timeline.json', { cache: 'no-store' })).json();
  } catch {
    state.timeline = { lines: [] };
  }
  if (settings.audio) audio.src = `/${settings.audio}`;
  drawScrubber();
  await refreshNotes();
  state.win.document.addEventListener('keydown', onKey);
  status(settings.audio ? `sound: ${settings.audio}` : 'no mix yet: playing a silent clock');
  seek(0);
  requestAnimationFrame(tick);
}

function fit(size) {
  const stage = $('stage').getBoundingClientRect();
  const s = Math.min(stage.width / size.w, stage.height / size.h);
  const iframe = $('film');
  iframe.style.transform = `scale(${s})`;
  iframe.style.left = `${(stage.width - size.w * s) / 2}px`;
  iframe.style.top = `${(stage.height - size.h * s) / 2}px`;
}

const pct = (t) => `${(100 * t) / Math.max(1e-6, state.duration)}%`;

function drawScrubber() {
  const lines = $('lines');
  lines.innerHTML = '';
  let chapter = null;
  for (const line of state.timeline.lines ?? []) {
    const span = document.createElement('span');
    span.style.left = pct(line.start);
    span.style.width = pct(line.end - line.start);
    span.title = `${line.id}: ${line.text}`;
    if (line.chapter !== chapter) span.classList.add('chapter-start');
    chapter = line.chapter;
    lines.appendChild(span);
  }
  const shots = $('shots');
  shots.innerHTML = '';
  for (const shot of state.film.shots) {
    const span = document.createElement('span');
    span.className = 'shot';
    span.style.left = pct(shot.start);
    span.textContent = shot.id;
    span.title = `${shot.id} · ${shot.scene} · ${shot.size} · ${shot.angle}${shot.transition ? ` · ${shot.transition.kind} (${shot.transition.means})` : ''}`;
    shots.appendChild(span);
  }
}

const shotAt = (t) => state.film.shots.find((s) => t >= s.start && t < s.end) ?? state.film.shots.at(-1);
const lineAt = (t) => (state.timeline.lines ?? []).find((l) => t >= l.start && t < l.end);

function renderAt(t) {
  const started = performance.now();
  state.win.__scenedesk.setTime(t * 1000);
  state.film.render(t);
  state.renderMs = performance.now() - started;
  const frame = Math.round(t * state.fps);
  if (state.playing && state.lastFrame >= 0 && frame - state.lastFrame > 1) state.dropped += frame - state.lastFrame - 1;
  if (frame !== state.lastFrame) state.frames++;
  state.lastFrame = frame;
  state.t = t;
  $('playhead').style.left = pct(t);
  const shot = shotAt(t);
  const line = lineAt(t);
  const dropped = state.frames > 0 ? (100 * state.dropped) / (state.frames + state.dropped) : 0;
  $('readout').textContent = `${clock(t)} · frame ${frame} · shot ${shot?.id ?? '–'} · line ${line?.id ?? '–'} · render ${state.renderMs.toFixed(1)} ms · dropped ${dropped.toFixed(0)}%`;
  $('warning').hidden = !(state.playing && state.frames > 48 && dropped > 20);
}

function now() {
  if (audio.src) return audio.currentTime;
  return state.playing ? state.silentAt + (performance.now() - state.silentStart) / 1000 : state.silentAt;
}

function tick() {
  if (state.playing) {
    let t = now();
    if (t >= state.duration) {
      t = state.duration - 1 / state.fps;
      pause();
    }
    renderAt(t);
  }
  requestAnimationFrame(tick);
}

function play() {
  if (state.t >= state.duration - 1 / state.fps) seek(0);
  state.playing = true;
  state.frames = 0;
  state.dropped = 0;
  state.lastFrame = -1;
  state.silentStart = performance.now();
  state.silentAt = state.t;
  if (audio.src) {
    audio.currentTime = state.t;
    audio.play().catch(() => status('the browser did not allow sound: click the page, then play again'));
  }
  $('play').textContent = 'Pause';
}

function pause() {
  state.playing = false;
  state.silentAt = state.t;
  if (audio.src) audio.pause();
  $('play').textContent = 'Play';
}

function seek(t) {
  const clamped = Math.max(0, Math.min(state.duration - 1 / state.fps, t));
  if (audio.src) audio.currentTime = clamped;
  state.silentAt = clamped;
  state.silentStart = performance.now();
  renderAt(clamped);
}

async function refreshNotes() {
  let notes = [];
  try {
    const res = await fetch('/review/notes.json', { cache: 'no-store' });
    if (res.ok) notes = await res.json();
  } catch {
    notes = [];
  }
  const list = $('notes');
  list.innerHTML = '';
  const marks = $('marks');
  marks.innerHTML = '';
  for (const note of notes) {
    const li = document.createElement('li');
    li.className = note.status;
    li.innerHTML = `<div class="when"></div><div class="text"></div>`;
    li.querySelector('.when').textContent = `${note.id} · ${clock(note.t)} · ${note.shot ?? ''}${note.status === 'resolved' ? ' · resolved' : ''}`;
    li.querySelector('.text').textContent = note.text;
    if (note.resolution) {
      const r = document.createElement('div');
      r.className = 'resolution';
      r.textContent = note.resolution;
      li.appendChild(r);
    }
    li.addEventListener('click', () => seek(note.t));
    list.appendChild(li);
    const mark = document.createElement('span');
    mark.style.left = pct(note.t);
    mark.title = note.text;
    marks.appendChild(mark);
  }
}

async function addNote(text) {
  const shot = shotAt(state.t);
  const line = lineAt(state.t);
  const res = await fetch('/@notes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ t: state.t, shot: shot?.id ?? null, line: line?.id ?? null, text }),
  });
  if (!res.ok) throw new Error((await res.json()).error);
  await refreshNotes();
}

function noteHere() {
  pause();
  const text = window.prompt(`Note at ${clock(state.t)} (shot ${shotAt(state.t)?.id}):`);
  if (text && text.trim()) addNote(text.trim()).catch((err) => status(err.message, true));
}

function onKey(event) {
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
  const frame = 1 / state.fps;
  if (event.code === 'Space') {
    event.preventDefault();
    if (state.playing) pause();
    else play();
  } else if (event.code === 'ArrowLeft') {
    pause();
    seek(state.t - (event.shiftKey ? 1 : frame));
  } else if (event.code === 'ArrowRight') {
    pause();
    seek(state.t + (event.shiftKey ? 1 : frame));
  } else if (event.code === 'KeyN') {
    event.preventDefault();
    noteHere();
  }
}

window.addEventListener('keydown', onKey);
$('play').addEventListener('click', () => (state.playing ? pause() : play()));
$('back').addEventListener('click', () => {
  pause();
  seek(state.t - 1 / state.fps);
});
$('fwd').addEventListener('click', () => {
  pause();
  seek(state.t + 1 / state.fps);
});
$('note').addEventListener('click', noteHere);
$('scrubber').addEventListener('pointerdown', (event) => {
  const box = $('scrubber').getBoundingClientRect();
  const move = (e) => seek(((e.clientX - box.left) / box.width) * state.duration);
  move(event);
  const up = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
});

// For tests and automation: the preview's own controls.
window.__preview = {
  ready: boot().catch((err) => {
    status(`the film did not load:\n${err.message}`, true);
    throw err;
  }),
  scrub: (t) => seek(t),
  readout: () => $('readout').textContent,
  markerCount: () => $('shots').children.length,
  addNote,
};
