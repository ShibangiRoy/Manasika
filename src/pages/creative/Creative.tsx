import { useEffect, useRef, useState } from "react";
import { useFeedback } from "../../components/Feedback";
import { Icon } from "../../components/Icon";
import { Button, EmptyState, Kicker, PageHeader } from "../../components/ui";
import { type CreativeMedium, surprisePrompt } from "../../data/creativePrompts";
import { useResource } from "../../lib/useResource";
import {
  type CreativeMediaItem, type CreativeUpload, type CreativeUploadMedium, deleteCreativeMedia,
  generateCreativeImage, generateCreativeText as requestCreativeText, getCreativeMediaStatus,
  getCreativeTrainingConsent, listCreativeMedia, loadCreativeMediaBlob, loadCreativeMediaObjectUrl,
  saveCreativeInput, setCreativeTrainingConsent,
} from "../../services/creativeMediaApi";
import { ArchivedImage } from "./ArchivedImage";
import { BriefField, GeneratedText, StudioConnection, briefProblem } from "./CreativeParts";
import { CreativeLibrary } from "./CreativeLibrary";
import { addToLibraryFile, deleteLibraryFile, downloadLibraryFile, libraryIsPermanent, listLibrary, renameLibraryFile } from "../../services/creativeLibrary";
import { useAuth } from "../../lib/auth";
import { VoiceRecorder } from "./VoiceRecorder";

const tabs: { id: CreativeMedium; label: string; icon: "palette" | "play" | "journal" }[] = [
  { id: "image", label: "My Art", icon: "palette" },
  { id: "music", label: "My Music", icon: "play" },
  { id: "story", label: "My Stories", icon: "journal" },
];

