"use client";

import { ChangeEvent, DragEvent, FormEvent, KeyboardEvent, useEffect, useRef, useState } from "react";
import { askQuestion, deleteSession, getMessages, getSessions, uploadPdf } from "../lib/api";
import type { ChatMessage, PdfSession, User } from "../lib/api";
import { Icon } from "./icons";

type Props = {
  user: User | null;
  initialSessions: PdfSession[];
  initialError?: string;
  onLogout: () => void;
  onUnauthorized: () => void;
};

const suggestions = [
  { title: "Give me the short version", prompt: "Summarize this PDF in a few clear bullet points." },
  { title: "Find the key dates", prompt: "What are the important dates or deadlines in this document?" },
  { title: "Explain the main idea", prompt: "What is the main idea of this document? Explain it simply." },
];

export function Workspace({ user, initialSessions, initialError, onLogout, onUnauthorized }: Props) {
  const [sessions, setSessions] = useState(initialSessions);
  const [selectedId, setSelectedId] = useState(initialSessions.find((item) => item.status === "ready")?.id || "");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [question, setQuestion] = useState("");
  const [sending, setSending] = useState(false);
  const [pendingQuestion, setPendingQuestion] = useState("");
  const [sendError, setSendError] = useState("");
  const [workspaceError, setWorkspaceError] = useState(initialError || "");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const [deletingId, setDeletingId] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const chatEnd = useRef<HTMLDivElement>(null);
  const activeSession = sessions.find((session) => session.id === selectedId) || null;

  useEffect(() => {
    let current = true;
    if (!selectedId) {
      setMessages([]);
      return () => { current = false; };
    }
    setMessagesLoading(true);
    setMessages([]);
    getMessages(selectedId)
      .then(({ messages: loaded }) => { if (current) setMessages(loaded); })
      .catch((error: Error & { status?: number }) => {
        if (!current) return;
        if (error.status === 401) onUnauthorized();
        else setSendError(error.message);
      })
      .finally(() => { if (current) setMessagesLoading(false); });
    return () => { current = false; };
  }, [selectedId, onUnauthorized]);

  useEffect(() => {
    chatEnd.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, pendingQuestion]);

  const filteredSessions = sessions.filter((session) => session.title.toLowerCase().includes(filter.toLowerCase()));

  function chooseFile(file?: File) {
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setUploadFile(null);
      setUploadTitle("");
      setUploadError("Choose a PDF file to add to your library.");
      setUploadOpen(true);
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setUploadFile(null);
      setUploadTitle("");
      setUploadError("This file is larger than 20 MB. Choose a smaller PDF.");
      setUploadOpen(true);
      return;
    }
    setUploadError("");
    setUploadFile(file);
    setUploadTitle(file.name.replace(/\.pdf$/i, ""));
    setUploadOpen(true);
    setMobileNavOpen(false);
  }

  function onFileInput(event: ChangeEvent<HTMLInputElement>) {
    chooseFile(event.target.files?.[0]);
    event.target.value = "";
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    chooseFile(event.dataTransfer.files?.[0]);
  }

  async function submitUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!uploadFile) {
      setUploadError("Choose a PDF before uploading.");
      return;
    }
    setUploading(true);
    setUploadError("");
    setWorkspaceError("");
    try {
      const { session } = await uploadPdf(uploadFile, uploadTitle);
      setSessions((current) => [session, ...current.filter((item) => item.id !== session.id)]);
      setSelectedId(session.id);
      setMessages([]);
      setUploadOpen(false);
      setUploadFile(null);
      setUploadTitle("");
    } catch (error) {
      const requestError = error as Error & { status?: number };
      if (requestError.status === 401) onUnauthorized();
      setUploadError(requestError.message || "Could not upload this PDF.");
    } finally {
      setUploading(false);
    }
  }

  async function sendQuestion(value = question) {
    const prompt = value.trim();
    if (!prompt || !activeSession || sending) return;
    setSending(true);
    setPendingQuestion(prompt);
    setSendError("");
    setQuestion("");
    try {
      const response = await askQuestion(activeSession.id, prompt);
      setMessages((current) => [
        ...current,
        { role: "user", content: prompt },
        { role: "assistant", content: response.answer, sources: response.sources },
      ]);
    } catch (error) {
      const requestError = error as Error & { status?: number };
      if (requestError.status === 401) onUnauthorized();
      setSendError(requestError.message || "Could not send your question.");
      setQuestion(prompt);
    } finally {
      setSending(false);
      setPendingQuestion("");
    }
  }

  async function removeSession(session: PdfSession) {
    if (!window.confirm(`Delete “${session.title}” and its chat? This cannot be undone.`)) return;
    setDeletingId(session.id);
    setWorkspaceError("");
    try {
      await deleteSession(session.id);
      const remaining = sessions.filter((item) => item.id !== session.id);
      setSessions(remaining);
      if (selectedId === session.id) {
        setSelectedId(remaining.find((item) => item.status === "ready")?.id || "");
        setMessages([]);
      }
    } catch (error) {
      const requestError = error as Error & { status?: number };
      if (requestError.status === 401) onUnauthorized();
      setWorkspaceError(requestError.message || "Could not delete this chat.");
    } finally {
      setDeletingId("");
    }
  }

  function submitQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendQuestion();
  }

  function onQuestionKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendQuestion();
    }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    onLogout();
  }

  const greetingName = user?.name?.split(" ")[0] || "there";
  const initials = (user?.name || user?.email || "D").split(/[ @]/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

  return (
    <div className="workspace-shell">
      <input ref={fileInput} className="visually-hidden" type="file" accept="application/pdf,.pdf" onChange={onFileInput} />
      <div className={`mobile-scrim ${mobileNavOpen ? "is-visible" : ""}`} onClick={() => setMobileNavOpen(false)} />
      <aside className={`sidebar ${mobileNavOpen ? "sidebar-open" : ""}`}>
        <div className="sidebar-brand-row">
          <a className="brand" href="/" aria-label="DocLens home"><span className="brand-mark"><Icon name="spark" /></span><span>doclens<span className="brand-period">.</span></span></a>
          <button className="icon-button mobile-close" onClick={() => setMobileNavOpen(false)} aria-label="Close menu"><Icon name="close" /></button>
        </div>
        <button className="sidebar-add" onClick={() => { setUploadError(""); setUploadOpen(true); }}><span><Icon name="plus" /></span><strong>Add a PDF</strong><kbd>⌘ K</kbd></button>
        <div className="sidebar-section-head"><span>Your library</span><span className="library-count">{sessions.length}</span></div>
        <label className="library-search"><Icon name="search" /><input aria-label="Search your PDFs" placeholder="Find a document" value={filter} onChange={(event) => setFilter(event.target.value)} />{filter && <button onClick={() => setFilter("")} aria-label="Clear search"><Icon name="close" /></button>}</label>
        <nav className="document-list" aria-label="Your PDF sessions">
          {filteredSessions.map((session) => (
            <div key={session.id} className={`document-link ${session.id === selectedId ? "document-active" : ""}`}>
              <button className="document-select" onClick={() => { setSelectedId(session.id); setSendError(""); setMobileNavOpen(false); }}>
                <span className="document-icon"><Icon name="file" /></span>
                <span className="document-link-copy"><strong>{session.title || "Untitled PDF"}</strong><small>{session.status === "ready" ? `${session.pageCount || "PDF"} ${session.pageCount === 1 ? "page" : "pages"}` : session.status}</small></span>
                {session.status === "ready" && <span className="ready-dot" />}
              </button>
              <button className="session-delete" onClick={() => void removeSession(session)} disabled={deletingId === session.id} aria-label={`Delete ${session.title}`} title="Delete chat">{deletingId === session.id ? <span className="spinner" /> : <Icon name="trash" />}</button>
            </div>
          ))}
          {filteredSessions.length === 0 && <p className="library-empty">{sessions.length ? "No matching documents." : "Your PDFs will show up here."}</p>}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-tip"><div className="tip-icon"><Icon name="spark" /></div><strong>A little tip</strong><p>Ask about a specific page, person, or idea to get a sharper answer.</p></div>
          <div className="sidebar-user">
            <span className="avatar">{initials || "D"}</span>
            <span className="sidebar-user-copy"><strong>{user?.name || "Your account"}</strong><small>{user?.email || "Private workspace"}</small></span>
            <button className="icon-button logout-button" onClick={logout} aria-label="Sign out" title="Sign out"><Icon name="logout" /></button>
          </div>
        </div>
      </aside>

      <main className="main-workspace">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-button mobile-menu" onClick={() => setMobileNavOpen(true)} aria-label="Open menu"><Icon name="menu" /></button>
            <div className="breadcrumb"><span>Workspace</span><span className="breadcrumb-divider">/</span><strong>{activeSession?.title || "Your library"}</strong></div>
          </div>
          <div className="topbar-right"><span className="privacy-chip"><span /> Private workspace</span><button className="button button-outline topbar-upload" onClick={() => { setUploadError(""); setUploadOpen(true); }}><Icon name="plus" /> Add PDF</button></div>
        </header>

        <section className={`content-area ${activeSession ? "content-chat" : ""}`}>
          {workspaceError && <div className="notice notice-error" role="alert"><span>{workspaceError}</span><button onClick={() => setWorkspaceError("")} aria-label="Dismiss"><Icon name="close" /></button></div>}
          {!activeSession ? (
            <div className="welcome-view">
              <div className="welcome-heading"><span className="eyebrow"><span className="eyebrow-dot" /> YOUR DOCUMENT WORKSPACE</span><h1>Good morning, {greetingName}<span className="heading-period">.</span></h1><p>What are you trying to understand today?</p></div>
              <div className={`welcome-drop ${dragging ? "drop-active" : ""}`} onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={onDrop}>
                <div className="drop-orb"><Icon name="upload" /></div>
                <h2>Start with a PDF</h2>
                <p>Drop a document here, or choose one from your device.<br /><span>PDF files up to 20 MB</span></p>
                <button className="button button-dark" onClick={() => fileInput.current?.click()}><Icon name="plus" /> Choose a PDF</button>
                <div className="drop-foot"><Icon name="lock" /> Only you can access your documents</div>
              </div>
              <div className="welcome-lower"><span className="welcome-lower-title">A good place to begin</span><div className="starter-grid"><div><span className="starter-index">01</span><strong>Upload a document</strong><p>Reports, research, contracts, notes — bring the PDF you need to understand.</p></div><div><span className="starter-index">02</span><strong>Ask in your own words</strong><p>Get clear answers grounded in the content of your document.</p></div><div><span className="starter-index">03</span><strong>Keep the thread</strong><p>Each PDF has a private chat, ready whenever you come back.</p></div></div></div>
            </div>
          ) : (
            <div className="chat-workspace">
              <div className="document-header">
                <div className="document-cover"><Icon name="file" /><span>PDF</span></div>
                <div className="document-title-wrap"><div className="document-title-line"><h1>{activeSession.title}</h1><span className={`status-pill status-${activeSession.status}`}><span />{activeSession.status}</span></div><div className="document-meta"><span>{activeSession.pageCount ? `${activeSession.pageCount} pages` : "PDF document"}</span><i /> <span>Private to you</span>{activeSession.imageKitUrl && <><i /><a href={activeSession.imageKitUrl} target="_blank" rel="noreferrer">Open PDF <Icon name="external" /></a></>}</div></div>
                <button className="icon-button document-more" title="Upload another PDF" aria-label="Upload another PDF" onClick={() => setUploadOpen(true)}><Icon name="plus" /></button>
              </div>
              <div className="chat-scroll-area">
                {messagesLoading ? <div className="chat-loading"><span className="spinner spinner-dark" />Loading this conversation…</div> : messages.length === 0 ? (
                  <div className="conversation-start"><div className="assistant-emblem"><Icon name="spark" /></div><span className="eyebrow">YOUR DOCUMENT IS READY</span><h2>Let’s make sense of it.</h2><p>Ask a question about <strong>{activeSession.title}</strong>, and I’ll look through the document for you.</p><div className="suggestion-grid">{suggestions.map((item, index) => <button key={item.title} className="suggestion-card" onClick={() => void sendQuestion(item.prompt)}><span className="suggestion-number">0{index + 1}</span><span>{item.title}</span><Icon name="arrow" /></button>)}</div></div>
                ) : (
                  <div className="message-list">{messages.map((message, index) => <MessageBubble key={`${message.createdAt || "new"}-${index}`} message={message} initials={initials} />)}
                    {pendingQuestion && <><MessageBubble message={{ role: "user", content: pendingQuestion }} initials={initials} /><div className="assistant-pending"><span className="assistant-avatar"><Icon name="spark" /></span><div className="typing-line"><span /><span /><span /></div><small>Looking through your PDF…</small></div></>}
                    <div ref={chatEnd} />
                  </div>
                )}
              </div>
              {sendError && <div className="chat-error" role="alert"><span>{sendError}</span><button onClick={() => setSendError("")} aria-label="Dismiss"><Icon name="close" /></button></div>}
              <div className="composer-wrap"><form className="composer" onSubmit={submitQuestion}><textarea aria-label="Ask a question about this PDF" placeholder={`Ask anything about ${activeSession.title}…`} value={question} onChange={(event) => setQuestion(event.target.value)} onKeyDown={onQuestionKey} rows={1} disabled={sending || activeSession.status !== "ready"} /><div className="composer-bottom"><span><kbd>↵</kbd> to send <span className="composer-separator">·</span> <kbd>⇧ ↵</kbd> for a new line</span><button className="send-button" type="submit" disabled={!question.trim() || sending || activeSession.status !== "ready"} aria-label="Send question">{sending ? <span className="spinner" /> : <Icon name="send" />}</button></div></form><div className="composer-note"><Icon name="spark" /> Answers are based on this PDF. Check important details against the source.</div></div>
            </div>
          )}
        </section>
      </main>

      {uploadOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !uploading) { setUploadOpen(false); setUploadError(""); } }}><section className="upload-modal" role="dialog" aria-modal="true" aria-labelledby="upload-title"><div className="modal-heading"><div><span className="eyebrow">ADD TO YOUR LIBRARY</span><h2 id="upload-title">Bring in a document</h2><p>We’ll create a private chat just for this PDF.</p></div><button className="icon-button" onClick={() => { setUploadOpen(false); setUploadError(""); }} disabled={uploading} aria-label="Close upload dialog"><Icon name="close" /></button></div><form onSubmit={submitUpload}><div className={`modal-drop ${dragging ? "drop-active" : ""} ${uploadFile ? "has-file" : ""}`} onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={onDrop}>
          {uploadFile ? <><span className="selected-file-icon"><Icon name="file" /></span><strong>{uploadFile.name}</strong><small>{formatBytes(uploadFile.size)}</small><button type="button" className="text-button" onClick={() => { setUploadFile(null); setUploadTitle(""); }}>Choose another</button></> : <><span className="modal-upload-icon"><Icon name="upload" /></span><strong>Drop your PDF here</strong><small>or <button type="button" className="text-button" onClick={() => fileInput.current?.click()}>browse files</button> from your device</small><span className="file-limit">PDF · up to 20 MB</span></>}
        </div><label className="field-label upload-title-field">Give it a name <span className="optional-label">OPTIONAL</span><input className="plain-input" value={uploadTitle} maxLength={160} onChange={(event) => setUploadTitle(event.target.value)} placeholder="e.g. Q3 Strategy Report" /></label>{uploadError && <div className="form-error" role="alert">{uploadError}</div>}<div className="modal-actions"><button className="button button-outline" type="button" onClick={() => setUploadOpen(false)} disabled={uploading}>Cancel</button><button className="button button-dark" type="submit" disabled={uploading || !uploadFile}>{uploading ? <><span className="spinner" /> Uploading & indexing…</> : <>Create PDF space <Icon name="arrow" /></>}</button></div></form><div className="modal-privacy"><Icon name="lock" /> Your PDF and chat are only visible to you.</div></section></div>}
    </div>
  );
}

