"use client";

import React, { useState } from "react";
import { CrmNote, NotesEntityType } from "@/modules/kitchen-rooms/types/notes";
import {
  Pin,
  Plus,
  Search,
  Tag,
  Trash2,
  Edit2,
  Calendar,
  User,
  StickyNote,
} from "lucide-react";
import { Button } from "@/modules/kitchen-rooms/components/ui/button";
import { Input } from "@/modules/kitchen-rooms/components/ui/input";
import { Textarea } from "@/modules/kitchen-rooms/components/ui/textarea";
import { Badge } from "@/modules/kitchen-rooms/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/modules/kitchen-rooms/components/ui/dialog";
import { toast } from "sonner";

interface UniversalNotesPanelProps {
  entityType?: NotesEntityType;
  entityId: string;
}

const INITIAL_NOTES: CrmNote[] = [
  {
    id: "note-1",
    entityType: "DesignProject",
    entityId: "proj-101",
    title: "Plumbing Rough-In & Shutoff Location",
    content:
      "Main water shutoff valve is located inside the rear cavity of the 36\" sink base. Ensure plumber stubs out hot/cold lines exactly 18\" above subfloor.",
    tags: ["plumbing", "rough-in", "critical"],
    isPinned: true,
    color: "#003f7d",
    authorName: "Marcus Vance (Lead Tech)",
    createdAt: "2026-10-12T14:30:00Z",
    updatedAt: "2026-10-12T14:30:00Z",
  },
  {
    id: "note-2",
    entityType: "DesignProject",
    entityId: "proj-101",
    title: "Subfloor Moisture & Leveling Inspection",
    content:
      "Laser level showed 3/8\" sag near North exterior wall. Applied self-leveling underlayment prior to cabinet base leveling legs installation.",
    tags: ["leveling", "subfloor", "framing"],
    isPinned: true,
    color: "#d97706",
    authorName: "Dave Miller (Carpenter)",
    createdAt: "2026-10-11T09:15:00Z",
    updatedAt: "2026-10-11T09:15:00Z",
  },
  {
    id: "note-3",
    entityType: "DesignProject",
    entityId: "proj-101",
    title: "Client Material Preference",
    content:
      "Homeowner confirmed Executive Navy Shaker for island and Calacatta Gold quartz countertops with eased edge profile.",
    tags: ["materials", "client-request"],
    isPinned: false,
    color: null,
    authorName: "Sarah Jenkins (Design Consultant)",
    createdAt: "2026-10-10T16:45:00Z",
    updatedAt: "2026-10-10T16:45:00Z",
  },
];

