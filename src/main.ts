// Progressive enhancement only: the page reads and every link works without this file.

const root = document.documentElement;
const one = <T extends Element>(selector: string): T => {
  const el = document.querySelector<T>(selector);
  if (!el) throw new Error(`Missing element: ${selector}`);
  return el;
};
const all = <T extends Element>(selector: string): T[] => [...document.querySelectorAll<T>(selector)];

const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
const say = one<HTMLElement>('#say');
// Clear first so saying the same thing twice (copying the same address again) is still announced.
const announce = (message: string): void => {
  say.textContent = '';
  requestAnimationFrame(() => (say.textContent = message));
};

// ---------- Images: the portrait gets the connection to itself, then everything else loads at once ----------

const portrait = one<HTMLImageElement>('.id-photo img');
const releaseImages = (): void => {
  for (const img of all<HTMLImageElement>('img[loading="lazy"]')) img.loading = 'eager';
};
if (portrait.complete) releaseImages();
else for (const type of ['load', 'error']) portrait.addEventListener(type, releaseImages, { once: true });

// One behaviour for every text switch. Returns a function that sets the pressed button from code.
function tabs(selector: string, onPick: (value: string) => void): (value: string) => void {
  const group = one<HTMLElement>(selector);
  const buttons = [...group.querySelectorAll<HTMLButtonElement>('button')];
  const press = (value: string): void => {
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.v === value));
  };
  group.addEventListener('click', (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>('button');
    if (!button || button.getAttribute('aria-pressed') === 'true') return;
    press(button.dataset.v ?? '');
    onPick(button.dataset.v ?? '');
  });
  return press;
}

