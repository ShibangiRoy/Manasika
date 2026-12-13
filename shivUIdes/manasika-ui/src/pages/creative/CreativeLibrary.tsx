import { useEffect, useState } from "react";
import { Icon } from "../../components/Icon";
import { Kicker } from "../../components/ui";
import { type CreativeUpload, type CreativeUploadMedium } from "../../services/creativeMediaApi";

export function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function CreativeLibrary({ medium, items, available, uploading, error, onUpload, onRename, onDelete, onDownload }: {
  medium: CreativeUploadMedium;
  items: CreativeUpload[];
  available: boolean;
  uploading: boolean;
  error: string;
  onUpload: (file: File) => void;
  onRename: (item: CreativeUpload, name: string) => void;
  onDelete: (item: CreativeUpload) => void;
  onDownload: (item: CreativeUpload) => void;
}) {
  const labels = { image: "My Art files", music: "My Music files", story: "My Story files" };
  const accepts = { image: "image/png,image/jpeg,image/webp,image/gif", music: ".txt,.mp3,.wav,.m4a,.aac,.flac,.ogg,.opus,.webm", story: ".txt,.md,.pdf,.docx,.rtf" };
  return <section className="creative-library" aria-label={labels[medium]}>
    <div className="creative-library-head"><div><Kicker>PRIVATE FILE LIBRARY</Kicker><h2>{labels[medium]}</h2><p>Files saved to your private browser-account archive · up to 25 MB each</p></div><label className={`upload-btn ${!available || uploading ? "disabled" : ""}`}><input type="file" accept={accepts[medium]} disabled={!available || uploading} onChange={(event) => { const file=event.target.files?.[0]; if(file) onUpload(file); event.currentTarget.value=""; }}/><Icon name="plus"/>{uploading ? "Saving file…" : "Add file"}</label></div>
    {error && <p className="creative-library-status" role="alert">{error}</p>}
    {!available && !error && <p className="creative-library-status" role="status">Connecting to your private file archive…</p>}
    {items.length ? <div className="creative-file-list">{items.map((item) => <CreativeFileRow key={item.id} item={item} onRename={onRename} onDelete={onDelete} onDownload={onDownload}/>)}</div> : <div className="creative-library-empty"><Icon name={medium === "image" ? "palette" : medium === "music" ? "play" : "journal"}/><p>Your saved files will appear here. Add a file to start your library.</p></div>}
  </section>;
}

export function CreativeFileRow({ item, onRename, onDelete, onDownload }: { item: CreativeUpload; onRename: (item: CreativeUpload, name: string) => void; onDelete: (item: CreativeUpload) => void; onDownload: (item: CreativeUpload) => void }) {
  const [name, setName] = useState(item.displayName);
  const [editing, setEditing] = useState(false);
  useEffect(() => setName(item.displayName), [item.displayName]);
  return <article className="creative-file-row"><span className="creative-file-icon"><Icon name={item.medium === "image" ? "palette" : item.medium === "music" ? "play" : "journal"}/></span><div className="creative-file-details">{editing ? <input aria-label={`Rename ${item.displayName}`} maxLength={120} value={name} onChange={(event) => setName(event.target.value)} onKeyDown={(event) => { if(event.key === "Enter" && name.trim()){ onRename(item,name.trim()); setEditing(false); } if(event.key === "Escape"){ setName(item.displayName); setEditing(false); } }}/> : <strong>{item.displayName}</strong>}<small>{item.originalName} · {formatFileSize(item.sizeBytes)} · {new Date(item.createdAt).toLocaleDateString()}</small></div><div className="creative-file-actions">{editing ? <><button type="button" onClick={() => { if(name.trim()) onRename(item,name.trim()); setEditing(false); }}>Save name</button><button type="button" onClick={() => { setName(item.displayName); setEditing(false); }}>Cancel</button></> : <button type="button" onClick={() => setEditing(true)}><Icon name="edit"/> Rename</button>}<button type="button" onClick={() => onDownload(item)}><Icon name="arrow"/> Download</button><button type="button" onClick={() => onDelete(item)} aria-label={`Remove ${item.displayName}`}><Icon name="trash"/> Remove</button></div></article>;
}
