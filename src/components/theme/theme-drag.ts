/** While a colour is dragged the app follows it at once, without the fade between themes. */
export function startThemeDrag() {
    document.documentElement.dataset.themeDragging = 'true';
    window.addEventListener('pointerup', endThemeDrag);
    window.addEventListener('pointercancel', endThemeDrag);
}

export function endThemeDrag() {
    delete document.documentElement.dataset.themeDragging;
    window.removeEventListener('pointerup', endThemeDrag);
    window.removeEventListener('pointercancel', endThemeDrag);
}
