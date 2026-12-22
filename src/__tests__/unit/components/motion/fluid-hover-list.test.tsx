import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRef } from 'react';
import { FluidHoverItem, FluidHoverList } from '@/components/motion/fluid-hover-list';

const rect = (top: number, height = 36) =>
    ({ top, left: 0, width: 200, height, right: 200, bottom: top + height, x: 0, y: top, toJSON() {} }) as DOMRect;

const tops: Record<string, number> = {};

beforeEach(() => {
    Object.assign(tops, { a: 0, b: 40, c: 80 });
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
        const id = this.getAttribute('data-testid');
        return id && id in tops ? rect(tops[id]) : rect(0, 120);
    });
});
afterEach(() => vi.restoreAllMocks());

const pills = (root: HTMLElement) => root.querySelectorAll<HTMLElement>('[data-fluid-hover-pill]');
const frames = (ms = 40) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));
const over = (id: string, pointerType = 'mouse') => fireEvent.pointerOver(screen.getByTestId(id), { pointerType });
const y = (pill: HTMLElement) => Number(/translateY\(([-\d.]+)px\)/.exec(pill.style.transform)?.[1] ?? 0);

function Menu() {
    return (
        <FluidHoverList>
            <FluidHoverItem data-testid="a">A</FluidHoverItem>
            <FluidHoverItem data-testid="b" as="button">B</FluidHoverItem>
            <FluidHoverItem asChild><a data-testid="c" href="/c">C</a></FluidHoverItem>
        </FluidHoverList>
    );
}

describe('FluidHoverList', () => {
    it('renders no pill until the first hover', () => {
        const { container } = render(<Menu />);
        expect(pills(container)).toHaveLength(0);
    });

    it('appears on the hovered row without travelling there', async () => {
        const { container } = render(<Menu />);
        over('c');
        await frames();
        const [pill] = pills(container);
        expect(y(pill)).toBe(80);
        expect(pill.style.height).toBe('36px');
        expect(pill.style.width).toBe('200px');
        expect(pill).toHaveAttribute('aria-hidden', 'true');
    });

    it('glides one pill between rows', async () => {
        const { container } = render(<Menu />);
        over('a');
        await frames(200);
        over('c');
        await frames(30);
        expect(pills(container)).toHaveLength(1);
        expect(y(pills(container)[0])).toBeLessThan(80);
        await frames(600);
        expect(y(pills(container)[0])).toBeCloseTo(80, 0);
    });

    it('fades out on leave and snaps on the next entry', async () => {
        const { container } = render(<Menu />);
        over('a');
        await frames(200);
        fireEvent.pointerLeave(screen.getByTestId('a').parentElement!);
        await frames(300);
        expect(Number(pills(container)[0].style.opacity)).toBeLessThan(0.05);
        over('c');
        await frames();
        expect(y(pills(container)[0])).toBe(80);
    });

    it('ignores touch', () => {
        const { container } = render(<Menu />);
        over('b', 'touch');
        expect(pills(container)).toHaveLength(0);
    });

    it('follows the hovered row when the list scrolls', async () => {
        const { container } = render(<Menu />);
        over('b');
        await frames();
        tops.b = 10;
        fireEvent.scroll(screen.getByTestId('b').parentElement!);
        await frames();
        expect(y(pills(container)[0])).toBe(10);
    });

    it('follows keyboard focus', async () => {
        const matches = Element.prototype.matches;
        vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, selector: string) {
            return selector === ':focus-visible' ? true : matches.call(this, selector);
        });
        const { container } = render(<Menu />);
        act(() => screen.getByTestId('b').focus());
        await frames();
        expect(y(pills(container)[0])).toBe(40);
    });

    it('forwards refs and renders the requested element', () => {
        const ref = createRef<HTMLAnchorElement>();
        render(
            <FluidHoverList>
                <FluidHoverItem as="a" href="/x" ref={ref} data-testid="x">X</FluidHoverItem>
            </FluidHoverList>,
        );
        expect(ref.current).toBe(screen.getByTestId('x'));
        expect(ref.current?.getAttribute('href')).toBe('/x');
    });
});