function safeFileName(name: string) {
  return name.replace(/[\\/:*?"<>|]/g, "-").replace(/\s+/g, " ").trim().slice(0, 80) || "Untitled";
}

function titleFrom(text: string, fallback: string) {
  const line = text.replace(/\r/g, "").split("\n").map((value) => value.replace(/[#*_=`]/g, "").replace(/^title:\s*/i, "").trim()).find(Boolean);
  return safeFileName(line && line.length <= 60 ? line.replace(/^["“]|["”]$/g, "") : fallback);
}

export function Creative() {
  const { toast, confirm } = useFeedback();
  const [tab, setTab] = useState<CreativeMedium>("image");

  // Each part of the page loads independently, so one slow or failing request never blocks the rest.
  const status = useResource(() => getCreativeMediaStatus());
  const media = useResource(() => listCreativeMedia());
  const imageUploads = useResource(() => listLibrary("image"));
  const musicUploads = useResource(() => listLibrary("music"));
  const storyUploads = useResource(() => listLibrary("story"));
  const uploads = { image: imageUploads, music: musicUploads, story: storyUploads };
  const consent = useResource(() => getCreativeTrainingConsent());

  // Signing in or out switches archives: reload what belongs to the current person.
  const account = useAuth();
  const accountKey = account.status === "signed-in" ? account.user.uid : account.status;
  const [permanent, setPermanent] = useState(false);
  const firstAccountKey = useRef(accountKey);
  useEffect(() => {
    void libraryIsPermanent().then(setPermanent);
    if (firstAccountKey.current === accountKey) return;
    firstAccountKey.current = accountKey;
    media.reload(); imageUploads.reload(); musicUploads.reload(); storyUploads.reload();
  }, [accountKey]); // reload only when the account changes

  const imageReady = !!status.data?.providerConfigured;
  const textReady = !!status.data?.textGenerationConfigured;
  const statusSettled = !status.loading && !status.error;

  // ---------- Library ----------
  const [uploading, setUploading] = useState<CreativeUploadMedium | null>(null);
  const addToLibrary = async (medium: CreativeUploadMedium, file: File, successMessage?: string) => {
    setUploading(medium);
    try {
      const item = await addToLibraryFile(medium, file);
      uploads[medium].setData((items) => [item, ...(items ?? []).filter((file) => file.id !== item.id)]);
      toast({ message: successMessage ?? `“${item.displayName}” added to your library.` });
      return true;
    } catch (error) {
      toast({ tone: "error", message: error instanceof Error ? error.message : "This file couldn’t be saved. Please try again." });
      return false;
    } finally {
      setUploading(null);
    }
  };
  const renameFile = async (item: CreativeUpload, name: string) => {
    try {
      const updated = await renameLibraryFile(item, name);
      uploads[item.medium].setData((items) => items?.map((file) => (file.id === item.id ? updated : file)));
      toast({ message: "Renamed." });
    } catch (error) { toast({ tone: "error", message: error instanceof Error ? error.message : "This file couldn’t be renamed." }); }
  };
  const removeFile = async (item: CreativeUpload) => {
    const ok = await confirm({ title: "Remove this file?", message: `“${item.displayName}” will be permanently removed from your library.`, confirmLabel: "Remove", danger: true });
    if (!ok) return;
    try {
      await deleteLibraryFile(item);
      uploads[item.medium].setData((items) => items?.filter((file) => file.id !== item.id));
      toast({ message: `Removed “${item.displayName}”.` });
    } catch (error) { toast({ tone: "error", message: error instanceof Error ? error.message : "This file couldn’t be removed." }); }
  };
  const downloadFile = async (item: CreativeUpload) => {
    try {
      const blob = await downloadLibraryFile(item);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = item.originalName;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
    } catch (error) { toast({ tone: "error", message: error instanceof Error ? error.message : "This file couldn’t be downloaded." }); }
  };
  const saveText = async (medium: "music" | "story", title: string, text: string, brief: string) => {
    const file = new File([text], `${safeFileName(title)}.txt`, { type: "text/plain" });
    void saveCreativeInput(medium, brief || title, text).catch(() => {});
    await addToLibrary(medium, file, `“${safeFileName(title)}” saved to your library.`);
  };

  // ---------- Art ----------
  const [artBrief, setArtBrief] = useState(() => surprisePrompt("image"));
  const [painting, setPainting] = useState(false);
  const artProblem = briefProblem("image", artBrief);
  const paint = async () => {
    if (painting || artProblem || !imageReady) return;
    setPainting(true);
    try {
      const item = await generateCreativeImage(artBrief.trim());
      media.setData((items) => [item, ...(items ?? []).filter((existing) => existing.id !== item.id)]);
      if (permanent) {
        // Keep a permanent copy in Your art files; the gallery itself expires after 30 days.
        const blob = await loadCreativeMediaBlob(item.url);
        const extension = blob.type === "image/png" ? "png" : blob.type === "image/webp" ? "webp" : "jpg";
        const file = new File([blob], `${safeFileName(titleFrom(item.prompt, "Manasika artwork"))}.${extension}`, { type: blob.type || "image/jpeg" });
        await addToLibrary("image", file, "Your artwork is ready, and a permanent copy is in Your art files.");
      } else {
        toast({ message: "Your artwork is ready — it’s at the top of your gallery." });
      }
    } catch (error) {
      toast({ tone: "error", message: error instanceof Error ? error.message : "The image couldn’t be created. Please try again." });
    } finally {
      setPainting(false);
    }
  };
  const removeArtwork = async (item: CreativeMediaItem) => {
    const ok = await confirm({ title: "Remove this artwork?", message: "It will be permanently removed from your gallery.", confirmLabel: "Remove", danger: true });
    if (!ok) return;
    try {
      await deleteCreativeMedia(item.id);
      media.setData((items) => items?.filter((existing) => existing.id !== item.id));
      toast({ message: "Artwork removed." });
    } catch (error) { toast({ tone: "error", message: error instanceof Error ? error.message : "This artwork couldn’t be removed." }); }
  };
  const downloadArtwork = async (item: CreativeMediaItem) => {
    try {
      const url = await loadCreativeMediaObjectUrl(item.url);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${titleFrom(item.prompt, "Manasika artwork")}.jpg`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
    } catch { toast({ tone: "error", message: "This artwork couldn’t be downloaded." }); }
  };

  // ---------- Writing (lyrics and stories) ----------
  const [musicBrief, setMusicBrief] = useState("");
  const [storyBrief, setStoryBrief] = useState("");
  const [lyrics, setLyrics] = useState("");
  const [generatedStory, setGeneratedStory] = useState("");
  const [writing, setWriting] = useState<"music" | "story" | null>(null);
  const write = async (medium: "music" | "story") => {
    const brief = (medium === "music" ? musicBrief : storyBrief).trim();
    if (writing || briefProblem(medium, brief) || !textReady) return;
    setWriting(medium);
    try {
      const result = await requestCreativeText(medium, brief);
      if (medium === "music") setLyrics(result.content);
      else setGeneratedStory(result.content);
    } catch (error) {
      toast({ tone: "error", message: error instanceof Error ? error.message : "That couldn’t be written right now. Please try again." });
    } finally {
      setWriting(null);
    }
  };

  // ---------- Story draft ----------
  const [storyTitle, setStoryTitle] = useState("");
  const [draft, setDraft] = useState("");
  const [savingDraft, setSavingDraft] = useState(false);
  const words = draft.split(/\s+/).filter(Boolean).length;
  const insertStory = () => {
    setDraft((current) => (current.trim() ? `${current.trimEnd()}\n\n${generatedStory.trim()}` : generatedStory.trim()));
    if (!storyTitle.trim()) setStoryTitle(titleFrom(generatedStory, ""));
    toast({ message: "Added to your story draft." });
  };
  const replaceStory = async () => {
    if (draft.trim()) {
      const ok = await confirm({ title: "Replace your draft?", message: "Your current story draft will be replaced with the AI story. This can’t be undone.", confirmLabel: "Replace draft", danger: true });
      if (!ok) return;
    }
    setDraft(generatedStory.trim());
    setStoryTitle(titleFrom(generatedStory, storyTitle));
    toast({ message: "Your draft now contains the AI story." });
  };

  // ---------- Sharing consent ----------
  const [consentSaving, setConsentSaving] = useState(false);
  const toggleConsent = async (enabled: boolean) => {
    setConsentSaving(true);
    try {
      await setCreativeTrainingConsent(enabled);
      consent.setData({ enabled });
      toast({ tone: "info", message: enabled ? "Sharing is on. Your new creations can inspire others (without personal details)." : "Sharing is off. Your shared examples were removed." });
    } catch (error) {
      toast({ tone: "error", message: error instanceof Error ? error.message : "Your sharing preference couldn’t be saved." });
    } finally {
      setConsentSaving(false);
    }
  };

  const library = (medium: CreativeUploadMedium) => (
    <CreativeLibrary
      permanent={permanent}
      medium={medium}
      items={uploads[medium].data ?? []}
      loading={uploads[medium].loading}
      slow={uploads[medium].slow}
      error={uploads[medium].error}
      onRetry={uploads[medium].reload}
      uploading={uploading === medium}
      onUpload={(file) => void addToLibrary(medium, file)}
      onRename={(item, name) => void renameFile(item, name)}
      onDelete={(item) => void removeFile(item)}
      onDownload={(item) => void downloadFile(item)}
    />
  );

  return (
    <div className="page creative-page">
      <PageHeader
        eyebrow="Create without performing"
        title="My Creative Space"
        text="Paint, write and hum something just for you. Your creations stay in your private library."
        action={<span className="privacy-pill"><Icon name="lock" /> Private to you</span>}
      />

      <StudioConnection loading={status.loading} slow={status.slow} error={status.error} onRetry={status.reload} />

      <div className="creative-tabs" role="tablist" aria-label="Creative studios">
        {tabs.map((item) => (
          <button key={item.id} type="button" role="tab" id={`creative-tab-${item.id}`} aria-selected={tab === item.id} aria-controls={`creative-panel-${item.id}`} className={tab === item.id ? "active" : ""} onClick={() => setTab(item.id)}>
            <Icon name={item.icon} /><span>{item.label}</span>
          </button>
        ))}
      </div>

      {tab === "image" && (
        <div role="tabpanel" id="creative-panel-image" aria-labelledby="creative-tab-image" className="creative-panel">
          <div className="studio">
            <section className="studio-main">
              <BriefField medium="image" label="Describe the artwork you’d like" hint="Mention a subject, a mood and a style — e.g. watercolor, pastel, cinematic." value={artBrief} onChange={setArtBrief} placeholder="A calm lake at sunrise with soft mist, watercolor style" />
              <div className="studio-actions">
                <Button onClick={() => void paint()} disabled={painting || !!artProblem || !imageReady} icon="spark">{painting ? "Painting your image…" : "Create artwork"}</Button>
                <small className="studio-hint">{artProblem || (!imageReady && statusSettled ? "Image creation isn’t available right now." : "Takes about 10–20 seconds.")}</small>
              </div>
            </section>
            <aside className="studio-side">
              <Kicker>Tips</Kicker>
              <ul className="studio-tips">
                <li>Start with what you see, then add a feeling: “quiet”, “hopeful”, “cozy”.</li>
                <li>Name a style: watercolor, gouache, ink and wash, storybook.</li>
                <li>Keep it about places, objects and moods — not real people.</li>
              </ul>
            </aside>
          </div>

          <section className="creative-gallery" aria-labelledby="creative-gallery-title">
            <div className="creative-gallery-head">
              <div>
                <Kicker>Your gallery</Kicker>
                <h2 id="creative-gallery-title">Artwork you’ve created</h2>
              </div>
              {status.data && <small>Kept for {status.data.archiveDays} days · up to {status.data.generationLimitPerHour} new pieces an hour</small>}
            </div>
            {media.error ? (
              <div className="studio-connection studio-connection-error" role="alert"><span>Your gallery couldn’t load.</span><Button variant="secondary" onClick={media.reload}>Try again</Button></div>
            ) : media.loading && !painting ? (
              <div className="creative-gallery-grid" aria-busy="true">{[0, 1, 2].map((index) => <div key={index} className="creative-media-card skeleton-card"><span className="skeleton-block" style={{ aspectRatio: "1" }} /></div>)}</div>
            ) : (media.data?.length || painting) ? (
              <div className="creative-gallery-grid">
                {painting && (
                  <article className="creative-media-card is-painting" aria-busy="true">
                    <div className="painting-canvas"><span /><p>Painting “{artBrief.trim().slice(0, 60)}{artBrief.trim().length > 60 ? "…" : ""}”</p></div>
                  </article>
                )}
                {media.data?.map((item) => (
                  <article className="creative-media-card" key={item.id}>
                    <ArchivedImage path={item.url} alt={`Artwork: ${item.prompt.slice(0, 120)}`} />
                    <div className="creative-media-meta">
                      <p>{item.prompt}</p>
                      <small>{new Date(item.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })}</small>
                      <div className="creative-media-actions">
                        <button type="button" onClick={() => void downloadArtwork(item)}><Icon name="arrow" size={15} /> Download</button>
                        <button type="button" onClick={() => setArtBrief(item.prompt)}><Icon name="edit" size={15} /> Reuse brief</button>
                        <button type="button" onClick={() => void removeArtwork(item)} aria-label="Remove artwork"><Icon name="trash" size={15} /> Remove</button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState icon="palette" title="Your gallery is waiting" text="Describe something you’d like to see and press Create artwork." />
            )}
          </section>
          {library("image")}
        </div>
      )}

      {tab === "music" && (
        <div role="tabpanel" id="creative-panel-music" aria-labelledby="creative-tab-music" className="creative-panel">
          <div className="studio">
            <section className="studio-main">
              <BriefField medium="music" label="What should the song be about?" hint="A moment, a feeling or a person. You’ll get original lyrics with verses and a chorus." value={musicBrief} onChange={setMusicBrief} placeholder="A hopeful song about walking home after my last exam" />
              <div className="studio-actions">
                <Button onClick={() => void write("music")} disabled={writing !== null || !!briefProblem("music", musicBrief) || !textReady} icon="spark">{writing === "music" ? "Writing lyrics…" : "Write lyrics"}</Button>
                <small className="studio-hint">{briefProblem("music", musicBrief) || (!textReady && statusSettled ? "Lyrics writing isn’t available right now." : "")}</small>
              </div>
              <GeneratedText
                title="Your lyrics"
                text={lyrics}
                generating={writing === "music"}
                generatingLabel="Finding the words and the rhythm…"
                preserveLines
                onSave={() => saveText("music", titleFrom(lyrics, "Lyrics"), lyrics, musicBrief)}
                onRegenerate={() => void write("music")}
              />
            </section>
            <aside className="studio-side">
              <Kicker>Voice memo</Kicker>
              <VoiceRecorder saving={uploading === "music"} onSave={(file) => addToLibrary("music", file, "Recording saved to your library.")} />
            </aside>
          </div>
          {library("music")}
        </div>
      )}

      {tab === "story" && (
        <div role="tabpanel" id="creative-panel-story" aria-labelledby="creative-tab-story" className="creative-panel">
          <div className="studio studio-story">
            <section className="studio-main story-editor">
              <label className="visually-hidden" htmlFor="story-title">Story title</label>
              <input id="story-title" className="story-title" value={storyTitle} onChange={(event) => setStoryTitle(event.target.value)} placeholder="Untitled story" />
              <label className="visually-hidden" htmlFor="story-draft">Your story</label>
              <textarea id="story-draft" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Begin with a moment you remember clearly…" />
              <div className="story-editor-foot">
                <span>{words.toLocaleString()} {words === 1 ? "word" : "words"}</span>
                <Button disabled={!draft.trim() || savingDraft} onClick={async () => {
                  setSavingDraft(true);
                  try { await saveText("story", storyTitle || "Untitled story", draft, storyBrief); } finally { setSavingDraft(false); }
                }}>{savingDraft ? "Saving…" : "Save story"}</Button>
              </div>
            </section>
            <aside className="studio-side">
              <BriefField medium="story" label="Need a spark? Describe a story" hint="The AI writes a short story you can insert into your draft." value={storyBrief} onChange={setStoryBrief} placeholder="Two strangers keep leaving notes in the same library book" />
              <div className="studio-actions">
                <Button onClick={() => void write("story")} disabled={writing !== null || !!briefProblem("story", storyBrief) || !textReady} icon="spark">{writing === "story" ? "Writing your story…" : "Write a story"}</Button>
                <small className="studio-hint">{briefProblem("story", storyBrief) || (!textReady && statusSettled ? "Story writing isn’t available right now." : "")}</small>
              </div>
              <GeneratedText
                title="AI story"
                text={generatedStory}
                generating={writing === "story"}
                generatingLabel="Imagining characters and a turning point…"
                onSave={() => saveText("story", titleFrom(generatedStory, "AI story"), generatedStory, storyBrief)}
                onRegenerate={() => void write("story")}
              >
                <Button variant="secondary" onClick={insertStory}>Insert into my story</Button>
                <Button variant="secondary" onClick={() => void replaceStory()}>Replace my draft</Button>
              </GeneratedText>
            </aside>
          </div>
          {library("story")}
        </div>
      )}

      <section className="creative-sharing">
        <label className="creative-sharing-toggle">
          <input type="checkbox" role="switch" checked={!!consent.data?.enabled} disabled={consentSaving || consent.loading || !!consent.error} onChange={(event) => void toggleConsent(event.target.checked)} />
          <span>
            <strong>Inspire other students (optional)</strong>
            <small>When on, your saved and generated creations can loosely inspire other people’s generations. Personal details like emails, phone numbers and links are removed. Turning it off deletes what you’ve shared.</small>
          </span>
        </label>
      </section>
    </div>
  );
}
