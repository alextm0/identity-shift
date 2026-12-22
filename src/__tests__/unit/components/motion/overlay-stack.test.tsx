import { act, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode, useRef, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as Dialog from '@radix-ui/react-dialog';
import { isTopOverlay, popTopOverlay, pushOverlay, useOverlay } from '@/components/motion/use-overlay-stack';

afterEach(() => {
    act(() => {
        while (popTopOverlay());
    });
    document.body.innerHTML = '';
});

const button = (label: string) => {
    const el = document.createElement('button');
    el.textContent = label;
    document.body.appendChild(el);
    return el;
};
const escape = () => fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
const flush = () => act(() => Promise.resolve());

describe('overlay stack', () => {
    it('dismisses only the top overlay and restores focus to its trigger', () => {
        const first = vi.fn();
        const second = vi.fn();
        const trigger = button('open');
        pushOverlay('one', first);
        pushOverlay('two', second, trigger);
        expect(isTopOverlay('two')).toBe(true);
        expect(isTopOverlay('one')).toBe(false);
        escape();
        expect(second).toHaveBeenCalledOnce();
        expect(first).not.toHaveBeenCalled();
        expect(document.activeElement).toBe(trigger);
        expect(isTopOverlay('one')).toBe(true);
        escape();
        expect(first).toHaveBeenCalledOnce();
    });

    it('leaves an Escape someone else handled', () => {
        const dismiss = vi.fn();
        pushOverlay('one', dismiss);
        const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
        event.preventDefault();
        document.body.dispatchEvent(event);
        expect(dismiss).not.toHaveBeenCalled();
    });
});

function Overlay({ name, onDismiss }: { name: string; onDismiss?: () => void }) {
    const [open, setOpen] = useState(false);
    const content = useRef<HTMLDivElement>(null);
    useOverlay({ id: name, open, contentRef: content, onDismiss: onDismiss ?? (() => setOpen(false)) });
    return (
        <>
            <button onClick={() => setOpen(true)}>open {name}</button>
            {open && (
                <div ref={content} data-testid={name}>
                    <input aria-label={`${name} field`} autoFocus />
                </div>
            )}
        </>
    );
}

const open = (name: string) => {
    const trigger = screen.getByText(`open ${name}`);
    trigger.focus();
    fireEvent.click(trigger);
};

describe('useOverlay', () => {
    it('closes one overlay per Escape and returns focus to what opened it', async () => {
        render(<StrictMode><Overlay name="one" /><Overlay name="two" /></StrictMode>);
        open('one');
        await flush();
        open('two');
        await flush();
        expect(document.activeElement).toBe(screen.getByLabelText('two field'));
        escape();
        await flush();
        expect(screen.queryByTestId('two')).toBeNull();
        expect(screen.getByTestId('one')).toBeInTheDocument();
        expect(document.activeElement).toBe(screen.getByText('open two'));
        escape();
        await flush();
        expect(screen.queryByTestId('one')).toBeNull();
        expect(document.activeElement).toBe(screen.getByText('open one'));
    });

    it('closes only the top overlay on an outside press', () => {
        render(<><Overlay name="one" /><Overlay name="two" /><p>elsewhere</p></>);
        open('one');
        open('two');
        fireEvent.pointerDown(screen.getByTestId('two'));
        expect(screen.getByTestId('two')).toBeInTheDocument();
        fireEvent.pointerDown(screen.getByText('elsewhere'));
        expect(screen.queryByTestId('two')).toBeNull();
        expect(screen.getByTestId('one')).toBeInTheDocument();
    });

    it('stays registered when a dismissal is refused', () => {
        const onDismiss = vi.fn();
        render(<Overlay name="busy" onDismiss={onDismiss} />);
        open('busy');
        escape();
        escape();
        expect(onDismiss).toHaveBeenCalledTimes(2);
    });

    it('does not dismiss twice with a Radix dialog on top', async () => {
        const onDismiss = vi.fn();
        const onRadix = vi.fn();
        function Both() {
            const [radix, setRadix] = useState(false);
            return (
                <>
                    <Overlay name="under" onDismiss={onDismiss} />
                    <button onClick={() => setRadix(true)}>dialog</button>
                    <Dialog.Root open={radix} onOpenChange={(next) => { setRadix(next); onRadix(next); }}>
                        <Dialog.Portal>
                            <Dialog.Overlay data-testid="backdrop" />
                            <Dialog.Content aria-describedby={undefined}>
                                <Dialog.Title>Sure?</Dialog.Title>
                                <button>ok</button>
                            </Dialog.Content>
                        </Dialog.Portal>
                    </Dialog.Root>
                </>
            );
        }
        render(<Both />);
        open('under');
        fireEvent.click(screen.getByText('dialog'));
        await act(() => new Promise((resolve) => setTimeout(resolve, 10)));
        fireEvent.pointerDown(screen.getByTestId('backdrop'), { button: 0 });
        expect(onDismiss).not.toHaveBeenCalled();
        expect(onRadix).toHaveBeenCalledTimes(1);
        fireEvent.click(screen.getByText('dialog'));
        escape();
        expect(onRadix).toHaveBeenCalledTimes(2);
        expect(onDismiss).not.toHaveBeenCalled();
    });
});
