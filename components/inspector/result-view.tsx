import { LoaderCircle } from "lucide-react";
import { collectImages, previewJson } from "@/lib/inspector/media";
import type { ResultState } from "@/lib/inspector/types";

type ResultViewProps = {
  result: ResultState;
  idle: string;
};

export function ResultView({ result, idle }: ResultViewProps) {
  const images = result.status === "success" ? collectImages(result.value) : [];

  return (
    <section aria-live="polite" className="flex min-w-0 flex-col gap-2">
      <h4 className="text-sm font-medium">결과</h4>
      {result.status === "idle" ? <p className="text-sm text-muted-foreground">{idle}</p> : null}
      {result.status === "loading" ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
          <LoaderCircle className="animate-spin" />
          실행 중
        </p>
      ) : null}
      {result.status === "error" ? (
        <p role="alert" className="text-sm text-destructive">
          {result.message}
        </p>
      ) : null}
      {result.status === "success" ? (
        <div className="flex min-w-0 flex-col gap-3">
          {images.length > 0 ? (
            <div className="flex flex-col gap-3">
              {images.map((image, index) => (
                <figure key={`${image.mimeType}-${index}`} className="flex min-w-0 flex-col gap-1">
                  {/* MCP image bytes arrive as a data URL, which next/image does not optimize. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={image.src}
                    alt={`도구 결과 이미지 ${index + 1}`}
                    className="max-h-96 max-w-full rounded-lg border bg-muted object-contain"
                  />
                  <figcaption className="font-mono text-[11px] text-muted-foreground">{image.mimeType}</figcaption>
                </figure>
              ))}
            </div>
          ) : null}
          <pre className="max-h-80 min-w-0 overflow-auto rounded-lg bg-muted p-3 font-mono text-xs leading-relaxed">
            {previewJson(result.value)}
          </pre>
        </div>
      ) : null}
    </section>
  );
}
