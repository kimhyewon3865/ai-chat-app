import { Send, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

type ComposerProps = {
  value: string;
  streaming: boolean;
  disabled: boolean;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onStop: () => void;
};

export function Composer({
  value,
  streaming,
  disabled,
  onChange,
  onSubmit,
  onStop,
}: ComposerProps) {
  return (
    <form
      className="border-t bg-background px-4 py-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (!streaming) onSubmit();
      }}
    >
      <div className="mx-auto flex w-full max-w-3xl items-end gap-2">
        <label className="sr-only" htmlFor="chat-message">
          메시지
        </label>
        <Textarea
          id="chat-message"
          value={value}
          disabled={disabled}
          placeholder="메시지를 입력하세요"
          rows={1}
          className="max-h-40 min-h-10"
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault();
              if (!streaming) onSubmit();
            }
          }}
        />
        {streaming ? (
          <Button type="button" size="icon" variant="outline" aria-label="응답 중지" onClick={onStop}>
            <Square />
          </Button>
        ) : (
          <Button
            type="submit"
            size="icon"
            aria-label="보내기"
            disabled={disabled || value.trim().length === 0}
          >
            <Send />
          </Button>
        )}
      </div>
    </form>
  );
}
