"use client";

import { KanbanBoard } from "@/components/kanban/kanban-board";

export default function PipelinePage() {
  return (
    <div className="flex h-[calc(100vh-4rem)] w-full flex-col overflow-hidden">
      <KanbanBoard />
    </div>
  );
}
