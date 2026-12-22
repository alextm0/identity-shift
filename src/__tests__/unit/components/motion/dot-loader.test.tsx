import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DotLoader } from '@/components/motion/dot-loader';

describe('DotLoader', () => {
    it('is a status with the label as its text', () => {
        render(<DotLoader label="Saving" />);
        expect(screen.getByRole('status')).toHaveTextContent('Saving');
    });

    it('draws nine dots in the current colour at the asked size', () => {
        render(<DotLoader size={32} className="text-ink" />);
        const status = screen.getByRole('status');
        const dots = status.querySelectorAll<HTMLElement>('[data-dot]');
        expect(status).toHaveTextContent('Loading');
        expect(status).toHaveClass('text-ink');
        expect(dots).toHaveLength(9);
        expect(dots[0].style.width).toBe('8px');
        expect(dots[0].style.backgroundColor).toBe('currentcolor');
        expect(dots[0].parentElement).toHaveAttribute('aria-hidden', 'true');
    });
});
