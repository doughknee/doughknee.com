// Progressive enhancement only: the page reads and navigates fine without this file.

const root = document.documentElement;
const one = <T extends Element>(selector: string): T => {
  const el = document.querySelector<T>(selector);
  if (!el) throw new Error(`Missing element: ${selector}`);
  return el;
};
const all = <T extends Element>(selector: string): T[] => [...document.querySelectorAll<T>(selector)];

// ---------- Theme ----------

const themeToggle = one<HTMLButtonElement>('.theme-toggle');
const themeColor = one<HTMLMetaElement>('meta[name="theme-color"]');

function syncTheme(): void {
  const dark = root.dataset.theme === 'dark';
  themeToggle.setAttribute('aria-label', `Switch to ${dark ? 'light' : 'dark'} theme`);
  themeColor.content = dark ? '#151412' : '#F6F3EC';
}

themeToggle.addEventListener('click', () => {
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
  const apply = (): void => {
    root.dataset.theme = next;
    syncTheme();
  };
  try {
    localStorage.setItem('theme', next);
  } catch {
    // Private mode: the choice just lasts for this visit.
  }
  // Crossfade the two themes where the browser can; otherwise switch instantly.
  if (document.startViewTransition) document.startViewTransition(apply);
  else apply();
});
syncTheme();

// ---------- Mobile menu (native <details>; this only adds the closing behaviour) ----------

const menu = one<HTMLDetailsElement>('.menu');
menu.addEventListener('click', (event) => {
  if ((event.target as Element).closest('a')) menu.open = false;
});
document.addEventListener('click', (event) => {
  if (menu.open && !menu.contains(event.target as Node)) menu.open = false;
});
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || !menu.open) return;
  menu.open = false;
  menu.querySelector('summary')?.focus();
});

// ---------- Index filter: dim in place, never collapse, so nothing below moves ----------

const rows = all<HTMLElement>('.row');
const filters = all<HTMLButtonElement>('.filter');
const count = one<HTMLElement>('#index-count');

function applyFilter(filter: string): void {
  let shown = 0;
  for (const row of rows) {
    const match = filter === 'all' || row.dataset.cat === filter;
    row.classList.toggle('is-matched', match);
    row.classList.toggle('is-dimmed', !match);
    row.inert = !match; // dimmed rows keep their space but are genuinely filtered out for keyboard and screen readers
    if (match) shown += 1;
  }
  for (const button of filters) button.setAttribute('aria-pressed', String(button.dataset.filter === filter));
  count.textContent = `Showing ${shown} of ${rows.length} entries`;
}
for (const button of filters) {
  button.addEventListener('click', () => applyFilter(button.dataset.filter ?? 'all'));
}
applyFilter('all');

// ---------- Audio preview: one <audio>, three controls, UI driven by real media events ----------

const CLIP_SECONDS = 20;
const audio = one<HTMLAudioElement>('#preview-audio');
const release = one<HTMLElement>('.release');
const sleeve = one<HTMLButtonElement>('.sleeve-trigger');
const seek = one<HTMLInputElement>('.preview__seek');
const live = one<HTMLElement>('#preview-status');
const toggles = all<HTMLButtonElement>('[data-preview-toggle]');
const elapsed = all<HTMLElement>('[data-elapsed]');
const labelled = toggles.filter((button) => button !== sleeve); // the sleeve keeps its long label + aria-pressed
const miniPlayer = one<HTMLElement>('.np');
const sayHi = one<HTMLAnchorElement>('.say-hi');

const clock = (seconds: number): string => `0:${String(Math.floor(seconds)).padStart(2, '0')}`;

function syncPlayer(): void {
  const length = Number.isFinite(audio.duration) ? audio.duration : CLIP_SECONDS;
  const time = Math.min(audio.currentTime, CLIP_SECONDS);
  const playing = !audio.paused && !audio.ended;

  const active = playing || time > 0;

  root.classList.toggle('is-playing', playing);
  // Playing, or paused part-way through: keep the record out and the top-bar mini player visible.
  root.classList.toggle('is-preview-active', active);
  // The mini player is about to hide: hand keyboard focus to its neighbour instead of losing it.
  if (!active && miniPlayer.contains(document.activeElement)) sayHi.focus({ preventScroll: true });
  release.style.setProperty('--progress', String(Math.min(audio.currentTime / length, 1)));

  sleeve.setAttribute('aria-pressed', String(playing));
  for (const button of labelled) button.setAttribute('aria-label', playing ? 'Pause preview' : 'Play 20s preview');
  for (const el of elapsed) el.textContent = clock(time);
  seek.value = String(time);
  seek.setAttribute('aria-valuetext', `${clock(time)} of ${clock(CLIP_SECONDS)}`);
}

function togglePlayback(): void {
  if (!audio.paused) {
    audio.pause();
    return;
  }
  // play() is called synchronously inside the click so iOS Safari counts it as a user gesture.
  audio.play().catch((error: unknown) => {
    // AbortError only means pause() won the race, and a broken file reports through the 'error' event below.
    if (error instanceof DOMException && error.name === 'NotAllowedError') {
      live.textContent = 'Playback was blocked. Press play again to hear the preview.';
    }
    syncPlayer();
  });
}

function seekTo(seconds: number): void {
  audio.currentTime = Math.max(0, Math.min(seconds, CLIP_SECONDS));
  syncPlayer();
}

for (const button of toggles) button.addEventListener('click', togglePlayback);
seek.addEventListener('input', () => seekTo(Number(seek.value)));
seek.addEventListener('keydown', (event) => {
  // The 0.1s step is right for dragging but useless on a keyboard: arrows move a full second.
  const steps: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 };
  const step = steps[event.key];
  if (!step) return;
  event.preventDefault();
  seekTo(audio.currentTime + step);
});

for (const type of ['play', 'pause', 'timeupdate', 'seeked', 'loadedmetadata', 'emptied']) audio.addEventListener(type, syncPlayer);
audio.addEventListener('play', () => {
  live.textContent = 'Playing 20-second preview of Not Going Anywhere.';
});
audio.addEventListener('pause', () => {
  if (!audio.ended && audio.currentTime > 0) live.textContent = `Preview paused at ${clock(audio.currentTime)}.`;
});
audio.addEventListener('ended', () => {
  audio.currentTime = 0; // rewind so the record slides home and the mini player clears
  live.textContent = 'Preview finished.';
  syncPlayer();
});
audio.addEventListener('error', () => {
  audio.load(); // clear the failed state: back to 0:00, mini player hidden, next press tries again (preload="none", so no refetch yet)
  live.textContent = 'The preview could not load. The full EP is on Spotify and Apple Music.';
  syncPlayer();
});

audio.controls = false;
sleeve.disabled = false;
syncPlayer();
