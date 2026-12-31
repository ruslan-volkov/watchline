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
  let failed = false;

  function language() {
    let chosen = null;
    try {
      chosen = localStorage.getItem('watchline-language');
    } catch {}
    return (chosen ?? navigator.language).toLowerCase().startsWith('fr') ? 'fr' : 'en';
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

  function element(tag, className, ...children) {
    const made = document.createElement(tag);
    made.className = className;
    made.append(...children);
    return made;
  }

  function showFailure() {
    const shown = language();
    const text = messages[shown];
    document.documentElement.lang = shown;
    const button = element(
      'button',
      'rounded border border-border px-md py-sm font-semibold',
      text.reload,
    );
    button.type = 'button';
    button.addEventListener('click', () => location.reload());
    const alert = element(
      'div',
      'flex max-w-[28rem] flex-col items-start gap-sm',
      element('h1', 'text-2xl font-bold', text.title),
      element('p', 'text-textSecondary', text.body),
      button,
    );
    alert.setAttribute('role', 'alert');
    document
      .getElementById('root')
      ?.replaceChildren(
        element('main', 'flex min-h-dvh items-center justify-center p-screenPadding', alert),
      );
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
