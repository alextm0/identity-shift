"use client";

import { useEffect, useRef, useState } from "react";
import SignatureCanvas from "react-signature-canvas";
import { SignatureImage } from "@/components/planning-view/signature-image";
import { Button } from "@/components/ui/button";
import { selectActiveResolvedTheme, useThemeStore } from "@/lib/theme/use-theme-store";

/** The colour of the stored picture. It does not depend on the theme it was signed in. */
const STORED_INK = "black";

interface SignaturePadProps {
  /** PNG data URL, or an empty string */
  value: string;
  onChange: (dataUrl: string) => void;
}

/** Repaints every stroke and leaves the empty parts empty. */
function tint(canvas: HTMLCanvasElement, color: string) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.save();
  ctx.resetTransform();
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.restore();
}

export function SignaturePad({ value, onChange }: SignaturePadProps) {
  const ink = useThemeStore((state) => selectActiveResolvedTheme(state).ink);
  const boxRef = useRef<HTMLDivElement>(null);
  const pad = useRef<SignatureCanvas>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [canvasKey, setCanvasKey] = useState(0);

  useEffect(() => {
    const canvas = pad.current?.getCanvas();
    if (canvas) tint(canvas, ink);
  }, [ink]);

  // A canvas can't be resized without losing its strokes. A new width gets a new canvas,
  // and what was signed so far is shown as the stored picture.
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    let width = box.clientWidth;
    const observer = new ResizeObserver(() => {
      if (box.clientWidth === width) return;
      width = box.clientWidth;
      setIsDrawing(false);
      setCanvasKey((key) => key + 1);
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const save = () => {
    if (!pad.current || pad.current.isEmpty()) return;
    const picture = pad.current.getTrimmedCanvas();
    tint(picture, STORED_INK);
    onChange(picture.toDataURL("image/png"));
  };

  const clear = () => {
    pad.current?.clear();
    setIsDrawing(false);
    onChange("");
  };

  const showStored = Boolean(value) && !isDrawing;

  return (
    <div className="space-y-2">
      <div className="flex min-h-[var(--control-h)] items-center justify-between gap-4">
        <p className="diri-body font-medium text-ink">Your signature</p>
        {value && (
          <Button type="button" variant="ghost" onClick={clear} className="-mr-[var(--control-pad-x)]">
            Clear
          </Button>
        )}
      </div>
      <div
        ref={boxRef}
        className="relative aspect-[2/1] w-full overflow-hidden rounded-2xl border border-border-strong bg-surface-2 sm:aspect-[5/2]"
      >
        {showStored ? (
          <SignatureImage src={value} className="absolute inset-x-8 inset-y-1/4" />
        ) : (
          <>
            <span aria-hidden className="absolute inset-x-8 bottom-1/4 border-b border-border-strong" />
            <SignatureCanvas
              key={canvasKey}
              ref={pad}
              penColor={ink}
              clearOnResize={false}
              canvasProps={{ className: "relative size-full cursor-crosshair", "aria-label": "Sign here", role: "img" }}
              onBegin={() => setIsDrawing(true)}
              onEnd={save}
            />
          </>
        )}
      </div>
    </div>
  );
}
