"use client";

import LoadingState from "@/components/loading-state";

import { useState, useEffect, useCallback, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { WorkspaceHeader, Completion, EmptyPanel } from "./workspace-ui";
import styles from "./workspace.module.css";
import { useToast } from "@/hooks/use-toast";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  GripVertical,
  Plus,
  Trash2,
  Trophy,
  ClipboardCheck,
  Loader2,
} from "lucide-react";

interface ChecklistItem {
  id: string;
  hackathon_id: string;
  label: string;
  checked: boolean;
  order_index: number;
  created_at: string;
}

interface SubmissionChecklistProps {
  hackathonId: string;
}

// ─── Sortable Item ──────────────────────────────────────────────────────────
function SortableChecklistItem({
  item,
  onToggle,
  onDelete,
}: {
  item: ChecklistItem;
  onToggle: (id: string, checked: boolean) => void;
  onDelete: (id: string) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : "auto",
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <li ref={setNodeRef} style={style}
      className={`relative flex items-center gap-1 rounded-[14px] border px-1 py-1.5 sm:gap-2 sm:px-3 ${item.checked
        ? "border-[#d0e5da] bg-[#f1f8f4]" : "border-[#e8e1db] bg-white hover:border-[#ddb99a]"}`}>
      <button {...attributes} {...listeners} className={`${styles.action} cursor-grab touch-none active:cursor-grabbing`}
        aria-label={`Reorder ${item.label}`}>
        <GripVertical size={18} />
      </button>
      <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 py-1">
        <input type="checkbox" checked={item.checked} onChange={e => onToggle(item.id, e.target.checked)}
          className="size-5 shrink-0 cursor-pointer accent-[#28684e]" />
        <span className={`text-[15px] font-semibold ${item.checked ? "text-[#426653] line-through" : ""}`}>{item.label}</span>
      </label>
      <button onClick={() => onDelete(item.id)} className={`${styles.action} ${styles.danger}`} aria-label={`Delete ${item.label}`}>
        <Trash2 size={16} />
      </button>
    </li>
  );
}