function MessageBubble({ message, initials }: { message: ChatMessage; initials: string }) {
  const userMessage = message.role === "user";
  return <article className={`message-row ${userMessage ? "message-user" : "message-assistant"}`}><span className={userMessage ? "message-user-avatar" : "assistant-avatar"}>{userMessage ? initials || "D" : <Icon name="spark" />}</span><div className="message-content"><span className="message-author">{userMessage ? "You" : "DocLens"}</span><div className="message-text"><FormattedMessage content={message.content} /></div>{message.sources && message.sources.length > 0 && <div className="source-list"><span>From your PDF</span>{message.sources.slice(0, 4).map((source, index) => <span className="source-chip" key={`${source.page}-${source.chunkIndex}-${index}`}>p. {source.page}</span>)}</div>}</div></article>;
}

function FormattedMessage({ content }: { content: string }) {
  const clean = content
    .replace(/&#x20;|&#32;|&nbsp;/gi, " ")
    .replace(/&#x([\da-f]{1,6});/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/\\\r?\n/g, "\n")
    .replace(/\\([\\`*_{}[\]()#+.!|>~-])/g, "$1")
    .replace(/\\(?![\\])/g, "");
  const lines = clean.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let list: string[] = [];
  const flushList = () => {
    if (list.length) blocks.push(<ul key={`list-${blocks.length}`}>{list.map((item, index) => <li key={index}>{inlineMarkdown(item)}</li>)}</ul>);
    list = [];
  };
  lines.forEach((line) => {
    const value = line.trim();
    if (!value) { flushList(); return; }
    const heading = value.match(/^(#{1,6})\s+(.+)$/);
    if (heading) { flushList(); blocks.push(<h3 key={`heading-${blocks.length}`}>{inlineMarkdown(heading[2])}</h3>); return; }
    const item = value.match(/^(?:[*+-]|\d+[.)])\s+(.+)$/);
    if (item) { list.push(item[1]); return; }
    flushList();
    blocks.push(<p key={`paragraph-${blocks.length}`}>{inlineMarkdown(value)}</p>);
  });
  flushList();
  return <>{blocks}</>;
}

function inlineMarkdown(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const pattern = /(\*\*|__)(.+?)\1|(`)(.+?)\3|(\*)([^*]+?)\5|(_)([^_]+?)\7|(\[([^\]]+)\]\((https?:\/\/[^\s)]+)\))/g;
  let cursor = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    if (match.index > cursor) nodes.push(text.slice(cursor, match.index));
    if (match[1]) nodes.push(<strong key={match.index}>{match[2]}</strong>);
    else if (match[3]) nodes.push(<code key={match.index}>{match[4]}</code>);
    else if (match[5]) nodes.push(<em key={match.index}>{match[6]}</em>);
    else if (match[7]) nodes.push(<em key={match.index}>{match[8]}</em>);
    else if (match[9]) nodes.push(<a key={match.index} href={match[11]} target="_blank" rel="noreferrer">{match[10]}</a>);
    cursor = match.index + match[0].length;
  }
  if (cursor < text.length) nodes.push(text.slice(cursor));
  return nodes;
}

function formatBytes(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
