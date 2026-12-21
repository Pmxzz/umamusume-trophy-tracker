import { useEffect, useRef, type ReactNode } from "react";
import { useNarrow } from "../lib/viewport";

export function Fold({ summary, children, className = "" }: { summary: string; children: ReactNode; className?: string }) {
  const narrow = useNarrow();
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.open = !narrow;
  }, [narrow]);
  return (
    <details ref={ref} className={`fold ${className}`.trim()} open={!narrow}>
      <summary>{summary}</summary>
      {children}
    </details>
  );
}
