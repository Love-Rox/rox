/**
 * Note attachments hook.
 *
 * Manages image attachments for the note composer: newly selected local files
 * and files picked from the drive, limited to 4 attachments in total.
 *
 * @module hooks/useNoteAttachments
 */

import { useState } from "react";
import type { DriveFile } from "../lib/api/drive";

/**
 * Hook to manage note composer attachments.
 *
 * @returns Attachment state, setters, and handlers for file input, drop, and drive picker
 *
 * @example
 * ```tsx
 * const { files, driveFiles, totalFileCount, handleFileSelect } = useNoteAttachments();
 * ```
 */
export function useNoteAttachments() {
  const [files, setFiles] = useState<File[]>([]);
  const [driveFiles, setDriveFiles] = useState<DriveFile[]>([]);

  // Total file count (new uploads + drive files)
  const totalFileCount = files.length + driveFiles.length;

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);
    // Limit to 4 files total (including drive files)
    const remainingSlots = 4 - totalFileCount;
    setFiles((prev) => [...prev, ...selectedFiles.slice(0, remainingSlots)]);
  };

  const removeDriveFile = (fileId: string) => {
    setDriveFiles((prev) => prev.filter((f) => f.id !== fileId));
  };

  const handleDriveFilesSelect = (selectedFiles: DriveFile[]) => {
    setDriveFiles((prev) => {
      // Combine and limit to remaining slots
      const remainingSlots = 4 - files.length;
      return [...prev, ...selectedFiles].slice(0, remainingSlots);
    });
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const droppedFiles = Array.from(e.dataTransfer.files).filter((file) =>
      file.type.startsWith("image/"),
    );

    if (droppedFiles.length > 0) {
      const remainingSlots = 4 - totalFileCount;
      setFiles((prev) => [...prev, ...droppedFiles.slice(0, remainingSlots)]);
    }
  };

  return {
    files,
    setFiles,
    driveFiles,
    setDriveFiles,
    totalFileCount,
    handleFileSelect,
    removeFile,
    removeDriveFile,
    handleDriveFilesSelect,
    handleDragOver,
    handleDrop,
  };
}
