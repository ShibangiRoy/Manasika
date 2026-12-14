import { useEffect, useState } from "react";
import { Icon } from "../../components/Icon";
import { Button, EmptyState, Kicker } from "../../components/ui";
import { type CreativeUpload, type CreativeUploadMedium } from "../../services/creativeMediaApi";

export function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const labels = { image: "Your art files", music: "Your music files", story: "Your story files" };
const accepts = { image: "image/png,image/jpeg,image/webp,image/gif", music: ".txt,.mp3,.wav,.m4a,.aac,.flac,.ogg,.opus,.webm", story: ".txt,.md,.pdf,.docx,.rtf" };
const icons = { image: "palette", music: "play", story: "journal" } as const;
const emptyText = {
  image: "Upload your own drawings or photos of your art (PNG, JPEG, WebP or GIF).",
  music: "Save lyrics, voice memos or audio files (MP3, WAV, M4A and more).",
  story: "Save your stories, or upload TXT, Markdown, PDF, DOCX or RTF files.",
};

export function CreativeLibrary({ permanent = false, medium, items, loading, slow, error, onRetry, uploading, onUpload, onRename, onDelete, onDownload }: {
  permanent?: boolean;
  medium: CreativeUploadMedium;
  items: CreativeUpload[];
  loading: boolean;
  slow: boolean;
  error: string;
  onRetry: () => void;
  uploading: boolean;
  onUpload: (file: File) => void;
  onRename: (item: CreativeUpload, name: string) => void;
  onDelete: (item: CreativeUpload) => void;
  onDownload: (item: CreativeUpload) => void;
}) {
  const unavailable = loading || !!error;
  return (
    <section className="creative-library" aria-label={labels[medium]}>
      <div className="creative-library-head">
        <div>
          <Kicker>Private library</Kicker>
          <h2>{labels[medium]}</h2>
          <p>{permanent ? "Kept permanently in your account · only you can see these · up to 25 MB per file" : "Only you can see these · up to 25 MB per file"}</p>
        </div>
        <label className={`upload-btn ${unavailable || uploading ? "disabled" : ""}`}>
          <input type="file" accept={accepts[medium]} disabled={unavailable || uploading} onChange={(event) => { const file = event.target.files?.[0]; if (file) onUpload(file); event.currentTarget.value = ""; }} />
          <Icon name="plus" />{uploading ? "Saving…" : "Upload a file"}
        </label>
      </div>
      {error ? (
        <div className="studio-connection studio-connection-error" role="alert"><span>Your library couldn’t load.</span><Button variant="secondary" onClick={onRetry}>Try again</Button></div>
      ) : loading ? (
        <div className="creative-file-list" aria-busy="true">
          {slow && <p className="creative-library-status" role="status">Waking up your library…</p>}
          {[0, 1].map((index) => <div key={index} className="creative-file-row skeleton-row"><span className="skeleton-line" style={{ width: "60%" }} /></div>)}
        </div>
      ) : items.length ? (
        <div className="creative-file-list">{items.map((item) => <CreativeFileRow key={item.id} item={item} onRename={onRename} onDelete={onDelete} onDownload={onDownload} />)}</div>
      ) : (
        <EmptyState icon={icons[medium]} title="Nothing saved yet" text={emptyText[medium]} />
      )}
    </section>
  );
}

export function CreativeFileRow({ item, onRename, onDelete, onDownload }: { item: CreativeUpload; onRename: (item: CreativeUpload, name: string) => void; onDelete: (item: CreativeUpload) => void; onDownload: (item: CreativeUpload) => void }) {
  const [name, setName] = useState(item.displayName);
  const [editing, setEditing] = useState(false);
  useEffect(() => setName(item.displayName), [item.displayName]);
  const commit = () => { if (name.trim() && name.trim() !== item.displayName) onRename(item, name.trim()); setEditing(false); };
  const cancel = () => { setName(item.displayName); setEditing(false); };
  return (
    <article className="creative-file-row">
      <span className="creative-file-icon"><Icon name={icons[item.medium]} /></span>
      <div className="creative-file-details">
        {editing
          ? <input aria-label={`Rename ${item.displayName}`} maxLength={120} value={name} autoFocus onChange={(event) => setName(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") commit(); if (event.key === "Escape") cancel(); }} />
          : <strong>{item.displayName}</strong>}
        <small>{item.originalName} · {formatFileSize(item.sizeBytes)} · {new Date(item.createdAt).toLocaleDateString()}</small>
      </div>
      <div className="creative-file-actions">
        {editing
          ? <><button type="button" onClick={commit}>Save name</button><button type="button" onClick={cancel}>Cancel</button></>
          : <button type="button" onClick={() => setEditing(true)}><Icon name="edit" /> Rename</button>}
        <button type="button" onClick={() => onDownload(item)}><Icon name="arrow" /> Download</button>
        <button type="button" onClick={() => onDelete(item)} aria-label={`Remove ${item.displayName}`}><Icon name="trash" /> Remove</button>
      </div>
    </article>
  );
}
