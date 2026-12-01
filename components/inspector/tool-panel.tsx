"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import { CatalogList, EmptyCatalog, TesterLayout } from "@/components/inspector/catalog-list";
import { ResultView } from "@/components/inspector/result-view";
import {
  SchemaFields,
  argumentsFromValues,
  initialFieldValues,
} from "@/components/inspector/schema-fields";
import { useInspectorAction } from "@/components/inspector/use-inspector-action";
import { Button } from "@/components/ui/button";
import { invokeInspectorAction } from "@/lib/inspector/browser-api";
import type { FieldValue, McpTool } from "@/lib/inspector/types";

type ToolPanelProps = {
  tools: McpTool[];
  connectionId: string;
};

export function ToolPanel({ tools, connectionId }: ToolPanelProps) {
  const [selectedId, setSelectedId] = useState(tools[0]?.name ?? "");
  const selected = tools.find((tool) => tool.name === selectedId) ?? tools[0];

  return (
    <TesterLayout
      list={
        <CatalogList
          label="도구"
          empty="표시할 도구가 없습니다."
          items={tools.map((tool) => ({
            id: tool.name,
            title: tool.name,
            detail: tool.description,
          }))}
          selectedId={selected?.name ?? ""}
          onSelect={setSelectedId}
        />
      }
    >
      {selected ? (
        <ToolDetail key={selected.name} tool={selected} connectionId={connectionId} />
      ) : (
        <EmptyCatalog message="표시할 도구가 없습니다." />
      )}
    </TesterLayout>
  );
}

function ToolDetail({ tool, connectionId }: { tool: McpTool; connectionId: string }) {
  const [values, setValues] = useState<Record<string, FieldValue>>(() =>
    initialFieldValues(tool.inputSchema),
  );
  const { result, run, fail, pending } = useInspectorAction();

  function onRun() {
    const parsed = argumentsFromValues(tool.inputSchema, values);
    if ("error" in parsed) {
      fail(parsed.error);
      return;
    }
    void run((signal) =>
      invokeInspectorAction(
        connectionId,
        { kind: "tool", name: tool.name, arguments: parsed.args },
        signal,
      ),
    );
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex flex-col gap-1">
        <h3 className="font-mono text-sm font-semibold">{tool.name}</h3>
        <p className="text-sm text-muted-foreground">{tool.description}</p>
      </div>
      <SchemaFields
        schema={tool.inputSchema}
        values={values}
        idPrefix={tool.name}
        onChange={setValues}
      />
      <Button type="button" className="self-start" disabled={pending} onClick={onRun}>
        <Play />
        실행
      </Button>
      <ResultView result={result} idle="실행하면 결과가 여기에 표시됩니다." />
    </div>
  );
}