export function UniversalNotesPanel({
  entityType = "DesignProject",
  entityId,
}: UniversalNotesPanelProps) {
  const [notes, setNotes] = useState<CrmNote[]>(INITIAL_NOTES);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  // Note dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<CrmNote | null>(null);
  const [formTitle, setFormTitle] = useState("");
  const [formContent, setFormContent] = useState("");
  const [formTags, setFormTags] = useState("");
  const [formPinned, setFormPinned] = useState(false);

  // Extract all unique tags
  const allTags = Array.from(new Set(notes.flatMap((n) => n.tags)));

  // Filter & sort notes (pinned first, then by date descending)
  const filteredNotes = notes
    .filter((note) => {
      const matchesSearch =
        note.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        note.content.toLowerCase().includes(searchTerm.toLowerCase()) ||
        note.authorName.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesTag = !selectedTag || note.tags.includes(selectedTag);
      return matchesSearch && matchesTag;
    })
    .sort((a, b) => {
      if (a.isPinned && !b.isPinned) return -1;
      if (!a.isPinned && b.isPinned) return 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  const handleOpenCreate = () => {
    setEditingNote(null);
    setFormTitle("");
    setFormContent("");
    setFormTags("");
    setFormPinned(false);
    setDialogOpen(true);
  };

  const handleOpenEdit = (note: CrmNote) => {
    setEditingNote(note);
    setFormTitle(note.title);
    setFormContent(note.content);
    setFormTags(note.tags.join(", "));
    setFormPinned(note.isPinned);
    setDialogOpen(true);
  };

  const handleSaveNote = () => {
    if (!formTitle.trim()) {
      toast.error("Please enter a note title.");
      return;
    }
    if (!formContent.trim()) {
      toast.error("Please enter note content.");
      return;
    }

    const tagsArray = formTags
      .split(",")
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);

    if (editingNote) {
      setNotes((prev) =>
        prev.map((n) =>
          n.id === editingNote.id
            ? {
                ...n,
                title: formTitle.trim(),
                content: formContent.trim(),
                tags: tagsArray,
                isPinned: formPinned,
                updatedAt: new Date().toISOString(),
              }
            : n
        )
      );
      toast.success("Note updated successfully.");
    } else {
      const newNote: CrmNote = {
        id: `note-${Date.now()}`,
        entityType,
        entityId,
        title: formTitle.trim(),
        content: formContent.trim(),
        tags: tagsArray,
        isPinned: formPinned,
        authorName: "Current User",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setNotes((prev) => [newNote, ...prev]);
      toast.success("Note added to design dossier.");
    }

    setDialogOpen(false);
  };

  const handleDeleteNote = (id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
    toast.success("Note deleted.");
  };

  const handleTogglePin = (id: string) => {
    setNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isPinned: !n.isPinned } : n))
    );
  };

  return (
    <div className="flex flex-col h-full bg-card border border-[#969FAB] rounded-xl shadow-xs overflow-hidden">
      {/* Header & Controls */}
      <div className="p-4 border-b border-[#border-soft] space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <StickyNote className="h-4 w-4 text-[#003f7d]" />
            <h3 className="text-sm font-semibold text-[#003f7d]">
              Universal CRM Notes
            </h3>
            <Badge variant="outline" className="text-[10px] text-muted-foreground">
              {notes.length} total
            </Badge>
          </div>

          <Button
            size="sm"
            variant="brand"
            onClick={handleOpenCreate}
            className="h-8 text-xs gap-1.5 shadow-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Note
          </Button>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Search notes, tags, or authors..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-8 h-8 text-xs rounded-lg"
          />
        </div>

        {/* Tag Filters */}
        {allTags.length > 0 && (
          <div className="flex gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
            <button
              onClick={() => setSelectedTag(null)}
              className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                selectedTag === null
                  ? "bg-[#003f7d] text-white"
                  : "bg-muted text-muted-foreground hover:bg-[#eef3f9]"
              }`}
            >
              All Tags
            </button>
            {allTags.map((tag) => (
              <button
                key={tag}
                onClick={() => setSelectedTag(selectedTag === tag ? null : tag)}
                className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                  selectedTag === tag
                    ? "bg-[#003f7d] text-white"
                    : "bg-muted text-muted-foreground hover:bg-[#eef3f9]"
                }`}
              >
                #{tag}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Notes Stream */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {filteredNotes.map((note) => (
          <div
            key={note.id}
            className={`p-3.5 rounded-xl border transition-all ${
              note.isPinned
                ? "bg-[#fffdf7] border-amber-300 shadow-xs"
                : "bg-background border-[#border-soft] hover:border-[#969FAB]"
            }`}
          >
            {/* Title & Pin Indicator */}
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                {note.isPinned && (
                  <span className="p-1 rounded bg-amber-100 text-amber-800 text-[10px] font-semibold flex items-center gap-1">
                    <Pin className="h-3 w-3 fill-amber-600 text-amber-600" />
                    Pinned
                  </span>
                )}
                <h4 className="text-xs font-bold text-foreground">
                  {note.title}
                </h4>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={() => handleTogglePin(note.id)}
                  title={note.isPinned ? "Unpin note" : "Pin note to top"}
                  className="p-1 text-muted-foreground hover:text-amber-600 rounded transition-colors"
                >
                  <Pin className={`h-3.5 w-3.5 ${note.isPinned ? "fill-amber-600 text-amber-600" : ""}`} />
                </button>
                <button
                  onClick={() => handleOpenEdit(note)}
                  className="p-1 text-muted-foreground hover:text-[#003f7d] rounded transition-colors"
                >
                  <Edit2 className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => handleDeleteNote(note.id)}
                  className="p-1 text-muted-foreground hover:text-red-600 rounded transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Note Content Body */}
            <p className="text-xs text-foreground/90 mt-2 leading-relaxed whitespace-pre-line">
              {note.content}
            </p>

            {/* Tags */}
            {note.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2.5">
                {note.tags.map((t) => (
                  <span
                    key={t}
                    className="inline-flex items-center gap-1 text-[10px] bg-[#eef3f9] text-[#003f7d] px-2 py-0.5 rounded font-medium"
                  >
                    <Tag className="h-2.5 w-2.5" />
                    {t}
                  </span>
                ))}
              </div>
            )}

            {/* Footer Metadata */}
            <div className="flex items-center justify-between text-[10px] text-muted-foreground border-t border-black/5 mt-3 pt-2">
              <span className="flex items-center gap-1">
                <User className="h-3 w-3" />
                {note.authorName}
              </span>
              <span className="flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                {new Date(note.createdAt).toLocaleDateString()}
              </span>
            </div>
          </div>
        ))}

        {filteredNotes.length === 0 && (
          <div className="text-center py-10 text-xs text-muted-foreground">
            No notes found. Click "Add Note" to record site specifications or customer requests.
          </div>
        )}
      </div>

      {/* Note Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingNote ? "Edit CRM Note" : "Create Universal Note"}
            </DialogTitle>
            <DialogDescription>
              Attaches to {entityType} (#{entityId}) and syncs with provider field dossiers.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3.5 py-2">
            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Note Title
              </label>
              <Input
                placeholder="e.g. Electrical Outlet Placement"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Content & Field Instructions
              </label>
              <Textarea
                placeholder="Enter detailed measurements, customer preferences, or site warnings..."
                rows={4}
                value={formContent}
                onChange={(e) => setFormContent(e.target.value)}
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Tags (Comma separated)
              </label>
              <Input
                placeholder="e.g. electrical, client-request, safety"
                value={formTags}
                onChange={(e) => setFormTags(e.target.value)}
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="pin-note"
                checked={formPinned}
                onChange={(e) => setFormPinned(e.target.checked)}
                className="h-4 w-4 rounded border-[#969FAB] text-[#003f7d] focus:ring-[#003f7d]"
              />
              <label
                htmlFor="pin-note"
                className="text-xs font-medium text-foreground cursor-pointer flex items-center gap-1.5"
              >
                <Pin className="h-3.5 w-3.5 text-amber-600" />
                Pin to top of feed
              </label>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="brand" onClick={handleSaveNote}>
              Save Note
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
