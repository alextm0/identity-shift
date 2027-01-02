const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const DEFAULT_MAX_WIDTH = 1280;
const DEFAULT_MAX_BYTES = 350_000;

function estimateDataUrlBytes(dataUrl: string): number {
    const comma = dataUrl.indexOf(',');
    if (comma < 0) return dataUrl.length;
    const base64Len = dataUrl.length - comma - 1;
    return Math.ceil((base64Len * 3) / 4);
}

function drawScaled(source: HTMLCanvasElement | HTMLImageElement, width: number, height: number, maxWidth: number): HTMLCanvasElement {
    const scale = width > maxWidth ? maxWidth / width : 1;
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));
    const out = document.createElement('canvas');
    out.width = targetW;
    out.height = targetH;
    const ctx = out.getContext('2d');
    if (ctx) {
        ctx.drawImage(source, 0, 0, targetW, targetH);
    }
    return out;
}

/**
 * Downscales and compresses a canvas to a WebP (or JPEG fallback) data URL
 * bounded under `maxBytes`.
 */
export function compressCanvasToDataUrl(
    canvas: HTMLCanvasElement,
    maxWidth: number = DEFAULT_MAX_WIDTH,
    maxBytes: number = DEFAULT_MAX_BYTES
): string {
    const steps: Array<{ width: number; quality: number }> = [
        { width: maxWidth, quality: 0.8 },
        { width: maxWidth, quality: 0.6 },
        { width: 960, quality: 0.6 },
        { width: 720, quality: 0.5 },
    ];

    for (const step of steps) {
        const scaled = drawScaled(canvas, canvas.width, canvas.height, step.width);
        let dataUrl = scaled.toDataURL('image/webp', step.quality);
        if (!dataUrl.startsWith('data:image/webp')) {
            dataUrl = scaled.toDataURL('image/jpeg', step.quality);
        }
        if (estimateDataUrlBytes(dataUrl) <= maxBytes) {
            return dataUrl;
        }
    }

    const tiny = drawScaled(canvas, canvas.width, canvas.height, 640);
    return tiny.toDataURL('image/jpeg', 0.45);
}

/**
 * Captures the current visible app screen while excluding the feedback dialog overlay.
 */
export async function captureAppScreenshot(): Promise<string> {
    const { domToCanvas } = await import('modern-screenshot');
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const scrollX = window.scrollX;
    const scrollY = window.scrollY;

    const fullCanvas = await domToCanvas(document.body, {
        filter: (node) => {
            if (!(node instanceof HTMLElement)) return true;
            if (node.hasAttribute('data-feedback-overlay')) return false;
            // The scrim would darken the whole picture. The grain's inline SVG makes
            // the capture library fetch `%23n`, which 404s, and it is only texture.
            if (node.classList.contains('diri-overlay') || node.classList.contains('diri-grain')) return false;
            if (node.hasAttribute('data-radix-popper-content-wrapper')) return false;
            return true;
        },
        scale: 1,
    });

    // Crop to current viewport area when the captured body is taller/wider than the screen.
    const crop = document.createElement('canvas');
    crop.width = Math.max(1, vw);
    crop.height = Math.max(1, vh);
    const ctx = crop.getContext('2d');
    if (!ctx) {
        return compressCanvasToDataUrl(fullCanvas);
    }

    const bg = getComputedStyle(document.body).backgroundColor || '#0F0F10';
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, crop.width, crop.height);
    ctx.drawImage(
        fullCanvas,
        scrollX,
        scrollY,
        vw,
        vh,
        0,
        0,
        crop.width,
        crop.height
    );

    return compressCanvasToDataUrl(crop);
}

/**
 * Compresses an attached or pasted image file to a bounded data URL.
 */
export async function compressImageFile(file: File): Promise<string> {
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
        throw new Error('Please attach a PNG, JPEG, or WebP image.');
    }

    const objectUrl = URL.createObjectURL(file);
    try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const el = new Image();
            el.onload = () => resolve(el);
            el.onerror = () => reject(new Error('Could not read that image.'));
            el.src = objectUrl;
        });

        const canvas = drawScaled(img, img.naturalWidth, img.naturalHeight, DEFAULT_MAX_WIDTH);
        return compressCanvasToDataUrl(canvas);
    } finally {
        URL.revokeObjectURL(objectUrl);
    }
}

