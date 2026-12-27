import { useState, useEffect, useRef } from "react";
import { FileUp, FileCheck2 } from "lucide-react";
export function validateFile(file: File) {
  if (!/\.(txt|pdf)$/i.test(file.name)) return "Choose a PDF or TXT file.";
  if (!file.size) return "The file is empty. Choose another document.";
  if (file.size > 5 * 1024 * 1024)
    return "This document exceeds the 5 MiB limit.";
  return "";
}
export function Drop({
  pending,
  replace = false,
}: {
  pending: boolean;
  replace?: boolean;
}) {
  const [over, active] = useState(false),
    [file, select] = useState<File>();
  const ref = useRef<HTMLInputElement>(null);
  const error = file && validateFile(file);
  useEffect(() => {
    const form = ref.current?.form;
    function reset() {
      select(undefined);
      ref.current?.setCustomValidity("");
    }
    form?.addEventListener("reset", reset);
    return () => form?.removeEventListener("reset", reset);
  }, []);
  return (
    <div>
      <label
        className={"drop " + (over ? "over " : "") + (pending ? "pending" : "")}
        onDragOver={() => active(true)}
        onDragLeave={() => active(false)}
        onDrop={() => active(false)}
      >
        {file && !error ? <FileCheck2 /> : <FileUp />}
        <strong>
          {replace ? "Complete replacement" : "Source document"} · Drop here or
          choose file
        </strong>
        <small>Searchable PDF or UTF-8 TXT · up to 5 MiB</small>
        <input
          required
          disabled={pending}
          ref={ref}
          type="file"
          name="file"
          accept=".pdf,.txt"
          aria-invalid={!!error}
          onChange={(e) => {
            const f = e.target.files?.[0];
            select(f);
            e.target.setCustomValidity(f ? validateFile(f) : "");
          }}
        />
        {file && (
          <span>
            {file.name} · {(file.size / 1024).toFixed(1)} KiB
          </span>
        )}
      </label>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
