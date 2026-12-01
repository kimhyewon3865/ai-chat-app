import { MarkdownMessage } from "@/components/chat/markdown-message";
import { ToolCard } from "@/components/chat/tool-card";
import { Button } from "@/components/ui/button";
import type { ChatMessage } from "@/lib/chat/types";

type MessageListProps = {
  messages: ChatMessage[];
  onRetry: () => void;
};

export function MessageList({ messages, onRetry }: MessageListProps) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6" aria-live="polite">
      {messages.map((message, index) => {
        const isUser = message.role === "user";
        const canRetry = message.status === "error" && index === messages.length - 1;

        return (
          <article
            key={message.id}
            className={isUser ? "ml-auto max-w-[85%]" : "w-full"}
            aria-busy={message.status === "streaming"}
          >
            <p className="mb-1 text-xs text-muted-foreground">
              {isUser ? "나" : "Gemini"}
            </p>
            <div
              className={
                isUser
                  ? "rounded-lg bg-primary px-3 py-2 text-sm whitespace-pre-wrap text-primary-foreground"
                  : "rounded-lg bg-muted px-3 py-2 text-foreground"
              }
            >
              {!isUser && message.tools && message.tools.length > 0 ? (
                <div className="mb-2 flex flex-col gap-2">
                  {message.tools.map((tool) => (
                    <ToolCard key={tool.id} tool={tool} />
                  ))}
                </div>
              ) : null}
              {message.content ? (
                isUser ? (
                  message.content
                ) : (
                  <MarkdownMessage content={message.content} />
                )
              ) : message.status === "streaming" ? (
                "답변 작성 중"
              ) : null}
            </div>
            {message.status === "error" ? (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <p className="text-sm text-destructive">{message.error}</p>
                {canRetry ? (
                  <Button type="button" variant="outline" size="sm" onClick={onRetry}>
                    다시 시도
                  </Button>
                ) : null}
              </div>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}
