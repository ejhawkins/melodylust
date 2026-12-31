import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LookPosters } from './LookPosters';

const looks = ['balloon sleeves', 'straight tunic tops over narrow trousers', 'sweeping capes'];
const card = (name: string) => screen.getByRole('button', { name });
const isOpen = (el: HTMLElement) => el.closest('.lk-card')!.getAttribute('data-open') === 'true';
const pointer = (el: Element, type: string, pointerType: string) => {
  const event = new Event(type, { bubbles: true });
  Object.defineProperty(event, 'pointerType', { value: pointerType });
  fireEvent(el, event);
};

describe('LookPosters', () => {
  it('names each look in words and keeps the type itself out of the reading order', () => {
    const { container } = render(<LookPosters looks={looks} wanted={new Set()} onWant={() => {}} />);
    expect(screen.getAllByRole('button', { name: /^Key look/ }).map(button => button.getAttribute('aria-label'))).toEqual(looks.map((look, i) => `Key look ${i + 1}: ${look}`));
    for (const poster of container.querySelectorAll('.lk-poster')) expect(poster).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelectorAll('img')).toHaveLength(0);
  });

  it('opens one card at a time by tap, and closes on a second tap, Escape or a tap elsewhere', () => {
    render(<LookPosters looks={looks} wanted={new Set()} onWant={() => {}} />);
    const first = card('Key look 1: balloon sleeves');
    const last = card('Key look 3: sweeping capes');
    pointer(first, 'pointerup', 'touch');
    expect(isOpen(first)).toBe(true);
    pointer(last, 'pointerup', 'touch');
    expect(isOpen(first)).toBe(false);
    expect(isOpen(last)).toBe(true);
    pointer(last, 'pointerup', 'touch');
    expect(isOpen(last)).toBe(false);
    pointer(first, 'pointerup', 'touch');
    fireEvent.keyDown(first, { key: 'Escape' });
    expect(isOpen(first)).toBe(false);
    pointer(first, 'pointerup', 'touch');
    pointer(document.body, 'pointerdown', 'touch');
    expect(isOpen(first)).toBe(false);
  });

  it('has a + on every look that asks for it without opening the card', () => {
    const onWant = vi.fn();
    render(<LookPosters looks={looks} wanted={new Set(['Balloon sleeves'])} onWant={onWant} />);
    expect(card('Take balloon sleeves off your Want List')).toHaveAttribute('data-saved', 'true');
    const add = card('Add sweeping capes to your Want List');
    pointer(add, 'pointerenter', 'mouse');
    fireEvent.click(add);
    expect(onWant).toHaveBeenCalledWith('sweeping capes');
    expect(isOpen(add)).toBe(false);
  });
});
