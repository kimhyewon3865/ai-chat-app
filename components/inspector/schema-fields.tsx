import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { FieldValue, JsonSchema } from "@/lib/inspector/types";

type SchemaFieldsProps = {
  schema: JsonSchema;
  values: Record<string, FieldValue>;
  idPrefix: string;
  onChange: (values: Record<string, FieldValue>) => void;
};

export function initialFieldValues(schema: JsonSchema): Record<string, FieldValue> {
  const values: Record<string, FieldValue> = {};
  for (const [name, property] of Object.entries(schema.properties ?? {})) {
    if (property.type === "boolean") values[name] = false;
    else if (property.type === "integer" || property.type === "number") {
      values[name] = typeof property.default === "number" ? property.default : "";
    } else values[name] = "";
  }
  return values;
}

export function argumentsFromValues(
  schema: JsonSchema,
  values: Record<string, FieldValue>,
): { args: Record<string, unknown> } | { error: string } {
  const args: Record<string, unknown> = {};
  const required = new Set(schema.required ?? []);

  for (const [name, property] of Object.entries(schema.properties ?? {})) {
    const value = values[name];
    if (property.type === "boolean") {
      args[name] = value === true;
      continue;
    }
    if (property.type === "integer" || property.type === "number") {
      if (value === "" || value === undefined) {
        if (required.has(name)) return { error: `${name} 값을 입력하세요.` };
        continue;
      }
      const numeric = typeof value === "number" ? value : Number(value);
      if (!Number.isFinite(numeric)) return { error: `${name}에는 숫자를 입력하세요.` };
      args[name] = property.type === "integer" ? Math.trunc(numeric) : numeric;
      continue;
    }
    const text = typeof value === "string" ? value.trim() : "";
    if (!text) {
      if (required.has(name)) return { error: `${name} 값을 입력하세요.` };
      continue;
    }
    args[name] = text;
  }

  return { args };
}

export function SchemaFields({ schema, values, idPrefix, onChange }: SchemaFieldsProps) {
  const properties = Object.entries(schema.properties ?? {});
  if (properties.length === 0) {
    return <p className="text-sm text-muted-foreground">이 도구는 인수가 없습니다.</p>;
  }

  const required = new Set(schema.required ?? []);

  function update(name: string, value: FieldValue) {
    onChange({ ...values, [name]: value });
  }

  return (
    <div className="flex flex-col gap-3">
      {properties.map(([name, property]) => {
        const id = `${idPrefix}-${name}`;
        const isRequired = required.has(name);
        return (
          <div key={name} className="flex flex-col gap-2">
            {property.type === "boolean" ? (
              <label htmlFor={id} className="flex items-center gap-2 text-sm">
                <input
                  id={id}
                  type="checkbox"
                  className="size-4 accent-foreground"
                  checked={values[name] === true}
                  onChange={(event) => update(name, event.target.checked)}
                />
                <span>
                  {name}
                  {isRequired ? <RequiredMark /> : null}
                </span>
              </label>
            ) : (
              <Label htmlFor={id}>
                {name}
                {isRequired ? <RequiredMark /> : null}
              </Label>
            )}
            {property.enum ? (
              <select
                id={id}
                className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                value={typeof values[name] === "string" ? values[name] : ""}
                onChange={(event) => update(name, event.target.value)}
              >
                <option value="">선택</option>
                {property.enum.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            ) : null}
            {!property.enum && (property.type === "integer" || property.type === "number") ? (
              <Input
                id={id}
                type="number"
                inputMode="numeric"
                value={values[name] === undefined ? "" : String(values[name])}
                onChange={(event) => update(name, event.target.value)}
              />
            ) : null}
            {property.type !== "boolean" &&
            property.type !== "integer" &&
            property.type !== "number" &&
            !property.enum ? (
              <Input
                id={id}
                value={typeof values[name] === "string" ? values[name] : ""}
                onChange={(event) => update(name, event.target.value)}
              />
            ) : null}
            {property.description ? (
              <p className="text-xs text-muted-foreground">{property.description}</p>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function RequiredMark() {
  return <span className="text-destructive"> *</span>;
}
