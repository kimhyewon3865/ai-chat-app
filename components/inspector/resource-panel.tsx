"use client";

import { useState } from "react";
import { FileText } from "lucide-react";
import { CatalogList, EmptyCatalog, TesterLayout } from "@/components/inspector/catalog-list";
import { ResultView } from "@/components/inspector/result-view";
import { useInspectorAction } from "@/components/inspector/use-inspector-action";
import { Button } from "@/components/ui/button";
import { invokeInspectorAction } from "@/lib/inspector/browser-api";
import type { McpResource } from "@/lib/inspector/types";

type ResourcePanelProps = {
  resources: McpResource[];
  connectionId: string;
};

export function ResourcePanel({ resources, connectionId }: ResourcePanelProps) {
  const [selectedUri, setSelectedUri] = useState(resources[0]?.uri ?? "");
  const selected = resources.find((resource) => resource.uri === selectedUri) ?? resources[0];

  return (
    <TesterLayout
      list={
        <CatalogList
          label="리소스"
          empty="표시할 리소스가 없습니다."
          items={resources.map((resource) => ({
            id: resource.uri,
            title: resource.name,
            detail: resource.uri,
          }))}
          selectedId={selected?.uri ?? ""}
          onSelect={setSelectedUri}
        />
      }
    >
      {selected ? (
        <ResourceDetail key={selected.uri} resource={selected} connectionId={connectionId} />
      ) : (
        <EmptyCatalog message="표시할 리소스가 없습니다." />
      )}
    </TesterLayout>
  );
}

function ResourceDetail({ resource, connectionId }: { resource: McpResource; connectionId: string }) {
  const { result, run, pending } = useInspectorAction();

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex flex-col gap-1">
        <h3 className="text-sm font-semibold">{resource.name}</h3>
        <p className="text-sm text-muted-foreground">{resource.description}</p>
      </div>
      <dl className="grid grid-cols-[5rem_minmax(0,1fr)] gap-y-2 text-sm">
        <dt className="text-muted-foreground">URI</dt>
        <dd className="truncate font-mono text-xs">{resource.uri}</dd>
        <dt className="text-muted-foreground">형식</dt>
        <dd className="font-mono text-xs">{resource.mimeType}</dd>
      </dl>
      <Button
        type="button"
        className="self-start"
        disabled={pending}
        onClick={() =>
          void run((signal) =>
            invokeInspectorAction(connectionId, { kind: "resource", uri: resource.uri }, signal),
          )
        }
      >
        <FileText />
        리소스 읽기
      </Button>
      <ResultView result={result} idle="읽으면 내용이 여기에 표시됩니다." />
    </div>
  );
}
