import Link from 'next/link';
import { PrincipleArt } from '@/components/principles/principle-art';
import { MANIFESTO_TITLE, PRINCIPLES } from '@/lib/content/manifesto';
import { Reveal } from './reveal';

/** The full Manifesto presented directly on the landing page, sharing copy with /docs. */
export function ManifestoSection() {
  return (
    <section id="manifesto" aria-labelledby="manifesto-heading" className="scroll-mt-20 space-y-10">
      <Reveal className="flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-xl">
          <h2
            id="manifesto-heading"
            aria-label={`Manifesto: ${MANIFESTO_TITLE}`}
            className="text-[2rem] leading-[1.08] font-semibold tracking-[-0.03em] text-ink sm:text-[2.75rem]"
          >
            {MANIFESTO_TITLE.split('. ').map((line, i) => (
              <span key={line} className={i === 1 ? 'block text-link' : 'block'}>
                {line.replace(/\.$/, '')}.
              </span>
            ))}
          </h2>
          <p className="diri-body mt-4 max-w-md text-pretty text-ink-secondary">
            Planning feels like progress. This is a place to see what you actually did.
          </p>
        </div>
        <Link
          href="/docs"
          className="diri-focus diri-body inline-flex min-h-11 items-center rounded-lg px-2 text-link underline-offset-4 hover:underline"
        >
          Read the full manifesto
        </Link>
      </Reveal>

      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {PRINCIPLES.map((idea, index) => (
          <li key={idea.id}>
            <Reveal delay={index * 0.04} className="diri-surface-2 flex h-full flex-col gap-5 rounded-2xl border border-border p-5">
              <PrincipleArt id={idea.id} />
              <div>
                <h3 className="diri-title text-ink">{idea.title}</h3>
                <p className="diri-body mt-1.5 text-pretty text-ink-secondary">{idea.text}</p>
              </div>
            </Reveal>
          </li>
        ))}
      </ul>
    </section>
  );
}
