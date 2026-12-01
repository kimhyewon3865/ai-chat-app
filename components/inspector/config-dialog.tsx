"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Copy, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { configPlaceholder, parseMcpConfig } from "@/lib/inspector/config";
import type { McpServer } from "@/lib/inspector/types";

type ConfigMode = "import" | "export";

type ConfigDialogProps = {
  open: boolean;
  mode: ConfigMode;
  json: string;
  onOpenChange: (open: boolean) => void;
  onModeChange: (mode: ConfigMode) => void;
  onImport: (servers: McpServer[]) => void;
};

export function ConfigDialog({
  open,
  mode,
  json,
  onOpenChange,
  onModeChange,
  onImport,
}: ConfigDialogProps) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    };
  }, []);

  function applyImport() {
    const parsed = parseMcpConfig(text);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setError(null);
    onImport(parsed.value);
  }

  function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setText(reader.result);
        setError(null);
      }
    };
    reader.onerror = () => setError("파일을 읽지 못했습니다.");
    reader.readAsText(file);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(json);
      setCopied(true);
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => {
        setCopied(false);
        copyTimer.current = null;
      }, 1500);
    } catch {
      setError("복사하지 못했습니다. JSON을 직접 선택하세요.");
    }
  }

  function download() {
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "mcp.json";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100%-2rem)] overflow-y-auto sm:max-w-xl">
        <DialogHeader className="pr-8">
          <DialogTitle>MCP 설정</DialogTitle>
          <DialogDescription>
            mcpServers JSON을 가져오거나 내보냅니다. 가져오면 현재 목록을 바꿉니다. 환경 변수와
            헤더가 파일에 포함될 수 있으니 공유하지 마세요.
          </DialogDescription>
        </DialogHeader>
        <Tabs
          value={mode}
          onValueChange={(value) => {
            if (value === "import" || value === "export") {
              setError(null);
              onModeChange(value);
            }
          }}
        >
          <TabsList>
            <TabsTrigger value="import">가져오기</TabsTrigger>
            <TabsTrigger value="export">내보내기</TabsTrigger>
          </TabsList>
          <TabsContent value="import" className="flex flex-col gap-3 pt-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="mcp-config-file">JSON 파일</Label>
              <Input id="mcp-config-file" type="file" accept="application/json,.json" onChange={onFile} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="mcp-config-json">JSON</Label>
              <Textarea
                id="mcp-config-json"
                value={text}
                spellCheck={false}
                placeholder={configPlaceholder}
                aria-invalid={Boolean(error)}
                className="field-sizing-fixed h-52 font-mono text-xs"
                onChange={(event) => setText(event.target.value)}
              />
            </div>
            {error ? (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            ) : null}
            <Button type="button" className="self-end" onClick={applyImport}>
              가져오기
            </Button>
          </TabsContent>
          <TabsContent value="export" className="flex flex-col gap-3 pt-2">
            <Label htmlFor="mcp-config-export">mcp.json</Label>
            <Textarea
              id="mcp-config-export"
              readOnly
              value={json}
              spellCheck={false}
              className="field-sizing-fixed h-52 font-mono text-xs"
            />
            {error && mode === "export" ? (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            ) : null}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => void copy()}>
                <Copy />
                {copied ? "복사됨" : "복사"}
              </Button>
              <Button type="button" onClick={download}>
                <Download />
                다운로드
              </Button>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
