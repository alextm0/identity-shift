export const SIDEBAR_KEY = 'identity-shift.sidebar';

/** Runs before first paint, so a folded sidebar never flashes open. */
export const SIDEBAR_BOOTSTRAP =
    `try{if(localStorage.getItem("${SIDEBAR_KEY}")==="rail")document.documentElement.dataset.sidebar="rail"}catch(e){}`;
