'use client';

/** This page replaces the root layout, so it brings its own colours. */
const styles = `
:root { color-scheme: light dark; --frame: #F2F2F4; --ink: #111111; --soft: #48484D; --muted: #606067; --button: #171717; --label: #FFFFFF; }
@media (prefers-color-scheme: dark) {
  :root { --frame: #161617; --ink: #F5F5F7; --soft: #BDBDC2; --muted: #9F9FA4; --button: #F5F5F7; --label: #0F0F10; }
}
body { margin: 0; background: var(--frame); color: var(--ink); font: 400 15px/23px Inter, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
main { max-width: 42rem; margin: 0 auto; padding: 4rem 1rem; }
h1 { margin: 0; font-size: 25px; line-height: 33px; font-weight: 500; letter-spacing: -0.015em; }
p { margin: 4px 0 0; color: var(--soft); }
button { height: 44px; margin-top: 24px; padding: 0 20px; border: 0; border-radius: 8px; background: var(--button); color: var(--label); font: inherit; font-weight: 500; cursor: pointer; transition: scale 140ms cubic-bezier(0.16, 1, 0.3, 1); }
button:active { scale: 0.97; }
button:focus-visible { outline: 2px solid var(--muted); outline-offset: 2px; }
small { display: block; margin-top: 24px; color: var(--muted); font-size: 13px; line-height: 18px; }
code { font-family: ui-monospace, monospace; }
`;

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <head>
        <title>Something went wrong | Identity Shifter</title>
        <style>{styles}</style>
      </head>
      <body>
        <main>
          <h1>Something went wrong</h1>
          <p>The app hit an unexpected error.</p>
          <button type="button" onClick={() => reset()}>Try again</button>
          {error.digest && <small>Error ID: <code>{error.digest}</code></small>}
        </main>
      </body>
    </html>
  );
}
