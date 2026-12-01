"use client";

import { useState } from "react";
import { MessageSquareText } from "lucide-react";
import { CatalogList, EmptyCatalog, TesterLayout } from "@/components/inspector/catalog-list";
import { ResultView } from "@/components/inspector/result-view";
import { useInspectorAction } from "@/components/inspector/use-inspector-action";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { invokeInspectorAction } from "@/lib/inspector/browser-api";
import type { McpPrompt } from "@/lib/inspector/types";

type PromptPanelProps = {
  prompts: McpPrompt[];
  connectionId: string;
};

export function PromptPanel({ prompts, connectionId }: PromptPanelProps) {
  const [selectedName, setSelectedName] = useState(prompts[0]?.name ?? "");
  const selected = prompts.find((prompt) => prompt.name === selectedName) ?? prompts[0];

  return (
    <TesterLayout
      list={
        <CatalogList
          label="프롬프트"
          empty="표시할 프롬프트가 없습니다."
          items={prompts.map((prompt) => ({
            id: prompt.name,
            title: prompt.name,
            detail: prompt.description,
          }))}
          selectedId={selected?.name ?? ""}
          onSelect={setSelectedName}
        />
      }
    >
      {selected ? (
        <PromptDetail key={selected.name} prompt={selected} connectionId={connectionId} />
      ) : (
        <EmptyCatalog message="표시할 프롬프트가 없습니다." />
      )}
    </TesterLayout>
  );
}

function PromptDetail({ prompt, connectionId }: { prompt: McpPrompt; connectionId: string }) {
  const [values, setValues] = useState<Record<string, string>>({});
  const { result, run, fail, pending } = useInspectorAction();

  function onRun() {
    const args: Record<string, string> = {};
    for (const argument of prompt.arguments) {
      const text = values[argument.name]?.trim() ?? "";
      if (!text && argument.required) {
        fail(`${argument.name} 값을 입력하세요.`);
        return;
      }
      if (text) args[argument.name] = text;
    }
    void run((signal) =>
      invokeInspectorAction(connectionId, { kind: "prompt", name: prompt.name, arguments: args }, signal),
    );
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex flex-col gap-1">
        <h3 className="font-mono text-sm font-semibold">{prompt.name}</h3>
        <p className="text-sm text-muted-foreground">{prompt.description}</p>
      </div>
      {prompt.arguments.length === 0 ? (
        <p className="text-sm text-muted-foreground">이 프롬프트는 인수가 없습니다.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {prompt.arguments.map((argument) => {
            const id = `${prompt.name}-${argument.name}`;
            return (
              <div key={argument.name} className="flex flex-col gap-2">
                <Label htmlFor={id}>
                  {argument.name}
                  {argument.required ? <span className="text-destructive"> *</span> : null}
                </Label>
                {argument.enum ? (
                  <select
                    id={id}
                    className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                    value={values[argument.name] ?? ""}
                    onChange={(event) =>
                      setValues((current) => ({ ...current, [argument.name]: event.target.value }))
                    }
                  >
                    <option value="">선택</option>
                    {argument.enum.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                ) : (
                  <Input
                    id={id}
                    value={values[argument.name] ?? ""}
                    onChange={(event) =>
                      setValues((current) => ({ ...current, [argument.name]: event.target.value }))
                    }
                  />
                )}
                {argument.description ? (
                  <p className="text-xs text-muted-foreground">{argument.description}</p>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
      <Button type="button" className="self-start" disabled={pending} onClick={onRun}>
        <MessageSquareText />
        프롬프트 요청
      </Button>
      <ResultView result={result} idle="요청하면 메시지가 여기에 표시됩니다." />
    </div>
  );
}
