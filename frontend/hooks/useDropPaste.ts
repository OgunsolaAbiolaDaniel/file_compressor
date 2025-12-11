import type React from "react";
import { useCallback, useState } from "react";

type FileListTarget = FileList | null | undefined;

export function useDropPaste(onFiles: (files: FileList) => void) {
  const [isDragging, setIsDragging] = useState(false);

  const queueFiles = useCallback(
    (files: FileListTarget) => {
      if (!files || files.length === 0) return;
      onFiles(files);
    },
    [onFiles]
  );

  const handleDrop = useCallback(
    (event: React.DragEvent<HTMLElement>) => {
      event.preventDefault();
      event.stopPropagation();
      setIsDragging(false);
      queueFiles(event.dataTransfer?.files);
    },
    [queueFiles]
  );

  const handleDragOver = useCallback((event: React.DragEvent<HTMLElement>) => {
    event.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((event: React.DragEvent<HTMLElement>) => {
    event.preventDefault();
    setIsDragging(false);
  }, []);

  const handlePaste = useCallback(
    (event: React.ClipboardEvent<HTMLElement>) => {
      const files = event.clipboardData?.files;
      if (files && files.length) {
        event.preventDefault();
        queueFiles(files);
      }
    },
    [queueFiles]
  );

  return {
    isDragging,
    handleDrop,
    handleDragOver,
    handleDragLeave,
    handlePaste,
  };
}
