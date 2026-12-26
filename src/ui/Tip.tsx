import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';

interface TipState {
  x: number;
  y: number;
  content: ReactNode;
}

const TipContext = createContext<(tip: TipState | null) => void>(() => {});

/** One floating tooltip for the whole page. Marks call `useTip()` to show it. */
export function TipLayer({ children }: { children: ReactNode }) {
  const [tip, setTip] = useState<TipState | null>(null);
  return (
    <TipContext.Provider value={setTip}>
      {children}
      {tip && (
        <div className="tip" role="tooltip" style={{ left: Math.min(tip.x, window.innerWidth - 240), top: tip.y }}>
          {tip.content}
        </div>
      )}
    </TipContext.Provider>
  );
}

export function useTip() {
  const set = useContext(TipContext);
  return useCallback(
    (content: ReactNode) => ({
      onMouseEnter: (e: React.MouseEvent) => {
        const r = (e.currentTarget as Element).getBoundingClientRect();
        set({ x: r.left + r.width / 2 + 10, y: r.bottom + 8, content });
      },
      onMouseLeave: () => set(null),
      onFocus: (e: React.FocusEvent) => {
        const r = (e.currentTarget as Element).getBoundingClientRect();
        set({ x: r.left + r.width / 2 + 10, y: r.bottom + 8, content });
      },
      onBlur: () => set(null),
    }),
    [set],
  );
}
