import { useEffect, useState } from "react";
import { Icon } from "../../components/Icon";
import { Button, Kicker, PageHeader } from "../../components/ui";
import { getCreativePrompt, saveCreativeOutput } from "../../services/creativeDataset";
import { type CreativeMediaItem, type CreativeUpload, type CreativeUploadMedium, deleteCreativeFile, deleteCreativeMedia, downloadCreativeFile, generateCreativeImage, generateCreativeText as requestCreativeText, getCreativeMediaStatus, getCreativeTrainingConsent, listCreativeMedia, listCreativeUploads, renameCreativeFile, saveCreativeInput, saveTrainingArtwork, setCreativeTrainingConsent, startCreativeSession, uploadCreativeFile } from "../../services/creativeMediaApi";
import { useFeedback } from "../../components/Feedback";
import { ArchivedImage } from "./ArchivedImage";
import { CreativeLibrary } from "./CreativeLibrary";

export function Creative() {
  const { toast, confirm } = useFeedback();
  const [tab, setTab] = useState("My Art");
  const [story, setStory] = useState("");
  const [storyTitle, setStoryTitle] = useState("");
  const [generatedLyrics, setGeneratedLyrics] = useState("");
  const [generatedStory, setGeneratedStory] = useState("");
  const [textGenerating, setTextGenerating] = useState<"music" | "story" | null>(null);
  const [textGenerationStatus, setTextGenerationStatus] = useState<"checking" | "ready" | "missing-key" | "offline">("checking");
  const [textGenerationError, setTextGenerationError] = useState("");
  const [saved, setSaved] = useState(false);
  const artPrompts = [
    "If today had a colour and shape, what would it be?",
    "Draw a small place where you would feel safe to rest.",
    "Turn one feeling from today into a landscape.",
    "Make an abstract picture of a fresh start.",
    "Imagine a tiny garden that grows around something you love.",
  ];
  const [artPromptIndex, setArtPromptIndex] = useState(0);
  const [artPrompt, setArtPrompt] = useState(artPrompts[0]);
  const [musicPrompt, setMusicPrompt] = useState("");
  const [musicNote, setMusicNote] = useState("");
  const [storyPrompt, setStoryPrompt] = useState("Build a story outline with a driven protagonist, a believable antagonist, a central conflict, and a sequence of plot beats leading to a meaningful resolution.");
  const [artworkFile, setArtworkFile] = useState<File | null>(null);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [mediaItems, setMediaItems] = useState<CreativeMediaItem[]>([]);
  const [uploads, setUploads] = useState<Record<CreativeUploadMedium, CreativeUpload[]>>({ image: [], music: [], story: [] });
  const [uploadingMedium, setUploadingMedium] = useState<CreativeUploadMedium | null>(null);
  const [uploadError, setUploadError] = useState("");
  const [mediaConfigured, setMediaConfigured] = useState(false);
  const [textGenerationConfigured, setTextGenerationConfigured] = useState(false);
  const [mediaAvailable, setMediaAvailable] = useState(false);
  const [mediaArchiveDays, setMediaArchiveDays] = useState(30);
  const [mediaGenerating, setMediaGenerating] = useState(false);
  const [mediaError, setMediaError] = useState("");
  const [trainingConsent, setTrainingConsent] = useState(false);
  const [trainingConsentSaving, setTrainingConsentSaving] = useState(false);
  const [trainingConsentMessage, setTrainingConsentMessage] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      getCreativePrompt("image", 0),
      getCreativePrompt("music", 0),
      getCreativePrompt("story", 0),
    ]).then(([image, music, writing]) => {
      if (!active) return;
      if (image) setArtPrompt(image);
      if (music) {
        setMusicPrompt(music);
        setMusicNote((current) => current || music);
      }
      if (writing) setStoryPrompt(writing);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      await startCreativeSession();
      const [status, items, training, artUploads, musicUploads, storyUploads] = await Promise.all([getCreativeMediaStatus(), listCreativeMedia(), getCreativeTrainingConsent(), listCreativeUploads("image"), listCreativeUploads("music"), listCreativeUploads("story")]);
      if (!active) return;
      setMediaAvailable(true);
      setMediaConfigured(status.providerConfigured);
      setTextGenerationConfigured(status.textGenerationConfigured);
      setTextGenerationStatus(status.textGenerationConfigured ? "ready" : "missing-key");
      setMediaArchiveDays(status.archiveDays);
      setMediaItems(items);
      setUploads({ image: artUploads, music: musicUploads, story: storyUploads });
      setTrainingConsent(training.enabled);
      if (!status.providerConfigured) setMediaError("Image generation needs a server-side provider key.");
    })().catch(() => {
      if (active) {
        setMediaError("The media backend is not connected to this site yet.");
        setTextGenerationStatus("offline");
      }
    });
    return () => { active = false; };
  }, []);

  const createNextArtPrompt = () => {
    const nextIndex = artPromptIndex + 1;
    setArtPromptIndex(nextIndex);
    setSaved(false);
    getCreativePrompt("image", nextIndex).then((prompt) => {
      if (prompt) setArtPrompt(prompt);
      else setArtPrompt(artPrompts[nextIndex % artPrompts.length]);
    });
  };

  const generateMedia = async () => {
    if (!mediaConfigured || mediaGenerating || !artPrompt.trim()) return;
    setMediaGenerating(true);
    setMediaError("");
    try {
      const item = await generateCreativeImage(artPrompt);
      setMediaItems((items) => [item, ...items.filter((existing) => existing.id !== item.id)]);
    } catch (error) {
      setMediaError(error instanceof Error ? error.message : "The image could not be generated. Please try again.");
    } finally {
      setMediaGenerating(false);
    }
  };

  const generateCreativeText = async (medium: "music" | "story") => {
    const prompt = medium === "music" ? (musicNote.trim() || musicPrompt.trim()) : storyPrompt.trim();
    if (!textGenerationConfigured || textGenerating || prompt.length < 3) return;
    setTextGenerating(medium);
    setTextGenerationError("");
    try {
      const result = await requestCreativeText(medium, prompt);
      if (medium === "music") setGeneratedLyrics(result.content);
      else {
        setGeneratedStory(result.content);
        setStory(result.content);
        setSaved(false);
      }
    } catch (error) {
      setTextGenerationError(error instanceof Error ? error.message : "Text generation could not be completed. Please try again.");
    } finally {
      setTextGenerating(null);
    }
  };

  const removeMedia = async (item: CreativeMediaItem) => {
    try {
      await deleteCreativeMedia(item.id);
      setMediaItems((items) => items.filter((existing) => existing.id !== item.id));
    } catch (error) {
      setMediaError(error instanceof Error ? error.message : "This image could not be removed.");
    }
  };

  const saveUploadedFile = async (medium: CreativeUploadMedium, file: File) => {
    setUploadError("");
    if (file.size > 25 * 1024 * 1024) { setUploadError("Files must be 25 MB or smaller."); return; }
    setUploadingMedium(medium);
    try {
      const item = await uploadCreativeFile(medium, file);
      setUploads((current) => ({ ...current, [medium]: [item, ...current[medium]] }));
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "This file could not be saved. Please try again.");
    } finally { setUploadingMedium(null); }
  };

  const renameUploadedFile = async (item: CreativeUpload, name: string) => {
    setUploadError("");
    try {
      const updated = await renameCreativeFile(item.id, name);
      setUploads((current) => ({ ...current, [item.medium]: current[item.medium].map((file) => file.id === item.id ? updated : file) }));
    } catch (error) { setUploadError(error instanceof Error ? error.message : "The file name could not be updated."); }
  };

  const removeUploadedFile = async (item: CreativeUpload) => {
    const ok = await confirm({ title: "Remove this file?", message: `“${item.displayName}” will be permanently removed from your private library.`, confirmLabel: "Remove", danger: true });
    if (!ok) return;
    setUploadError("");
    try {
      await deleteCreativeFile(item.id);
      setUploads((current) => ({ ...current, [item.medium]: current[item.medium].filter((file) => file.id !== item.id) }));
      toast({ message: `Removed “${item.displayName}”.` });
    } catch (error) { toast({ tone: "error", message: error instanceof Error ? error.message : "This file could not be removed." }); }
  };

  const downloadUploadedFile = async (item: CreativeUpload) => {
    setUploadError("");
    try {
      const blob = await downloadCreativeFile(item.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = item.originalName;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
    } catch (error) { setUploadError(error instanceof Error ? error.message : "The file could not be downloaded."); }
  };

  const saveArtwork = async () => {
    const [didSave, didPersist, didTrainArtwork, uploaded] = await Promise.all([
      saveCreativeOutput({
      kind: "image",
      prompt: artPrompt,
      content: "",
      ...(artworkFile ? { file: artworkFile, fileName: artworkFile.name, mimeType: artworkFile.type } : {}),
      }),
      saveCreativeInput("image", artPrompt).then(() => true).catch(() => false),
      trainingConsent && artworkFile ? saveTrainingArtwork(artworkFile, artPrompt).then(() => true).catch(() => false) : Promise.resolve(true),
      artworkFile ? uploadCreativeFile("image", artworkFile).catch(() => null) : Promise.resolve(null),
    ]);
    if (uploaded) setUploads((current) => ({ ...current, image: [uploaded, ...current.image] }));
    if (uploaded) setArtworkFile(null);
    setSaved(didSave);
    if (artworkFile && !uploaded) toast({ tone: "error", message: "Your artwork couldn’t be added to your library. Please try again." });
    else if (artworkFile) toast({ message: didTrainArtwork ? "Artwork saved to your library." : "Artwork saved to your library, but it couldn’t be shared as an example." });
    else if (didPersist || didSave) toast({ tone: "info", message: "Prompt saved. Upload an image or generate one to add artwork to your gallery." });
    else toast({ tone: "error", message: "This prompt couldn’t be saved. Please try again." });
  };

  const updateTrainingConsent = async (enabled: boolean) => {
    setTrainingConsentSaving(true);
    setTrainingConsentMessage("");
    try {
      await setCreativeTrainingConsent(enabled);
      setTrainingConsent(enabled);
      setTrainingConsentMessage(enabled
        ? "Sharing is on. New saved prompts and creations can guide future generations."
        : "Sharing is off. Your contributed examples and stored training images were removed.");
    } catch (error) {
      setTrainingConsentMessage(error instanceof Error ? error.message : "Your sharing preference could not be saved.");
    } finally {
      setTrainingConsentSaving(false);
    }
  };

  const saveMusicNote = async () => {
    if (!musicNote.trim()) return;
    const noteFile = new File([musicNote], "Music note.txt", { type: "text/plain" });
    const [didSave, didPersist, uploadedNote, uploadedAudio] = await Promise.all([
      saveCreativeOutput({
        kind: "music",
        prompt: musicPrompt || musicNote,
        content: musicNote,
        ...(audioFile ? { file: audioFile, fileName: audioFile.name, mimeType: audioFile.type } : {}),
      }),
      saveCreativeInput("music", musicPrompt || musicNote, musicNote).then(() => true).catch(() => false),
      uploadCreativeFile("music", noteFile).catch(() => null),
      audioFile ? uploadCreativeFile("music", audioFile).catch(() => null) : Promise.resolve(null),
    ]);
    const storedFiles = [uploadedNote, uploadedAudio].filter((item): item is CreativeUpload => !!item);
    if (storedFiles.length) setUploads((current) => ({ ...current, music: [...storedFiles, ...current.music] }));
    if (audioFile && uploadedAudio) setAudioFile(null);
    setSaved(didSave);
    if (uploadedNote && (!audioFile || uploadedAudio)) toast({ message: audioFile ? "Music note and audio saved to your library." : "Music note saved to your library." });
    else if (didSave || didPersist) toast({ tone: "error", message: "Saved on this device, but your library couldn’t be updated. Please try again." });
    else toast({ tone: "error", message: "Your music note couldn’t be saved. Please try again." });
  };

  const saveStory = async () => {
    if (!story.trim()) return;
    const filename = `${(storyTitle.trim() || "Untitled story").replace(/[\\/:*?"<>|]/g, "-")}.txt`;
    const storyFile = new File([story], filename, { type: "text/plain" });
    const [didSave, didPersist, uploaded] = await Promise.all([
      saveCreativeOutput({ kind: "story", prompt: storyPrompt, content: story }),
      saveCreativeInput("story", storyPrompt, story).then(() => true).catch(() => false),
      uploadCreativeFile("story", storyFile).catch(() => null),
    ]);
    if (uploaded) setUploads((current) => ({ ...current, story: [uploaded, ...current.story] }));
    setSaved(didSave);
    if (uploaded) setStoryTitle(uploaded.displayName);
    if (uploaded) toast({ message: `“${uploaded.displayName}” saved to your library.` });
    else if (didSave || didPersist) toast({ tone: "error", message: "Saved on this device, but your library couldn’t be updated. Please try again." });
    else toast({ tone: "error", message: "Your story couldn’t be saved. Please try again." });
  };

  return (
    <div className="page">
      <PageHeader
        eyebrow="Create without performing"
        title="My Creative Space"
        text="Make something just for you. Everything here stays in your private collection."
        action={
          <span className="privacy-pill">
            <Icon name="lock" />
            Never shared publicly
          </span>
        }
      />
      <div className="creative-tabs">
        {["My Art", "My Music", "My Stories"].map((t) => (
          <button className={tab === t ? "active" : ""} onClick={() => { setTab(t); setSaved(false); }} key={t}>
            {t === "My Art" ? (
              <Icon name="palette" />
            ) : t === "My Music" ? (
              <Icon name="play" />
            ) : (
              <Icon name="journal" />
            )}
            <span>{t}</span>
          </button>
        ))}
      </div>
      <div className="creative-training-optin">
        <label>
          <input type="checkbox" checked={trainingConsent} disabled={trainingConsentSaving || !mediaAvailable}
            onChange={(event) => void updateTrainingConsent(event.target.checked)} />
          <span><strong>Help improve future creations</strong><small>Optional: saved prompts and notes, generated lyrics, stories and images, and artwork you save can guide future generations for everyone. Turn this off to remove your contributions. Avoid personal details.</small></span>
        </label>
        {trainingConsentMessage && <p role="status">{trainingConsentMessage}</p>}
      </div>
      {tab === "My Art" && (
        <>
        <div className="creative-layout">
          <section className="creation-card">
            <div className="canvas">
              <div className="canvas-art">
                <span />
                <i />
                <b />
              </div>
              <p>Your private canvas</p>
            </div>
            <div className="creation-actions">
              <label className="upload-btn">
                <input type="file" accept="image/*" onChange={(event) => setArtworkFile(event.target.files?.[0] ?? null)} />
                <Icon name="plus" /> Upload artwork
              </label>
              <Button onClick={saveArtwork}>Save to gallery</Button>
            </div>
            {saved && (
              <span className="saved">
                <Icon name="check" /> Saved to your private gallery
              </span>
            )}
          </section>
          <aside className="creative-prompt">
            <Icon name="spark" />
            <small>CREATIVE PROMPT</small>
            <h2>Your next creation</h2>
            <label className="creative-prompt-field">
              <span>Use or edit this prompt</span>
              <textarea
                aria-label="Creative prompt for your next artwork"
                value={artPrompt}
                onChange={(event) => { setArtPrompt(event.target.value); setSaved(false); }}
                rows={4}
              />
            </label>
            <p>
              It can be messy, unfinished, abstract, or quiet. Prompts are sent to the image service; generated images are kept in a temporary private archive for up to {mediaArchiveDays} days. On Render Free, the archive may clear when the service sleeps, restarts, or redeploys.
            </p>
            <Button
              variant="secondary"
              onClick={createNextArtPrompt}
            >
              New prompt
            </Button>
            <Button onClick={generateMedia} disabled={!mediaAvailable || !mediaConfigured || mediaGenerating} icon="spark">
              {mediaGenerating ? "Creating your image…" : "Generate AI image"}
            </Button>
            {mediaError && <p className="creative-media-status" role="status">{mediaError}</p>}
          </aside>
        </div>
        <section className="creative-media-section" aria-labelledby="creative-media-title">
          <div className="creative-media-heading">
            <div>
              <Kicker>AI MEDIA GENERATION</Kicker>
              <h2 id="creative-media-title">Your saved creations</h2>
              <p>Private to this browser account · temporary archive up to {mediaArchiveDays} days</p>
            </div>
            {mediaGenerating && <span className="creative-media-status" role="status">Creating a refined image from your prompt…</span>}
          </div>
          {mediaItems.length ? (
            <div className="creative-media-grid">
              {mediaItems.map((item) => (
                <article className="creative-media-card" key={item.id}>
                  <ArchivedImage path={item.url} alt={`Generated artwork: ${item.prompt.slice(0, 120)}`} />
                  <div>
                    <small>{new Date(item.createdAt).toLocaleString()} · {item.model}</small>
                    <p>{item.prompt}</p>
                    <button type="button" onClick={() => removeMedia(item)} aria-label="Delete saved image"><Icon name="trash" /> Remove</button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="creative-media-empty"><Icon name="spark" /><p>Generated images will appear here after your first creation.</p></div>
          )}
        </section>
        <CreativeLibrary medium="image" items={uploads.image} available={mediaAvailable} uploading={uploadingMedium === "image"} error={uploadError} onUpload={(file) => void saveUploadedFile("image", file)} onRename={(item, name) => void renameUploadedFile(item, name)} onDelete={(item) => void removeUploadedFile(item)} onDownload={(item) => void downloadUploadedFile(item)} />
        </>
      )}
      {tab === "My Music" && (
        <>
        <div className="creative-layout">
          <section className="creation-card music-journal">
            <span className="record">
              <Icon name="play" size={30} />
            </span>
            <h2>Capture a sound or idea</h2>
            <p>
              Microphone access is requested only when you choose to record. Nothing is recorded
              automatically.
            </p>
            <Button
              onClick={() => toast({ tone: "info", message: "Voice recording is coming soon. For now, upload an audio file below." })}
              icon="play"
            >
              Start recording
            </Button>
            <label className="upload-btn">
              <input type="file" accept="audio/*" onChange={(event) => setAudioFile(event.target.files?.[0] ?? null)} />
              <Icon name="plus" /> Upload original audio
            </label>
          </section>
          <aside className="creative-prompt">
            <Kicker>Lyrics & ideas</Kicker>
            <textarea
              value={musicNote}
              onChange={(event) => { setMusicNote(event.target.value); setSaved(false); }}
              placeholder={musicPrompt || "A line, a rhythm, a feeling..."}
            />
            <Button
              variant="secondary"
              onClick={saveMusicNote}
            >
              Save note
            </Button>
            <Button onClick={() => generateCreativeText("music")} disabled={!textGenerationConfigured || textGenerating !== null} icon="spark">
              {textGenerating === "music" ? "Writing lyrics…" : "Generate lyrics"}
            </Button>
            <label className="creative-prompt-field">
              <span>Generated lyrics</span>
              <textarea aria-label="Generated lyrics" value={generatedLyrics} readOnly rows={8} placeholder="Your generated lyrics will appear here." />
            </label>
            {textGenerationStatus === "missing-key" && <p className="creative-media-status" role="status">Lyrics generation needs GROQ_API_KEY on the backend.</p>}
            {textGenerationStatus === "offline" && <p className="creative-media-status" role="status">The writing service is not connected to this site yet.</p>}
            {textGenerationError && <p className="creative-media-status" role="alert">{textGenerationError}</p>}
          </aside>
        </div>
        <CreativeLibrary medium="music" items={uploads.music} available={mediaAvailable} uploading={uploadingMedium === "music"} error={uploadError} onUpload={(file) => void saveUploadedFile("music", file)} onRename={(item, name) => void renameUploadedFile(item, name)} onDelete={(item) => void removeUploadedFile(item)} onDownload={(item) => void downloadUploadedFile(item)} />
        </>
      )}
      {tab === "My Stories" && (
        <>
        <div className="creative-layout">
          <section className="creation-card story-editor">
            <input value={storyTitle} onChange={(event) => setStoryTitle(event.target.value)} placeholder="Untitled story" aria-label="Story file name" />
            <textarea
              value={story}
              onChange={(e) => {
                setStory(e.target.value);
                setSaved(false);
              }}
              placeholder="Begin with a moment you remember clearly..."
            />
            <div>
              <span>{story.split(/\s+/).filter(Boolean).length} words</span>
              <Button onClick={saveStory} disabled={!story.trim()}>
                {saved ? "Saved privately" : "Save story"}
              </Button>
            </div>
          </section>
          <aside className="creative-prompt">
            <Icon name="journal" />
            <small>WRITING PROMPT</small>
            <h2>{storyPrompt}</h2>
            <p>Fiction, memory, fragments—any form is welcome.</p>
            <Button onClick={() => generateCreativeText("story")} disabled={!textGenerationConfigured || textGenerating !== null} icon="spark">
              {textGenerating === "story" ? "Writing your story…" : "Generate story"}
            </Button>
            <label className="creative-prompt-field">
              <span>Generated story</span>
              <textarea aria-label="Generated story" value={generatedStory} readOnly rows={10} placeholder="Your generated story will appear here." />
            </label>
            {textGenerationStatus === "missing-key" && <p className="creative-media-status" role="status">Story generation needs GROQ_API_KEY on the backend.</p>}
            {textGenerationStatus === "offline" && <p className="creative-media-status" role="status">The writing service is not connected to this site yet.</p>}
            {textGenerationError && <p className="creative-media-status" role="alert">{textGenerationError}</p>}
          </aside>
        </div>
        <CreativeLibrary medium="story" items={uploads.story} available={mediaAvailable} uploading={uploadingMedium === "story"} error={uploadError} onUpload={(file) => void saveUploadedFile("story", file)} onRename={(item, name) => void renameUploadedFile(item, name)} onDelete={(item) => void removeUploadedFile(item)} onDownload={(item) => void downloadUploadedFile(item)} />
        </>
      )}
    </div>
  );
}
