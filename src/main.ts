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
const themeColor = one<HTMLMetaElement>('#theme-color-meta');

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

// ---------- §01 plate switchers: links to full-size plates become in-place switches ----------

const plateStatus = one<HTMLElement>('#plate-status');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

for (const figure of all<HTMLElement>('[data-plate]')) {
  const img = figure.querySelector<HTMLImageElement>('[data-plate-img]');
  const caption = figure.querySelector<HTMLElement>('.plate__caption');
  const triggers = all<HTMLAnchorElement>(`[data-plate-target="${figure.dataset.plate}"]`);
  if (!img || !caption) continue;
  let generation = 0; // rapid clicks: only the newest request may touch the plate

  const show = async (trigger: HTMLAnchorElement): Promise<void> => {
    const req = ++generation;
    const { plateSrc = trigger.href, plateAlt = '', plateCaption = '' } = trigger.dataset;
    const next = new Image();
    next.src = plateSrc;
    try {
      await next.decode(); // the current plate stays on screen until the next one is fully decoded
    } catch {
      if (req === generation) plateStatus.textContent = 'That plate could not load. Still showing the previous one.';
      return;
    }
    if (req !== generation) return;
    // The box is fixed in CSS, so the swap is one paint and no layout.
    img.removeAttribute('srcset'); // otherwise the first plate's srcset would keep winning over src
    img.removeAttribute('sizes');
    img.src = plateSrc;
    img.alt = plateAlt;
    caption.textContent = plateCaption;
    for (const other of triggers) {
      other.classList.toggle('is-active', other === trigger);
      other.setAttribute('aria-pressed', String(other === trigger));
    }
    plateStatus.textContent = `Showing ${plateCaption}`;
    if (!reducedMotion.matches) img.animate([{ opacity: 0.3 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
  };

  for (const trigger of triggers) {
    trigger.setAttribute('role', 'button');
    trigger.setAttribute('aria-pressed', String(trigger.classList.contains('is-active')));
    trigger.addEventListener('click', (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return; // still a real link: open the plate in a new tab
      event.preventDefault();
      void show(trigger);
    });
    trigger.addEventListener('keydown', (event) => {
      if (event.key !== ' ') return; // Enter already clicks a link; Space matches native button (activate once on keyup)
      event.preventDefault();
    });
    trigger.addEventListener('keyup', (event) => {
      if (event.key !== ' ') return;
      void show(trigger);
    });
    // Warm the cache on genuine mouse hover only so mobile touch-scroll never downloads alternate plates.
    let warmed = false;
    trigger.addEventListener('pointerenter', (event) => {
      if (warmed || event.pointerType !== 'mouse' || !window.matchMedia('(hover: hover)').matches) return;
      warmed = true;
      new Image().src = trigger.dataset.plateSrc ?? trigger.href;
    });
  }
}

// ---------- Plate lightbox: links to full-size plates open in one native <dialog> ----------
// showModal() brings the focus trap and Escape for free. Without this script every tile is still a plain image link.

const plateLinks = all<HTMLAnchorElement>('[data-lightbox-group]');
let lightbox: HTMLDialogElement | undefined;
let plates: HTMLAnchorElement[] = [];
let plateIndex = 0;
let plateOpener: HTMLAnchorElement | undefined;
let lightboxGen = 0;

function buildLightbox(): HTMLDialogElement {
  document.body.insertAdjacentHTML(
    'beforeend',
    `<dialog class="lightbox" id="plate-lightbox" aria-label="Plate viewer" aria-describedby="lightbox-caption">
      <div class="lightbox__panel">
        <div class="lightbox__frame">
          <img class="lightbox__img" alt="" decoding="async">
          <p class="lightbox__error" hidden>Could not load plate. <a class="lightbox__direct" target="_blank" rel="noopener">Open image directly ↗&#xFE0E;</a></p>
        </div>
        <div class="plate__caption lightbox__captions"><p class="lightbox__caption" id="lightbox-caption" aria-live="polite"></p></div>
        <div class="lightbox__bar">
          <button type="button" data-step="-1"><span aria-hidden="true">←&#xFE0E;&nbsp;</span>Prev</button>
          <p class="lightbox__count"></p>
          <button type="button" data-step="1">Next<span aria-hidden="true">&nbsp;→&#xFE0E;</span></button>
          <button type="button" class="lightbox__close" autofocus>Close<span aria-hidden="true">&nbsp;×</span></button>
        </div>
      </div>
    </dialog>`,
  );
  const dialog = one<HTMLDialogElement>('#plate-lightbox');
  dialog.addEventListener('click', (event) => {
    const target = event.target as Element;
    const step = target.closest<HTMLElement>('[data-step]');
    if (step) showPlate(plateIndex + Number(step.dataset.step));
    else if (target === dialog || target.closest('.lightbox__close')) dialog.close(); // target === dialog: the backdrop
  });
  dialog.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return; // leave browser shortcuts such as Alt+Left alone
    if (event.key === 'ArrowLeft') showPlate(plateIndex - 1);
    if (event.key === 'ArrowRight') showPlate(plateIndex + 1);
  });
  // Browsers that do not focus a clicked link (Safari) would otherwise drop focus at the top of the page.
  dialog.addEventListener('close', () => {
    if (dialog.open) return; // ignore stale close events if the viewer already reopened
    root.classList.remove('is-lightbox-open');
    plateOpener?.focus({ preventScroll: true });
  });
  return dialog;
}

function showPlate(index: number): void {
  plateIndex = (index + plates.length) % plates.length;
  const link = plates[plateIndex];
  const thumb = link.querySelector('img');
  const img = one<HTMLImageElement>('.lightbox__img');
  const errBox = one<HTMLElement>('.lightbox__error');
  const direct = one<HTMLAnchorElement>('.lightbox__direct');
  const req = ++lightboxGen;

  one('.lightbox__caption').textContent = link.dataset.lightboxCaption ?? '';
  one('.lightbox__count').textContent = `${plateIndex + 1} / ${plates.length}`;
  errBox.hidden = true;
  direct.href = link.href;

  const loader = new Image();
  loader.src = link.href;
  img.classList.add('is-loading');
  loader.decode().then(() => {
    if (req !== lightboxGen) return;
    img.src = link.href;
    img.alt = thumb?.alt ?? '';
    img.classList.remove('is-loading');
  }).catch(() => {
    if (req !== lightboxGen) return;
    img.removeAttribute('src');
    img.alt = '';
    img.classList.add('is-loading');
    errBox.hidden = false;
  });
}

function openLightbox(link: HTMLAnchorElement): void {
  lightbox ??= buildLightbox();
  plates = plateLinks.filter((other) => other.dataset.lightboxGroup === link.dataset.lightboxGroup);
  const sizes = plates.map((plate) => {
    const thumb = plate.querySelector('img');
    return { width: Number(thumb?.getAttribute('width')), height: Number(thumb?.getAttribute('height')) };
  });
  // One frame per group, sized for its tallest plate and never past its real pixels.
  lightbox.style.setProperty('--ratio', String(Math.min(...sizes.map((size) => size.width / size.height))));
  lightbox.style.setProperty('--h', String(Math.max(...sizes.map((size) => size.height))));
  // Every caption in the group sits unseen in the same grid cell as the live one, so the longest sets the height
  // at any width or text size and stepping never moves the controls.
  one('.lightbox__captions').replaceChildren(
    one('.lightbox__caption'),
    ...plates.map((plate) => {
      const sizer = document.createElement('span');
      sizer.textContent = plate.dataset.lightboxCaption ?? '';
      return sizer;
    }),
  );
  plateOpener = link;
  showPlate(plates.indexOf(link));
  root.classList.add('is-lightbox-open'); // locks page scroll behind the dialog (see style.css)
  lightbox.showModal();
}

if (typeof HTMLDialogElement === 'function') {
  for (const link of plateLinks) {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return; // still a real link: open the plate in a new tab
      event.preventDefault();
      openLightbox(link);
    });
  }
}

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
const errorDisplay = one<HTMLElement>('#preview-error');
const toggles = all<HTMLButtonElement>('[data-preview-toggle]');
const elapsed = all<HTMLElement>('[data-elapsed]');
const labelled = toggles.filter((button) => button !== sleeve); // the sleeve keeps its long label + aria-pressed
const miniPlayer = one<HTMLElement>('.np');
let hadLoadError = false;