// Swap an <img> only once the next file has decoded, so the old picture never blanks. The newest request wins.
function swapper(img: HTMLImageElement): (src: string, alt: string) => Promise<'shown' | 'failed' | 'stale'> {
  let generation = 0;
  return async (src, alt) => {
    const request = ++generation;
    if (new URL(src, location.href).href !== img.src) {
      const next = new Image();
      next.src = src;
      try {
        await next.decode();
      } catch {
        if (request !== generation) return 'stale';
        announce('That image could not load. Still showing the previous one.');
        return 'failed';
      }
      if (request !== generation) return 'stale';
      img.src = src; // the box is fixed in CSS, so this is one paint and no layout
      if (!calm.matches) img.animate([{ opacity: 0.3 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
    }
    img.alt = alt;
    return 'shown';
  };
}

// ---------- Scrollr ticker: demo data that ticks like the real feed ----------

type Game = { league: string; away: string; awayPts: number; home: string; homePts: number; period: string; left: number | null; points: number[] };
const game = (league: string, away: string, awayPts: number, home: string, homePts: number, period: string, left: number | null, points: number[] = []): Game =>
  ({ league, away, awayPts, home, homePts, period, left, points });

const SPORTS: Game[] = [
  game('NFL', 'TEN', 20, 'IND', 17, 'Q4', 134, [3, 7]),
  game('NHL', 'NSH', 3, 'DAL', 2, 'P3', 522, [1]),
  game('NBA', 'MEM', 98, 'DEN', 101, 'Q4', 331, [2, 3]),
  game('NCAAM', 'VANDY', 64, 'UK', 61, '2H', 190, [2, 3]),
  game('NBA', 'BOS', 112, 'NYK', 108, 'Final', null),
  game('NHL', 'COL', 1, 'MIN', 1, 'P2', 665, [1]),
];
const MARKETS: { symbol: string; price: number; change: number }[] = [
  { symbol: 'BTC', price: 104212.4, change: 1.82 },
  { symbol: 'ETH', price: 3912.15, change: 0.94 },
  { symbol: 'SOL', price: 238.4, change: -1.1 },
  { symbol: 'NVDA', price: 142.6, change: -0.42 },
  { symbol: 'AAPL', price: 251.12, change: 0.31 },
  { symbol: 'SPY', price: 604.88, change: 0.18 },
];
const PULLS: [repo: string, title: string, status: string][] = [
  ['myscrollr #470', 'The band: edge bar, name and page pills replace the pager', 'Review requested'],
  ['scrollr-api #212', 'Rate limit: hold the budget until GitHub’s reset', 'Checks 5/5'],
  ['aspectshift #188', 'Stream Deck: one action per display mode', 'Merged'],
  ['helm #96', 'Tickets: SLA timers move into Postgres', 'CI running'],
];

const mmss = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const side = (team: string, points: number, behind: boolean): string =>
  `<span${behind ? ' class="lo"' : ''}><span class="t">${team}</span><b>${points}</b></span>`;
const price = (value: number): string => value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Each feed is a list of cells; a cell is re-rendered on its own when its numbers move.
const FEEDS: Record<string, (() => string)[]> = {
  sports: SPORTS.map((g) => () =>
    `<i>${g.league}</i><span class="two">${side(g.away, g.awayPts, g.awayPts < g.homePts)}${side(g.home, g.homePts, g.homePts < g.awayPts)}</span>` +
    `<span class="two st"><span>${g.period}</span><span>${g.left === null ? '&nbsp;' : mmss(g.left)}</span></span>`),
  markets: MARKETS.map((m) => () =>
    `<span class="two"><span class="t">${m.symbol}</span><span class="lo">24h</span></span>` +
    `<span class="two px"><span><b>${price(m.price)}</b></span><span${m.change < 0 ? ' class="lo"' : ''}><b>${m.change < 0 ? '-' : '+'}${Math.abs(m.change).toFixed(2)}%</b></span></span>`),
  github: PULLS.map(([repo, title, status]) => () =>
    `<i>PR</i><span class="two"><span class="t">${title}</span><span class="lo">${repo} · ${status}</span></span>`),
};

const belt = one<HTMLElement>('#belt');
const track = one<HTMLElement>('#track');
let feed = 'sports';
let roll: Animation | undefined;
let feedTimer = 0;
let simTimer = 0;
let tickerUserPaused = false;
let tickerHovered = false;
let tickerFocused = false;

function syncTickerPlayState(): void {
  if (!roll) return;
  if (tickerUserPaused || tickerHovered || tickerFocused) roll.pause();
  else roll.play();
}

function buildTicker(): void {
  const lap = FEEDS[feed].map((cell, index) => `<div class="tk" data-k="${index}">${cell()}</div>`).join('');
  track.innerHTML = lap;
  const lapWidth = track.getBoundingClientRect().width;
  if (!lapWidth) return; // filtered out or not laid out yet; the next resize or theme change rebuilds
  roll?.cancel();
  if (calm.matches) {
    roll = undefined;
    return; // reduced motion: keep a single non-duplicated lap for clean horizontal scrolling
  }
  // Enough extra laps that the belt never shows a gap. Only the first lap is read aloud.
  track.innerHTML = lap + lap.replaceAll('class="tk"', 'class="tk" aria-hidden="true"').repeat(Math.ceil(belt.clientWidth / lapWidth));
  roll = track.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${-lapWidth}px)` }], { duration: (lapWidth / 44) * 1000, iterations: Infinity });
  syncTickerPlayState();
}
function redraw(name: string, index: number): void {
  if (feed !== name) return;
  for (const cell of track.querySelectorAll(`[data-k="${index}"]`)) cell.innerHTML = FEEDS[name][index]();
}

tabs('#feeds', (value) => {
  window.clearTimeout(feedTimer);
  track.style.opacity = '0';
  feedTimer = window.setTimeout(() => {
    feed = value; // set here, not on the press: a tick during the fade must not draw the new feed into the old cells
    belt.scrollLeft = 0;
    buildTicker();
    track.style.opacity = '1';
  }, 150);
});

belt.tabIndex = 0; // keyboard-reachable in both motion modes: focus pauses the belt, Space/Enter toggles pause
belt.addEventListener('pointerenter', () => { tickerHovered = true; syncTickerPlayState(); });
belt.addEventListener('pointerleave', () => { tickerHovered = false; syncTickerPlayState(); });
belt.addEventListener('focusin', () => { tickerFocused = true; syncTickerPlayState(); });
belt.addEventListener('focusout', () => { tickerFocused = false; syncTickerPlayState(); });
belt.addEventListener('keydown', (event) => {
  if (calm.matches || (event.key !== ' ' && event.key !== 'Enter') || event.repeat) return;
  event.preventDefault();
  tickerUserPaused = !tickerUserPaused;
  syncTickerPlayState();
  announce(tickerUserPaused ? 'Scrollr ticker paused' : 'Scrollr ticker resumed');
});

function syncMotion(): void {
  window.clearInterval(simTimer);
  simTimer = 0;
  buildTicker();
  if (!calm.matches) {
    simTimer = window.setInterval(() => { // clocks run, and now and then a score or a price moves
      SPORTS.forEach((g, index) => {
        if (g.left === null) return;
        g.left = g.left > 0 ? g.left - 1 : 300;
        redraw('sports', index);
      });
      if (Math.random() < 0.5) {
        const index = Math.floor(Math.random() * MARKETS.length);
        const drift = (Math.random() - 0.47) * 0.12;
        MARKETS[index].price *= 1 + drift / 100;
        MARKETS[index].change += drift;
        redraw('markets', index);
      }
      if (Math.random() < 0.08) {
        const live = SPORTS.filter((g) => g.left !== null);
        const g = live[Math.floor(Math.random() * live.length)];
        const scored = g.points[Math.floor(Math.random() * g.points.length)];
        if (Math.random() < 0.5) g.awayPts += scored;
        else g.homePts += scored; // drawn by the next clock tick
      }
    }, 1000);
  }
}
syncMotion();
calm.addEventListener('change', syncMotion);
void document.fonts.ready.then(buildTicker);
let beltWidth = belt.clientWidth;
new ResizeObserver(() => {
  if (belt.clientWidth === beltWidth) return;
  beltWidth = belt.clientWidth;
  buildTicker();
}).observe(belt);

// ---------- Scrollr recording: nothing downloads until Watch app is pressed ----------

const strip = one<HTMLElement>('#strip');
const watch = one<HTMLButtonElement>('#watch');
const reel = one<HTMLVideoElement>('#reel video');
watch.addEventListener('click', () => {
  const open = strip.classList.toggle('open');
  watch.classList.toggle('on', open);
  watch.setAttribute('aria-expanded', String(open));
  if (open) reel.play().catch(() => {});
  else reel.pause();
});
reel.addEventListener('error', () => announce('The Scrollr recording could not load. It is on myscrollr.com.'));

// ---------- Theme: Daylight Desk and True Black Architectural ----------

const themeButton = one<HTMLButtonElement>('#theme');
const themeColor = one<HTMLMetaElement>('#theme-color-meta');

function paintTheme(theme: string): void {
  const dark = theme === 'dark';
  root.dataset.theme = dark ? 'dark' : 'light';
  themeColor.content = dark ? '#050506' : '#F3F1EC';
  themeButton.setAttribute('aria-label', dark ? 'Switch to Daylight, the light theme' : 'Switch to Obsidian, the dark theme');
  buildTicker(); // ticker cells are stacked in one theme and inline in the other, so the lap length changes
}
function setTheme(theme: string): void {
  // Crossfade the two systems where the browser can; otherwise, and for reduced motion, switch at once.
  if (document.startViewTransition && !calm.matches) document.startViewTransition(() => paintTheme(theme));
  else paintTheme(theme);
}

let chosenTheme: string | null = null;
try {
  const saved = localStorage.getItem('theme');
  if (saved === 'light' || saved === 'dark') chosenTheme = saved;
} catch {
  // Private mode: stay null until the visitor explicitly clicks the toggle.
}

themeButton.addEventListener('click', () => {
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
  chosenTheme = next;
  try {
    localStorage.setItem('theme', next);
  } catch {
    // Private mode: chosenTheme still preserves the explicit choice for this visit.
  }
  setTheme(next);
  announce(next === 'dark' ? 'Obsidian theme on' : 'Daylight theme on');
});
// Until the visitor picks a theme, keep following the system.
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (event) => {
  if (chosenTheme) return;
  setTheme(event.matches ? 'dark' : 'light');
});
paintTheme(root.dataset.theme ?? 'light');

// ---------- Copy buttons ----------

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch { // framed pages and older browsers
    const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const area = document.createElement('textarea');
    area.value = text;
    area.style.cssText = 'position:fixed;opacity:0';
    try {
      document.body.append(area);
      area.select();
      return document.execCommand('copy');
    } catch {
      return false;
    } finally {
      area.remove();
      active?.focus({ preventScroll: true });
    }
  }
}
for (const button of all<HTMLButtonElement>('[data-copy]')) {
  let timer = 0;
  button.addEventListener('click', async () => {
    const text = button.dataset.copy ?? '';
    if (!(await copyText(text))) {
      location.href = `mailto:${text}`; // nothing could copy: open the mail app instead of failing silently
      return;
    }
    button.classList.add('on');
    announce(`Copied ${text}`);
    window.clearTimeout(timer);
    timer = window.setTimeout(() => button.classList.remove('on'), 1600);
  });
}

// ---------- AspectShift monitor ----------

const APP_ALT = 'AspectShift’s Quick Switch screen on Windows: a 3440×1440 monitor preview with 21:9 Native, 16:9 Centered and Readable Call modes, a global hotkey, and auto-switch rules for games and call apps.';
const MODES: Record<string, { src: string; alt: string; say: string }> = {
  wide: { src: '/media/aspectshift-1400.webp', alt: APP_ALT, say: '21:9 native, 3440 by 1440' },
  std: { src: '/media/aspectshift-1400.webp', alt: APP_ALT, say: '16:9, 2560 by 1440, side pixels off' },
  broadcast: {
    src: '/media/aspectshift-broadcast-1400.webp',
    alt: 'The Broadcast Terminal OBS pack, four dark scenes: an Operator Away standby screen, a Picture Muted privacy lock, a desktop layout with a live camera frame, and a 21:9 ultrawide switch card.',
    say: 'OBS pack: Broadcast Terminal',
  },
  fatal: {
    src: '/media/aspectshift-fatal-1400.webp',
    alt: 'The Fatal Error OBS pack in cobalt blue-screen style: a User Not Found standby screen, a Display Access Denied privacy screen, a desktop layout with a camera frame, and a 21:9 ultrawide switch card.',
    say: 'OBS pack: Fatal Error',
  },
};
const stage = one<HTMLElement>('#stage');
const showStage = swapper(one<HTMLImageElement>('#stage-img'));

async function setMode(mode: string): Promise<void> {
  pressMode(mode);
  const result = await showStage(MODES[mode].src, MODES[mode].alt);
  if (result === 'shown') {
    stage.dataset.mode = mode;
    announce(MODES[mode].say);
  } else if (result === 'failed') {
    pressMode(stage.dataset.mode ?? 'wide');
  }
}
const pressMode = tabs('#modes', (mode) => void setMode(mode));
window.addEventListener('keydown', (event) => { // the app's real hotkey works on its tile too
  if (event.repeat || event.defaultPrevented || event.isComposing || event.getModifierState('AltGraph')) return;
  const target = event.target as HTMLElement | null;
  if (target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return;
  if (!(event.ctrlKey && event.altKey && event.code === 'Digit9') || stage.closest('.off')) return;
  event.preventDefault();
  void setMode(stage.dataset.mode === 'wide' ? 'std' : 'wide');
});

// ---------- RelentNet screenshots ----------

const SHOTS: Record<string, { src: string; alt: string; caption: string }> = {
  studio: {
    src: '/media/relentnet-home-1400.webp',
    alt: 'The relentnet.com homepage: the headline Your business has outgrown its tools. We fix that., a Book a Call button, and a portrait of founder Brandon Harris.',
    caption: 'relentnet.com, the studio’s own site',
  },
  cbg: {
    src: '/media/relentnet-1400.webp',
    alt: 'The Cambridge Building Group homepage built by RelentNet: a gear logo, the headline Building Nashville’s Future, and stats for years of experience and projects completed.',
    caption: 'Cambridge Building Group, a client site',
  },
};
const shot = one<HTMLElement>('#shot');
const caption = one<HTMLElement>('#cap'); // aria-live: the caption itself is the announcement
const showShot = swapper(one<HTMLImageElement>('#shot-img'));
const pressShot = tabs('#shots', async (view) => {
  const result = await showShot(SHOTS[view].src, SHOTS[view].alt);
  if (result === 'shown') {
    shot.dataset.v = view;
    caption.textContent = SHOTS[view].caption;
  } else if (result === 'failed') {
    pressShot(shot.dataset.v ?? 'studio');
  }
});

// ---------- Never More Sure preview: one <audio>, UI driven by real media events ----------

const CLIP_SECONDS = 20;
const audio = one<HTMLAudioElement>('#au');
const player = one<HTMLElement>('#player');
const playButton = one<HTMLButtonElement>('#pp');
const seek = one<HTMLInputElement>('#seek');
const fill = one<HTMLElement>('#fill');
const time = one<HTMLElement>('#time');
const playerError = one<HTMLElement>('#err'); // aria-live
const album = one<HTMLElement>('.nms');
let hadLoadError = false;
let rafId = 0;

function effectiveDuration(): number {
  return Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : CLIP_SECONDS;
}

function stopFollow(): void {
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = 0;
  }
}

function showPlayerError(message: string): void {
  playerError.textContent = message;
  player.classList.toggle('failed', message !== '');
}

function syncPlayer(): void {
  const length = effectiveDuration();
  const at = Math.max(0, Math.min(audio.currentTime || 0, length));
  const playing = !audio.paused && !audio.ended && !hadLoadError && !audio.error;
  album.classList.toggle('playing', playing); // the record slides out of the sleeve while it plays
  playButton.classList.toggle('on', playing);
  playButton.setAttribute('aria-label', playing ? 'Pause preview' : 'Play 20-second preview of Not Going Anywhere');
  time.textContent = `${mmss(at)} / ${mmss(length)}`;
  seek.max = String(length);
  seek.value = String(at);
  seek.setAttribute('aria-valuetext', `${mmss(at)} of ${mmss(length)}`);
  fill.style.setProperty('--p', String(Math.min(at / length, 1)));
}
// timeupdate only fires about four times a second; this keeps the bar smooth while playing.
function follow(): void {
  rafId = 0;
  syncPlayer();
  if (!audio.paused && !audio.ended && !hadLoadError && !audio.error) rafId = requestAnimationFrame(follow);
}

playButton.addEventListener('click', () => {
  // Retry a failed file first, on a real press, before the ordinary pause branch.
  if (hadLoadError || audio.error) {
    hadLoadError = false;
    showPlayerError('');
    audio.load();
  } else if (!audio.paused) {
    audio.pause();
    return;
  }
  showPlayerError('');
  // play() is called synchronously inside the click so iOS Safari counts it as a user gesture.
  audio.play().catch((error: unknown) => {
    // AbortError only means pause() won the race, and a broken file reports through the 'error' event below.
    if (error instanceof DOMException && error.name === 'NotAllowedError') showPlayerError('Playback was blocked. Press play again.');
    syncPlayer();
  });
});

function seekTo(seconds: number): void {
  audio.currentTime = Math.max(0, Math.min(seconds, effectiveDuration()));
  syncPlayer();
}
seek.addEventListener('input', () => seekTo(Number(seek.value)));
seek.addEventListener('keydown', (event) => {
  // The 0.1s step is right for dragging but useless on a keyboard: arrows move a full second.
  const steps: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 };
  const step = steps[event.key];
  if (!step) return;
  event.preventDefault();
  seekTo(audio.currentTime + step);
});

for (const type of ['timeupdate', 'seeked', 'loadedmetadata']) audio.addEventListener(type, syncPlayer);
for (const type of ['pause', 'emptied']) audio.addEventListener(type, () => { stopFollow(); syncPlayer(); });
audio.addEventListener('play', () => {
  hadLoadError = false;
  showPlayerError('');
  stopFollow();
  follow();
});
audio.addEventListener('ended', () => {
  stopFollow();
  audio.currentTime = 0; // rewind so the record slides home
  syncPlayer();
});
audio.addEventListener('error', () => {
  stopFollow();
  hadLoadError = true;
  audio.pause();
  showPlayerError('Couldn’t load the preview.');
  syncPlayer();
});
audio.controls = false;
syncPlayer();

// ---------- Filter: dim what doesn't match, in place, so nothing moves ----------

const filterable = all<HTMLElement>('[data-cat]');
tabs('#filter', (filter) => {
  for (const el of filterable) {
    const cats = (el.dataset.cat ?? '').split(' ');
    const match = filter === 'all' || cats.includes('all') || cats.includes(filter);
    el.classList.toggle('off', !match);
    el.inert = !match; // dimmed tiles keep their space but are really filtered out for keyboard and screen readers
  }
  // Nothing keeps playing inside a tile you can no longer reach.
  if (album.inert) audio.pause();
  if (strip.inert) reel.pause();
  else if (strip.classList.contains('open')) reel.play().catch(() => {});
  announce(filter === 'all' ? 'Showing everything' : `Showing ${filter}`);
});
