"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** A short message that floats over the screen and clears itself, so it never pushes content down. */
export function useToast(durationMs = 4500) {
  const [message, setMessage] = useState("");
  const timer = useRef<number | undefined>(undefined);

  const show = useCallback(
    (text: string) => {
      window.clearTimeout(timer.current);
      setMessage(text);
      timer.current = window.setTimeout(() => setMessage(""), durationMs);
    },
    [durationMs],
  );

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const toast = message ? <div className="toast" role="status">{message}</div> : null;
  return { toast, show };
}
