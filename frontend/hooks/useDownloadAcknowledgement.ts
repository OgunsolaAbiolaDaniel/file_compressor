import { useCallback, useRef, useState } from "react";

export function useDownloadAcknowledgement(defaultMessage = "Thanks for downloading!") {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState(defaultMessage);
  const confirmRef = useRef<(() => void) | null>(null);

  const show = useCallback((resetFn?: () => void, customMessage?: string) => {
    confirmRef.current = resetFn ?? null;
    if (customMessage) {
      setMessage(customMessage);
    } else {
      setMessage(defaultMessage);
    }
    setOpen(true);
  }, [defaultMessage]);

  const confirm = useCallback(() => {
    confirmRef.current?.();
    confirmRef.current = null;
    setOpen(false);
    setMessage(defaultMessage);
  }, [defaultMessage]);

  return {
    open,
    message,
    show,
    confirm,
  };
}
