const OPEN_DIALOG = '[data-slot="dialog-content"][data-open]';
const OPEN_POPUP = '[data-slot$="-content"][data-open]';

export function isADialogOpen() {
  return document.querySelector(OPEN_DIALOG) !== null;
}

export function isAPopupOpen() {
  return document.querySelector(OPEN_POPUP) !== null;
}
