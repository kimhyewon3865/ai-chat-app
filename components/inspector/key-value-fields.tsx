"use client";

import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { KeyValue } from "@/lib/inspector/types";

type KeyValueFieldsProps = {
  label: string;
  rows: KeyValue[];
  invalid?: boolean;
  onChange: (rows: KeyValue[]) => void;
};

export function KeyValueFields({ label, rows, invalid = false, onChange }: KeyValueFieldsProps) {
  function update(id: string, patch: Partial<KeyValue>) {
    onChange(rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  }

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-medium">{label}</legend>
      {rows.length === 0 ? <p className="text-xs text-muted-foreground">없습니다.</p> : null}
      <ul className="flex flex-col gap-2">
        {rows.map((row, index) => (
          <li key={row.id} className="flex items-center gap-2">
            <Label htmlFor={`${row.id}-key`} className="sr-only">
              {label} 키 {index + 1}
            </Label>
            <Input
              id={`${row.id}-key`}
              value={row.key}
              placeholder="키"
              autoComplete="off"
              aria-invalid={invalid}
              onChange={(event) => update(row.id, { key: event.target.value })}
            />
            <Label htmlFor={`${row.id}-value`} className="sr-only">
              {label} 값 {index + 1}
            </Label>
            <Input
              id={`${row.id}-value`}
              value={row.value}
              placeholder="값"
              autoComplete="off"
              aria-invalid={invalid}
              onChange={(event) => update(row.id, { value: event.target.value })}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`${label} ${index + 1} 삭제`}
              onClick={() => onChange(rows.filter((item) => item.id !== row.id))}
            >
              <Trash2 />
            </Button>
          </li>
        ))}
      </ul>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="self-start"
        onClick={() => onChange([...rows, { id: crypto.randomUUID(), key: "", value: "" }])}
      >
        <Plus />
        추가
      </Button>
    </fieldset>
  );
}
