// Main menu (Continue / New game) and pause menu (Resume / Main menu). Pointer lock needs a click,
// so the menu's buttons start or resume play. hasSave() is asked each time the main menu shows.
export function createMenu({ hasSave, onContinue, onNew, onResume, onMainMenu }) {
  const el = document.createElement('div');
  el.id = 'menu';
  el.innerHTML = `
    <style>
      #menu { position: fixed; inset: 0; display: grid; place-items: center; background: linear-gradient(180deg, rgba(60,170,220,.55), rgba(240,200,120,.55)); font-family: "Trebuchet MS", system-ui, sans-serif; color: #fff; z-index: 10; }
      #menu .card { background: rgba(20,60,80,.55); padding: 28px 34px; border-radius: 18px; text-align: center; max-width: 420px; box-shadow: 0 10px 40px rgba(0,0,0,.25); }
      #menu h1 { margin: 0 0 4px; font-size: 44px; letter-spacing: 1px; text-shadow: 0 2px 6px rgba(0,0,0,.35); }
      #menu p { margin: 0 0 18px; opacity: .9; }
      #menu button { display: block; width: 100%; margin: 8px 0; padding: 12px; font-family: inherit; font-weight: 600; font-size: 18px; color: #3a2a10; background: #ffe08a; border: none; border-radius: 10px; cursor: pointer; }
      #menu button:hover { background: #fff0b8; }
      #menu button[hidden] { display: none; }
      #menu ul { text-align: left; margin: 16px 0 0; padding-left: 18px; font-size: 14px; line-height: 1.6; opacity: .9; }
    </style>
    <div class="card">
      <h1>Sandfall</h1>
      <p class="sub">Turn an ocean world into land.</p>
      <button data-a="resume" hidden>Resume</button>
      <button data-a="main" hidden>Main menu</button>
      <button data-a="continue" hidden>Continue</button>
      <button data-a="new">New game</button>
      <ul>
        <li><b>WASD</b> move · <b>Shift</b> run · <b>Mouse</b> look</li>
        <li><b>E</b> scoop sand at the hourglass (hands) / fill your mug at the pond (mug) / open the workbench · <b>F</b> put sand in the workbench</li>
        <li><b>1 / 2 / 3</b> or <b>wheel</b> hands / mug / tool · <b>Click</b> throw sand · <b>hold click</b> drink</li>
        <li><b>Space</b> jump</li>
        <li><b>F3</b> admin view · <b>Esc</b> pause · <b>click</b> or <b>Enter</b> continue</li>
      </ul>
    </div>`;
  document.body.append(el);
  const btn = (a) => el.querySelector(`[data-a="${a}"]`);
  let started = false; // false = main menu, true = paused in a running game
  function render() {
    const save = hasSave();
    el.querySelector('.sub').textContent = started ? 'Paused — click anywhere or press Enter to continue' : 'Turn an ocean world into land.';
    btn('resume').hidden = !started;
    btn('main').hidden = !started;
    btn('continue').hidden = started || !save;
    btn('new').hidden = started;
    btn('new').textContent = save ? 'New game' : 'Start';
  }
  btn('continue').onclick = () => { started = true; onContinue(); };
  // Paused: a click anywhere (not just on Resume), Enter or Space continues. These can grab the mouse again;
  // browsers never let the Esc key do that (Esc always frees the mouse), so after Esc you'd still need a click.
  const isPaused = () => started && el.style.display !== 'none';
  el.addEventListener('click', (e) => { if (isPaused() && !e.target.closest('button')) onResume(); });
  addEventListener('keydown', (e) => {
    if (isPaused() && !e.repeat && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); onResume(); }
  });
  btn('resume').onclick = () => onResume();
  btn('main').onclick = () => { onMainMenu(); started = false; render(); };
  btn('new').onclick = () => {
    if (hasSave() && !confirm('Start over? Your saved planet will be lost.')) return;
    started = true; onNew();
  };
  render();
  return {
    show() { el.style.display = ''; render(); },
    hide() { el.style.display = 'none'; },
    /** The pause menu (not the main menu) is showing. */
    get paused() { return started && el.style.display !== 'none'; },
  };
}
