import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

function SetupProbe() {
  return <div role="status">TxGuard test harness ready</div>;
}

describe('test setup environment', () => {
  it('supports DOM assertions and reduced-motion media query checks', () => {
    render(<SetupProbe />);

    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      'TxGuard test harness ready',
    );
    expect(
      typeof window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    ).toBe('boolean');
  });
});
