(() => {
  const RELOADED_KEY = 'watchline-boot-reloaded';
  const messages = {
    fr: {
      // biome-ignore lint/plugin/no-hard-coded-text: the messages are in the bundle that didn't load
      title: 'Ostensibly n’a pas pu s’ouvrir',
      body: 'Vérifie ta connexion, puis recharge la page.',
      reload: 'Recharger',
    },
    en: {
      // biome-ignore lint/plugin/no-hard-coded-text: the messages are in the bundle that didn't load
      title: 'Ostensibly couldn’t open',
      body: 'Check your connection, then reload the page.',
      reload: 'Reload',
    },
  };
  const themes = {
    light: {
      background: '#FBFAF8',
      ink: '#2B1433',
      secondary: '#5E4A66',
      border: '#857089',
      logo: '/logo-on-light-amber-small.svg',
    },
    dark: {
      background: '#2B1433',
      ink: '#FBFAF8',
      secondary: '#CDBDD3',
      border: '#9A7FA5',
      logo: '/logo-on-dark-transparent-small.svg',
    },
  };
  const FONT =
    '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
  let failed = false;

  function saved(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function language() {
    const chosen = saved('watchline-language') ?? navigator.language;
    return chosen.toLowerCase().startsWith('fr') ? 'fr' : 'en';
  }

  function theme() {
    const chosen = saved('watchline-theme');
    if (chosen === 'light' || chosen === 'dark') return chosen;
    return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function firstFailure() {
    try {
      if (sessionStorage.getItem(RELOADED_KEY)) return false;
      sessionStorage.setItem(RELOADED_KEY, '1');
      return true;
    } catch {
      return false;
    }
  }

  function element(tag, style, ...children) {
    const made = document.createElement(tag);
    Object.assign(made.style, style);
    made.append(...children);
    return made;
  }

  function showFailure() {
    const shown = language();
    const text = messages[shown];
    const scheme = theme();
    const { background, ink, secondary, border, logo } = themes[scheme];
    document.documentElement.lang = shown;
    document.documentElement.style.colorScheme = scheme;
    Object.assign(document.body.style, { margin: '0', background, color: ink, fontFamily: FONT });

    const image = element('img', { display: 'block', marginBottom: '16px' });
    Object.assign(image, { src: logo, alt: 'Ostensibly', width: 154, height: 24 });
    const button = element(
      'button',
      {
        minHeight: '40px',
        padding: '6px 16px',
        border: `2px solid ${border}`,
        borderRadius: '999px',
        background: 'transparent',
        color: ink,
        font: `600 16px/1.5 ${FONT}`,
        cursor: 'pointer',
      },
      text.reload,
    );
    button.type = 'button';
    button.addEventListener('click', () => location.reload());
    const alert = element(
      'div',
      { maxWidth: '28rem' },
      image,
      element('h1', { margin: '0 0 8px', font: `800 26px/1.25 ${FONT}` }, text.title),
      element('p', { margin: '0 0 8px', color: secondary, font: `16px/1.5 ${FONT}` }, text.body),
      button,
    );
    alert.setAttribute('role', 'alert');
    const main = element(
      'main',
      {
        boxSizing: 'border-box',
        minHeight: '100dvh',
        padding: '20px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      },
      alert,
    );
    document.getElementById('root')?.replaceChildren(main);
  }

  window.addEventListener(
    'error',
    ({ target }) => {
      if (!(target instanceof HTMLScriptElement) || target.type !== 'module') return;
      failed = true;
      if (firstFailure()) location.reload();
      else if (document.readyState === 'loading')
        document.addEventListener('DOMContentLoaded', showFailure);
      else showFailure();
    },
    { capture: true },
  );

  window.addEventListener('load', () => {
    if (failed) return;
    try {
      sessionStorage.removeItem(RELOADED_KEY);
    } catch {}
  });
})();
