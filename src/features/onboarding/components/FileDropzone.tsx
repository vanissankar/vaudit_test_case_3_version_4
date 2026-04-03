"use client";

import { useCallback, useMemo, useRef, useState } from "react";

import { cn } from "@/lib/utils";

export function FileDropzone({
  accept,
  maxSizeBytes,
  onFile,
  multiple = false
}: {
  accept: string; // e.g. "application/pdf,.pdf"
  maxSizeBytes?: number;
  onFile: (file: File) => void;
  multiple?: boolean;
}) {
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const acceptText = useMemo(() => accept.replaceAll(",", ", "), [accept]);

  const handleFiles = useCallback(
    (files: FileList | null) => {
      if (!files || files.length === 0) return;
      const list = Array.from(files);
      for (const file of list) {
        if (maxSizeBytes && file.size > maxSizeBytes) {
          alert(`File too large: ${file.name}. Max size is ${Math.round(maxSizeBytes / 1024 / 1024)}MB.`);
          continue;
        }
        onFile(file);
      }
    },
    [maxSizeBytes, onFile]
  );

  return (
    <div
      className={cn(
        "relative flex cursor-pointer flex-col items-center justify-center rounded-md border-2 border-dashed p-6 text-center transition-colors",
        isDragging ? "border-foreground/40 bg-muted/20" : "border-border bg-background hover:bg-muted/20"
      )}
      onDragEnter={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(true);
      }}
      onDragOver={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
        handleFiles(e.dataTransfer.files);
      }}
      onClick={() => inputRef.current?.click()}
      role="button"
      tabIndex={0}
      aria-label="Upload file"
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
      <div className="text-sm font-medium text-muted">
        Click or drag {multiple ? "files" : "file"} to upload
      </div>
      <div className="mt-1 text-xs text-muted">{acceptText}</div>
    </div>
  );
}