const clock = (seconds: number): string => `0:${String(Math.floor(seconds)).padStart(2, '0')}`;

function syncPlayer(): void {
  const length = Number.isFinite(audio.duration) ? audio.duration : CLIP_SECONDS;
  const time = Math.min(audio.currentTime, CLIP_SECONDS);
  const playing = !audio.paused && !audio.ended;

  const active = playing || time > 0;

  root.classList.toggle('is-playing', playing);
  // Playing, or paused part-way through: keep the record out and the top-bar mini player visible.
  root.classList.toggle('is-preview-active', active);
  // The mini player is about to hide: hand keyboard focus to the continuously visible theme toggle.
  if (!active && miniPlayer.contains(document.activeElement)) themeToggle.focus({ preventScroll: true });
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
  errorDisplay.textContent = '';
  // Retry cleanly only on explicit user gesture after a prior load error (never inside the error listener).
  if (hadLoadError || audio.error) {
    hadLoadError = false;
    audio.load();
  }
  // play() is called synchronously inside the click so iOS Safari counts it as a user gesture.
  audio.play().catch((error: unknown) => {
    // AbortError only means pause() won the race, and a broken file reports through the 'error' event below.
    if (error instanceof DOMException && error.name === 'NotAllowedError') {
      const msg = 'Playback was blocked. Press play again to hear the preview.';
      live.textContent = msg;
      errorDisplay.textContent = msg;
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
  hadLoadError = false;
  errorDisplay.textContent = '';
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
  hadLoadError = true;
  const msg = 'The preview could not load. The full EP is on Spotify and Apple Music.';
  live.textContent = msg;
  errorDisplay.textContent = msg;
  syncPlayer();
});

audio.controls = false;
sleeve.disabled = false;
syncPlayer();
