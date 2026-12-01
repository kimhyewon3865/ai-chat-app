"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { KeyValueFields } from "@/components/inspector/key-value-fields";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { validateDraft } from "@/lib/inspector/config";
import type { DraftIssue, ServerDraft, Transport } from "@/lib/inspector/types";
import { cn } from "@/lib/utils";

type ServerFormProps = {
  open: boolean;
  title: string;
  initial: ServerDraft;
  takenNames: string[];
  onOpenChange: (open: boolean) => void;
  onSave: (draft: ServerDraft) => void;
};

export function ServerForm({
  open,
  title,
  initial,
  takenNames,
  onOpenChange,
  onSave,
}: ServerFormProps) {
  const [draft, setDraft] = useState<ServerDraft>(initial);
  const [issue, setIssue] = useState<DraftIssue | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = validateDraft(draft, takenNames);
    if (next) {
      setIssue(next);
      return;
    }
    onSave(draft);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100%-2rem)] overflow-y-auto sm:max-w-lg">
        <form className="grid gap-4" autoComplete="off" onSubmit={onSubmit}>
          <DialogHeader className="pr-8">
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>
              stdio는 로컬 명령을, streamable HTTP는 MCP 엔드포인트 주소를 사용합니다.
            </DialogDescription>
          </DialogHeader>
          {issue ? (
            <p role="alert" className="text-sm text-destructive">
              {issue.message}
            </p>
          ) : null}
          <Field label="이름" htmlFor="server-name">
            <Input
              id="server-name"
              value={draft.name}
              aria-invalid={issue?.field === "name"}
              onChange={(event) => setDraft({ ...draft, name: event.target.value })}
            />
          </Field>
          <TransportField
            value={draft.transport}
            onChange={(transport) => setDraft({ ...draft, transport })}
          />
          {draft.transport === "stdio" ? (
            <>
              <Field label="명령" htmlFor="server-command" hint="예: npx, node, uvx">
                <Input
                  id="server-command"
                  value={draft.command}
                  placeholder="npx"
                  aria-invalid={issue?.field === "command"}
                  onChange={(event) => setDraft({ ...draft, command: event.target.value })}
                />
              </Field>
              <Field label="인수" htmlFor="server-args" hint="한 줄에 하나">
                <Textarea
                  id="server-args"
                  value={draft.argsText}
                  spellCheck={false}
                  className="min-h-24 font-mono text-xs"
                  placeholder={"-y\n@modelcontextprotocol/server-filesystem\n."}
                  onChange={(event) => setDraft({ ...draft, argsText: event.target.value })}
                />
              </Field>
              <KeyValueFields
                label="환경 변수"
                rows={draft.env}
                invalid={issue?.field === "pairs"}
                onChange={(env) => setDraft({ ...draft, env })}
              />
            </>
          ) : (
            <>
              <Field label="URL" htmlFor="server-url">
                <Input
                  id="server-url"
                  type="url"
                  inputMode="url"
                  value={draft.url}
                  placeholder="http://127.0.0.1:3001/mcp"
                  aria-invalid={issue?.field === "url"}
                  onChange={(event) => setDraft({ ...draft, url: event.target.value })}
                />
              </Field>
              <KeyValueFields
                label="헤더"
                rows={draft.headers}
                invalid={issue?.field === "pairs"}
                onChange={(headers) => setDraft({ ...draft, headers })}
              />
            </>
          )}
          <p className="text-xs text-muted-foreground">
            환경 변수와 헤더는 이 화면에만 있습니다. 브라우저에 저장하지 않습니다.
          </p>
          <div className="flex justify-end gap-2">
            <DialogClose render={<Button type="button" variant="outline" />}>취소</DialogClose>
            <Button type="submit">저장</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function TransportField({ value, onChange }: { value: Transport; onChange: (value: Transport) => void }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-medium">Transport</legend>
      <div className="grid grid-cols-2 gap-2">
        <TransportOption
          name="stdio"
          label="stdio"
          checked={value === "stdio"}
          onChange={() => onChange("stdio")}
        />
        <TransportOption
          name="streamable-http"
          label="Streamable HTTP"
          checked={value === "streamable-http"}
          onChange={() => onChange("streamable-http")}
        />
      </div>
    </fieldset>
  );
}

function TransportOption({
  name,
  label,
  checked,
  onChange,
}: {
  name: string;
  label: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-sm",
        checked ? "border-ring bg-muted" : "border-input",
      )}
    >
      <input type="radio" name="mcp-transport" value={name} checked={checked} onChange={onChange} />
      {label}
    </label>
  );
}

function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
