"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, ExternalLink, Upload, X } from "lucide-react";
import { cn } from "@/lib/cn";

const LANGUAGES = [
  "English",
  "Deutsch",
  "Español",
  "Français",
  "日本語",
  "한국어",
  "Português",
  "中文(简体)",
] as const;

type LanguageOption = (typeof LANGUAGES)[number];

const FEEDBACK_TYPES = [
  "",
  "General feedback",
  "UI / Visual issue",
  "Sign-in difficulty",
  "Feature suggestion",
] as const;

export function LoginTopBar() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [multiSessionOpen, setMultiSessionOpen] = useState(false);
  const [multiSessionEnabled, setMultiSessionEnabled] = useState(false);
  const [multiSessionInfoOpen, setMultiSessionInfoOpen] = useState(false);

  const [languageOpen, setLanguageOpen] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState<LanguageOption>("English");

  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackType, setFeedbackType] = useState("");
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [satisfied, setSatisfied] = useState<"yes" | "no" | "">("");
  const [contactEmail, setContactEmail] = useState("");
  const [attachedFiles, setAttachedFiles] = useState<string[]>([]);
  const [feedbackSubmitted, setFeedbackSubmitted] = useState(false);

  useEffect(() => {
    const handleOutside = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setMultiSessionOpen(false);
        setLanguageOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMultiSessionOpen(false);
        setLanguageOpen(false);
        setFeedbackOpen(false);
      }
    };
    document.addEventListener("pointerdown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("pointerdown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  const resetFeedbackForm = () => {
    setFeedbackType("");
    setFeedbackMessage("");
    setSatisfied("");
    setContactEmail("");
    setAttachedFiles([]);
    setFeedbackSubmitted(false);
  };

  const handleFeedbackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedbackSubmitted(true);
    window.setTimeout(() => {
      setFeedbackOpen(false);
      resetFeedbackForm();
    }, 1100);
  };

  return (
    <div ref={containerRef} className="relative flex w-full items-center justify-end gap-6 px-6 pt-3 text-[13px] font-bold text-[#0972d3]">
      {/* Provide feedback button */}
      <button
        type="button"
        onClick={() => {
          setMultiSessionOpen(false);
          setLanguageOpen(false);
          resetFeedbackForm();
          setFeedbackOpen(true);
        }}
        className="cursor-pointer hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0972d3]"
      >
        Provide feedback
      </button>

      {/* Multi-session selector */}
      <div className="relative">
        <button
          type="button"
          aria-expanded={multiSessionOpen}
          onClick={() => {
            setMultiSessionOpen((prev) => !prev);
            setLanguageOpen(false);
            setMultiSessionInfoOpen(false);
          }}
          className="inline-flex cursor-pointer items-center gap-1.5 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0972d3]"
        >
          <span>{multiSessionEnabled ? "Multi-session enabled" : "Multi-session disabled"}</span>
          <span aria-hidden="true" className="text-[10px]">
            {multiSessionOpen ? "▲" : "▼"}
          </span>
        </button>

        {multiSessionOpen ? (
          <div
            role="menu"
            aria-label="Multi-session options"
            className="absolute right-0 top-7 z-40 w-48 overflow-hidden rounded-[8px] border border-[#aab7b8] bg-white py-1 text-[13px] font-normal text-[#000716] shadow-lg"
          >
            <button
              type="button"
              role="menuitem"
              disabled={multiSessionEnabled}
              onClick={() => {
                setMultiSessionEnabled(true);
                setMultiSessionOpen(false);
              }}
              className={cn(
                "block w-full px-3.5 py-2 text-left transition-colors",
                multiSessionEnabled
                  ? "cursor-default bg-[#f2f3f3] text-[#8d99a8]"
                  : "cursor-pointer hover:bg-[#f2f3f3]"
              )}
            >
              Multi-session enabled
            </button>
            <button
              type="button"
              role="menuitem"
              disabled={!multiSessionEnabled}
              onClick={() => {
                setMultiSessionEnabled(false);
                setMultiSessionOpen(false);
              }}
              className={cn(
                "block w-full px-3.5 py-2 text-left transition-colors",
                !multiSessionEnabled
                  ? "cursor-default text-[#8d99a8]"
                  : "cursor-pointer hover:bg-[#f2f3f3]"
              )}
            >
              Multi-session disabled
            </button>
            <div className="my-0.5 border-t border-[#d5dbdb]" />
            <button
              type="button"
              role="menuitem"
              onClick={() => setMultiSessionInfoOpen((prev) => !prev)}
              className="flex w-full cursor-pointer items-center gap-1.5 px-3.5 py-2 text-left hover:bg-[#f2f3f3]"
            >
              <span>Learn More</span>
              <ExternalLink className="h-3.5 w-3.5 text-[#414d5c]" aria-hidden="true" />
            </button>
            {multiSessionInfoOpen ? (
              <div className="border-t border-[#eaeded] bg-[#fafafa] px-3.5 py-2 text-[11px] leading-snug text-[#414d5c]">
                Local Route 53 Sandbox signs into one SQLite account session per browser cookie.
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Language selector */}
      <div className="relative">
        <button
          type="button"
          aria-expanded={languageOpen}
          onClick={() => {
            setLanguageOpen((prev) => !prev);
            setMultiSessionOpen(false);
          }}
          className="inline-flex cursor-pointer items-center gap-1.5 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0972d3]"
        >
          <span>{selectedLanguage}</span>
          <span aria-hidden="true" className="text-[10px]">
            {languageOpen ? "▲" : "▼"}
          </span>
        </button>

        {languageOpen ? (
          <div
            role="menu"
            aria-label="Language options"
            className="absolute right-0 top-7 z-40 w-40 overflow-hidden rounded-[8px] border border-[#aab7b8] bg-white py-1 text-[13px] font-normal text-[#000716] shadow-lg"
          >
            {LANGUAGES.map((lang) => {
              const active = selectedLanguage === lang;
              return (
                <button
                  key={lang}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setSelectedLanguage(lang);
                    setLanguageOpen(false);
                  }}
                  className={cn(
                    "block w-full cursor-pointer px-3.5 py-2 text-left transition-colors",
                    active ? "bg-[#f2f3f3] font-semibold" : "hover:bg-[#f2f3f3]"
                  )}
                >
                  {lang}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      {/* Feedback for AWS Sign-in Modal matching uploaded screenshot */}
      {feedbackOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 font-normal text-[#000716]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setFeedbackOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="feedback-modal-title"
            className="relative max-h-[92vh] w-full max-w-[540px] overflow-y-auto rounded-[16px] border border-[#d5dbdb] bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between px-6 pt-5 pb-3">
              <h2 id="feedback-modal-title" className="text-[20px] font-bold text-[#000716]">
                Feedback for AWS Sign-in
              </h2>
              <button
                type="button"
                aria-label="Close feedback modal"
                onClick={() => setFeedbackOpen(false)}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#414d5c] hover:bg-[#f2f3f3] hover:text-[#000716]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleFeedbackSubmit} className="space-y-4 px-6 pb-6 text-[13px]">
              <p className="text-[13px] text-[#000716]">
                Thank you for taking the time to provide feedback.
              </p>

              {feedbackSubmitted ? (
                <div className="flex items-center gap-2 rounded-[8px] border border-[#037f0c] bg-[#f2f8f0] px-3.5 py-3 text-[13px] font-medium text-[#037f0c]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Thank you! Your sandbox feedback has been recorded.</span>
                </div>
              ) : null}

              {/* Type */}
              <div>
                <label htmlFor="fb-type" className="block text-[13px] font-bold text-[#000716]">
                  Type
                </label>
                <p className="mb-1.5 text-[12px] text-[#414d5c]">
                  Choose the type of feedback you are submitting.
                </p>
                <select
                  id="fb-type"
                  value={feedbackType}
                  onChange={(e) => setFeedbackType(e.target.value)}
                  className="h-9 w-full rounded-[8px] border border-[#7d8998] bg-white px-3 text-[13px] text-[#000716] focus:border-[#0972d3] focus:outline-none focus:ring-2 focus:ring-[#0972d3]"
                >
                  {FEEDBACK_TYPES.map((t) => (
                    <option key={t || "empty"} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              {/* Message */}
              <div>
                <label htmlFor="fb-message" className="mb-1 block text-[13px] font-bold text-[#000716]">
                  Enter your message below
                </label>
                <textarea
                  id="fb-message"
                  rows={3}
                  maxLength={1000}
                  value={feedbackMessage}
                  onChange={(e) => setFeedbackMessage(e.target.value)}
                  className="w-full rounded-[8px] border border-[#7d8998] bg-white p-2.5 text-[13px] text-[#000716] focus:border-[#0972d3] focus:outline-none focus:ring-2 focus:ring-[#0972d3]"
                />
                <p className="mt-1 text-[11px] leading-snug text-[#414d5c]">
                  {1000 - feedbackMessage.length} characters available. Do not disclose any personal,
                  commercially sensitive, or confidential information.
                </p>
              </div>

              {/* Satisfaction radio */}
              <fieldset>
                <legend className="mb-1.5 text-[13px] font-bold text-[#000716]">
                  Are you satisfied with your experience?
                </legend>
                <div className="space-y-1.5">
                  <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[#000716]">
                    <input
                      type="radio"
                      name="fb-satisfied"
                      value="yes"
                      checked={satisfied === "yes"}
                      onChange={() => setSatisfied("yes")}
                      className="h-4 w-4 cursor-pointer accent-[#0972d3]"
                    />
                    <span>Yes</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[#000716]">
                    <input
                      type="radio"
                      name="fb-satisfied"
                      value="no"
                      checked={satisfied === "no"}
                      onChange={() => setSatisfied("no")}
                      className="h-4 w-4 cursor-pointer accent-[#0972d3]"
                    />
                    <span>No</span>
                  </label>
                </div>
              </fieldset>

              {/* Contact email optional */}
              <div>
                <label htmlFor="fb-email" className="mb-1 block text-[13px] font-bold text-[#000716]">
                  We may want to contact you about your feedback. If you agree, provide your email
                  address. - <span className="italic font-normal">optional</span>
                </label>
                <input
                  id="fb-email"
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="email@example.com"
                  className="h-9 w-full rounded-[8px] border border-[#7d8998] bg-white px-3 text-[13px] text-[#000716] placeholder:italic placeholder:text-[#5f6b7a] focus:border-[#0972d3] focus:outline-none focus:ring-2 focus:ring-[#0972d3]"
                />
                <p className="mt-1 text-[11px] leading-snug text-[#414d5c]">
                  Personal information you provide to us will be handled in accordance with this local
                  sandbox privacy notice.
                </p>
              </div>

              {/* File attachment */}
              <div>
                <div className="text-[13px] font-bold text-[#000716]">File attachment</div>
                <p className="mt-0.5 text-[11px] leading-snug text-[#414d5c]">
                  Attach images to show us what you are referencing with your feedback. Please
                  don&apos;t attach images with Personal Identifiable Information (PII) information
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={(e) => {
                    const names = Array.from(e.target.files ?? []).map((f) => f.name);
                    setAttachedFiles(names);
                  }}
                  className="visually-hidden"
                />
                <div className="mt-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border-[1.5px] border-[#0972d3] bg-white px-4 text-[13px] font-bold text-[#0972d3] hover:bg-[#f2f8fd]"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Choose files</span>
                  </button>
                </div>
                {attachedFiles.length > 0 ? (
                  <p className="mt-1 font-mono-tech text-[11px] text-[#0972d3]">
                    Attached: {attachedFiles.join(", ")}
                  </p>
                ) : null}
                <p className="mt-1 text-[11px] text-[#414d5c]">
                  File size cannot be more than 100MB
                </p>
              </div>

              {/* Modal footer buttons */}
              <div className="flex items-center justify-end gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => setFeedbackOpen(false)}
                  className="cursor-pointer px-2 py-1 text-[13px] font-bold text-[#0972d3] hover:underline"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex h-8 cursor-pointer items-center justify-center rounded-full bg-[#ff9900] px-5 text-[13px] font-bold text-[#000716] hover:bg-[#ec7211]"
                >
                  Submit
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
