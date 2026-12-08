export type NotesEntityType =
  | "DesignProject"
  | "Customer"
  | "Job"
  | "Estimate"
  | "Contractor"
  | "Vendor"
  | "Room";

export interface NoteAttachment {
  url: string;
  filename: string;
  fileType: string;
  sizeBytes: number;
}

export interface CrmNote {
  id: string;
  providerId?: string;
  entityType: NotesEntityType;
  entityId: string;
  title: string;
  content: string;
  tags: string[];
  isPinned: boolean;
  color?: string | null;
  attachments?: NoteAttachment[];
  authorId?: string;
  authorName: string;
  isDeleted?: boolean;
  createdAt: string;
  updatedAt: string;
}
