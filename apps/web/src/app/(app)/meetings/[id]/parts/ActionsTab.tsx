"use client";

import { Trash2Icon } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, friendlyError } from "@/lib/api/client";
import type { ActionItem } from "@/lib/data/meetings";
import { cn } from "@/lib/utils";

type Patch = Partial<Pick<ActionItem, "task" | "owner" | "dueDate" | "dueText" | "priority" | "status">>;

async function patch(id: string, body: Patch) {
  try {
    await api(`/api/action-items/${id}`, { method: "PATCH", body });
  } catch (err) {
    toast.error(friendlyError(err));
  }
}

/** Saves a text cell when the user leaves it, if it changed. */
function EditableCell({ value, label, onSave, className }: { value: string; label: string; onSave: (v: string) => void; className?: string }) {
  const [text, setText] = useState(value);
  return (
    <Input
      aria-label={label}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        const next = text.trim();
        if (!next) return setText(value);
        if (next !== value) onSave(next);
      }}
      onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
      className={cn("h-8 border-transparent bg-transparent px-1 shadow-none hover:border-input focus-visible:border-ring", className)}
    />
  );
}

export function ActionsTab({ meetingId, items: serverItems }: { meetingId: string; items: ActionItem[] }) {
  // Changes show at once; the live listener takes over when the server has saved them.
  const [overrides, setOverrides] = useState<Record<string, Patch>>({});
  const items = serverItems.map((a) => ({ ...a, ...overrides[a.id] }));
  const update = async (id: string, body: Patch) => {
    setOverrides((o) => ({ ...o, [id]: { ...o[id], ...body } }));
    await patch(id, body);
    setTimeout(
      () =>
        setOverrides((o) => {
          const rest = { ...o };
          delete rest[id];
          return rest;
        }),
      1500,
    );
  };
  const [task, setTask] = useState("");
  const [owner, setOwner] = useState("");
  const [adding, setAdding] = useState(false);

  const add = async (e: FormEvent) => {
    e.preventDefault();
    if (!task.trim()) return;
    setAdding(true);
    try {
      await api(`/api/meetings/${meetingId}/action-items`, { body: { task: task.trim(), owner: owner.trim() || undefined } });
      setTask("");
      setOwner("");
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="space-y-4">
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">No action points. Add one below.</p>
      ) : (
        <div className="overflow-x-auto rounded-md border">
          <Table className="min-w-[640px]">
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">Done</TableHead>
                <TableHead>Task</TableHead>
                <TableHead className="w-36">Owner</TableHead>
                <TableHead className="w-40">Due</TableHead>
                <TableHead className="w-28">Priority</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((a) => (
                <TableRow key={a.id} className={cn(a.status === "done" && "text-muted-foreground")}>
                  <TableCell>
                    <input
                      type="checkbox"
                      aria-label={`Mark "${a.task}" done`}
                      className="size-4 accent-primary"
                      checked={a.status === "done"}
                      onChange={(e) => void update(a.id, { status: e.target.checked ? "done" : "open" })}
                    />
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    <EditableCell key={`t-${a.task}`} label="Task" value={a.task} onSave={(task) => void update(a.id, { task })} className={cn(a.status === "done" && "line-through")} />
                    {a.quote && <p className="px-1 text-xs italic text-muted-foreground">“{a.quote}”</p>}
                  </TableCell>
                  <TableCell>
                    <EditableCell key={`o-${a.owner}`} label="Owner" value={a.owner} onSave={(owner) => void update(a.id, { owner })} />
                  </TableCell>
                  <TableCell>
                    <Input
                      type="date"
                      aria-label="Due date"
                      value={a.dueDate ?? ""}
                      onChange={(e) => void update(a.id, { dueDate: e.target.value || null })}
                      className="h-8 border-transparent bg-transparent px-1 shadow-none hover:border-input"
                    />
                    {!a.dueDate && a.dueText && <p className="px-1 text-xs text-muted-foreground">{a.dueText}</p>}
                  </TableCell>
                  <TableCell>
                    <select
                      aria-label="Priority"
                      value={a.priority}
                      onChange={(e) => void update(a.id, { priority: e.target.value as ActionItem["priority"] })}
                      className="h-8 rounded-md border border-transparent bg-transparent px-1 text-sm hover:border-input"
                    >
                      <option value="high">High</option>
                      <option value="medium">Medium</option>
                      <option value="low">Low</option>
                    </select>
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Delete "${a.task}"`}
                      onClick={async () => {
                        if (!confirm("Delete this action point?")) return;
                        try {
                          await api(`/api/action-items/${a.id}`, { method: "DELETE" });
                        } catch (err) {
                          toast.error(friendlyError(err));
                        }
                      }}
                    >
                      <Trash2Icon />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      <form onSubmit={add} className="flex flex-col gap-2 sm:flex-row">
        <Input aria-label="New action point" placeholder="Add an action point" value={task} maxLength={500} onChange={(e) => setTask(e.target.value)} />
        <Input aria-label="Owner" placeholder="Owner" value={owner} maxLength={100} onChange={(e) => setOwner(e.target.value)} className="sm:w-40" />
        <Button type="submit" variant="outline" disabled={adding || !task.trim()}>
          Add
        </Button>
      </form>
    </div>
  );
}