export default function SubmissionChecklist({ hackathonId }: SubmissionChecklistProps) {
  const supabase = createClient();
  const { toast } = useToast();
  const [items, setItems] = useState<ChecklistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [newLabel, setNewLabel] = useState("");
  const [adding, setAdding] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

  const getToken = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token || "";
  }, [supabase]);

  // Fetch checklist
  const fetchChecklist = useCallback(async () => {
    try {
      const token = await getToken();
      if (!token) throw new Error();
      const res = await fetch(`${apiUrl}/api/hackathons/${hackathonId}/checklist`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok || !Array.isArray(data)) throw new Error();
      setItems(data);
      setLoadError(false);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [apiUrl, hackathonId, getToken]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- State is populated after the asynchronous session and data requests.
    void fetchChecklist();
  }, [fetchChecklist]);

  // Computed values
  const checkedCount = items.filter((i) => i.checked).length;
  const totalCount = items.length;
  const allComplete = totalCount > 0 && checkedCount === totalCount;

  // Toggle checked — optimistic update
  const toggleItem = useCallback(
    async (itemId: string, checked: boolean) => {
      // Optimistic
      setItems((prev) =>
        prev.map((i) => (i.id === itemId ? { ...i, checked } : i))
      );

      try {
        const token = await getToken();
        const res = await fetch(`${apiUrl}/api/checklist/${itemId}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ checked }),
        });
        if (!res.ok) throw new Error();
      } catch {
        // Revert on failure
        setItems((prev) =>
          prev.map((i) => (i.id === itemId ? { ...i, checked: !checked } : i))
        );
        toast({ title: "Failed to update", variant: "destructive" });
      }
    },
    [apiUrl, getToken, toast]
  );

  // Add custom item
  const addItem = useCallback(async () => {
    const label = newLabel.trim();
    if (!label) return;
    setAdding(true);
    try {
      const token = await getToken();
      const res = await fetch(`${apiUrl}/api/hackathons/${hackathonId}/checklist`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ label }),
      });
      const data = await res.json();
      if (res.ok) {
        setItems((prev) => [...prev, data]);
        setNewLabel("");
        toast({ title: "Item added" });
      } else {
        toast({ title: "Error", description: data.error, variant: "destructive" });
      }
    } catch {
      toast({ title: "Error", description: "Failed to add item", variant: "destructive" });
    } finally {
      setAdding(false);
      inputRef.current?.focus();
    }
  }, [apiUrl, hackathonId, newLabel, getToken, toast]);

  // Delete item
  const deleteItem = useCallback(
    async (itemId: string) => {
      const prev = items;
      setItems((p) => p.filter((i) => i.id !== itemId));
      try {
        const token = await getToken();
        const res = await fetch(`${apiUrl}/api/checklist/${itemId}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error();
      } catch {
        setItems(prev);
        toast({ title: "Failed to delete", variant: "destructive" });
      }
    },
    [apiUrl, items, getToken, toast]
  );

  // DnD sensors
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  // Handle drag end
  const handleDragEnd = useCallback(
    async (event: DragEndEvent) => {
      const { active, over } = event;
      if (!over || active.id === over.id) return;

      const oldIndex = items.findIndex((i) => i.id === active.id);
      const newIndex = items.findIndex((i) => i.id === over.id);
      const reordered = arrayMove(items, oldIndex, newIndex).map((item, idx) => ({
        ...item,
        order_index: idx,
      }));

      setItems(reordered);

      // Persist reorder
      try {
        const token = await getToken();
        const response = await fetch(`${apiUrl}/api/hackathons/${hackathonId}/checklist/reorder`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            items: reordered.map((i) => ({ id: i.id, order_index: i.order_index })),
          }),
        });
        if (!response.ok) throw new Error();
      } catch {
        toast({ title: "Could not save order", variant: "destructive" });
        fetchChecklist();
      }
    },
    [items, apiUrl, hackathonId, getToken, fetchChecklist, toast]
  );

  if (loading) return <LoadingState label="Loading checklist" />;

  return (
    <section className={`${styles.panel} space-y-5`}>
      <WorkspaceHeader icon={allComplete ? Trophy : ClipboardCheck} title="Team tasks"
        subtitle={loadError ? "Checklist unavailable" : allComplete ? "All items complete" : `${checkedCount} of ${totalCount} items complete`} />
      <p className="text-sm text-[#486171]">Suggested steps and your own tasks. Check Submission Guardian above for event requirements.</p>
      {loadError ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3">
          <p>Couldn’t load your checklist.</p>
          <button className={styles.secondary} onClick={fetchChecklist}>Try again</button>
        </div>
      ) : (
        <>
          <Completion completed={checkedCount} total={totalCount} label="Checklist completion" />
          <form onSubmit={e => { e.preventDefault(); if (!adding) addItem(); }} className="flex flex-wrap items-center gap-2">
            <input className={`${styles.field} flex-[1_1_12rem]`} aria-label="New checklist item"
              placeholder="Add a checklist item" ref={inputRef} value={newLabel} readOnly={adding}
              onChange={e => setNewLabel(e.target.value)} />
            <button className={`${styles.primary} grow sm:grow-0`} disabled={adding || !newLabel.trim()}>
              {adding ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}Add item
            </button>
          </form>
          {items.length ? (
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={items.map(i => i.id)} strategy={verticalListSortingStrategy}>
                <ul className="space-y-2">
                  {items.map(item => (
                    <SortableChecklistItem key={item.id} item={item} onToggle={toggleItem} onDelete={deleteItem} />
                  ))}
                </ul>
              </SortableContext>
            </DndContext>
          ) : (
            <EmptyPanel icon={ClipboardCheck} title="No items yet">Add the first step you need to complete before submission.</EmptyPanel>
          )}
        </>
      )}
    </section>
  );
}
