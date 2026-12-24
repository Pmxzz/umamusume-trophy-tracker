import { useEffect, useState } from "react";

export function useNarrow(maxWidth = 900): boolean {
  const read = () => typeof window !== "undefined" && window.innerWidth <= maxWidth;
  const [narrow, setNarrow] = useState(read);
  useEffect(() => {
    const update = () => setNarrow(read());
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [maxWidth]);
  return narrow;
}
