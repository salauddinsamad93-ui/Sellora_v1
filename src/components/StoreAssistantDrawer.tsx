import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { Order, StoreInfo } from "../types/store";
import { AppLanguage } from "../utils/i18n";
import { formatTaka } from "../utils/formatters";
import { useModalHistoryLayer } from "../lib/navigationStack";

interface AssistantPendingAction {
  type: "place_order";
  summary?: string;
  items?: Array<{ title: string; quantity: number; price: number }>;
  total?: number;
  address?: string;
  payment_method?: string;
  orderPayload?: Order;
}

interface AssistantMessage {
  id: string;
  role: "user" | "assistant" | "notice";
  content: string;
  timestamp: string;
  isNotDeployed?: boolean;
  pendingAction?: AssistantPendingAction | null;
}

interface StoreAssistantDrawerProps {
  isOpen: boolean;
  store: StoreInfo;
  aiLogoUrl?: string | null;
  language: AppLanguage;
  onClose: () => void;
  onOpenLiveChat?: () => void;
  onConfirmOrderAction?: (
    order: Order
  ) => Promise<{ ok: boolean; errorMessage?: string }>;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export default function StoreAssistantDrawer({
  isOpen,
  store,
  aiLogoUrl,
  language,
  onClose,
  onOpenLiveChat,
  onConfirmOrderAction,
}: StoreAssistantDrawerProps) {
  const layerIdRef = useRef(
    `store_ai_assistant_${Math.random().toString(36).slice(2, 10)}`
  );
  const { closeLayer } = useModalHistoryLayer(layerIdRef.current, isOpen, onClose, {
    lockBodyScroll: true,
  });

  // Session-only chat memory (ZERO DB storage, ZERO localStorage persistence)
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const [speechLang, setSpeechLang] = useState<"bn-BD" | "en-US">(
    language === "bn" ? "bn-BD" : "en-US"
  );
  const [isListening, setIsListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [confirmingActionId, setConfirmingActionId] = useState<string | null>(
    null
  );

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const speechSupported = Boolean(getSpeechRecognitionCtor());

  useEffect(() => {
    setLogoFailed(false);
  }, [aiLogoUrl]);

  useEffect(() => {
    setSpeechLang(language === "bn" ? "bn-BD" : "en-US");
  }, [language]);

  useEffect(() => {
    if (!isOpen && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen, isSending]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(128, Math.max(40, el.scrollHeight))}px`;
  }, [inputText]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeLayer();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, closeLayer]);

  const toggleVoiceInput = () => {
    setVoiceNotice(null);
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setVoiceNotice(
        language === "bn"
          ? "আপনার ব্রাউজারে ভয়েস ইনপুট সমর্থিত নয়। অনুগ্রহ করে টাইপ করুন।"
          : "Voice input is not supported in this browser. Please type your message."
      );
      return;
    }

    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
      return;
    }

    try {
      const rec = new Ctor();
      rec.lang = speechLang;
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (ev) => {
        const transcript = ev.results?.[0]?.[0]?.transcript?.trim() || "";
        if (transcript) {
          setInputText((prev) =>
            prev.trim() ? `${prev.trim()} ${transcript}` : transcript
          );
        }
      };
      rec.onerror = (ev) => {
        setIsListening(false);
        if (ev?.error === "not-allowed") {
          setVoiceNotice(
            language === "bn"
              ? "মাইক্রোফোনের অনুমতি দেওয়া হয়নি।"
              : "Microphone permission was denied."
          );
        } else if (ev?.error !== "no-speech" && ev?.error !== "aborted") {
          setVoiceNotice(
            language === "bn"
              ? "ভয়েস শনাক্ত করা যায়নি। আবার চেষ্টা করুন।"
              : "Could not capture speech. Please try again."
          );
        }
      };
      rec.onend = () => {
        setIsListening(false);
      };
      recognitionRef.current = rec;
      setIsListening(true);
      rec.start();
    } catch {
      setIsListening(false);
      setVoiceNotice(
        language === "bn"
          ? "ভয়েস ইনপুট শুরু করা যায়নি।"
          : "Unable to start voice recognition."
      );
    }
  };

  const handleSend = async () => {
    const clean = inputText.trim();
    if (!clean || isSending) return;
    setVoiceNotice(null);

    const userMsg: AssistantMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: clean,
      timestamp: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    const nextHistory = [...messages, userMsg]
      .filter((m) => m.role === "user" || m.role === "assistant")
      .slice(-12)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);
    setInputText("");
    setIsSending(true);

    try {
      const res = await fetch("/api/ai-assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: "customer",
          store_id: store.id,
          message: clean,
          history: nextHistory,
          language,
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        reply?: string;
        message?: string;
        error?: string;
        notDeployed?: boolean;
        pending_action?: AssistantPendingAction | null;
      };

      if (!res.ok || !payload.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `n-${Date.now()}`,
            role: "notice",
            content:
              payload.error ||
              (language === "bn"
                ? "এআই অ্যাসিস্ট্যান্ট লাইভ গেটওয়ে এখনো ডিপ্লয় করা হয়নি। কোনো ভুয়া উত্তর দেখানো হচ্ছে না।"
                : "The live AI Assistant gateway is not deployed yet. No simulated reply was generated."),
            isNotDeployed: Boolean(payload.notDeployed || res.status === 503),
            timestamp: new Date().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
          },
        ]);
        return;
      }

      const replyText = (payload.reply || payload.message || "").trim();
      if (!replyText && !payload.pending_action) {
        setMessages((prev) => [
          ...prev,
          {
            id: `n-${Date.now()}`,
            role: "notice",
            content:
              language === "bn"
                ? "গেটওয়ে থেকে কোনো উত্তর পাওয়া যায়নি।"
                : "The AI gateway returned an empty response.",
            timestamp: new Date().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: replyText,
          pendingAction: payload.pending_action || null,
          timestamp: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `n-${Date.now()}`,
          role: "notice",
          content:
            language === "bn"
              ? "এআই অ্যাসিস্ট্যান্ট সার্ভারে সংযোগ করা যায়নি। অনুগ্রহ করে পরে আবার চেষ্টা করুন।"
              : "Unable to reach the AI Assistant gateway right now. Please try again later.",
          isNotDeployed: true,
          timestamp: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const handleConfirmPendingAction = async (msg: AssistantMessage) => {
    const action = msg.pendingAction;
    if (!action || action.type !== "place_order") return;
    if (!action.orderPayload || !onConfirmOrderAction) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msg.id ? { ...m, pendingAction: null } : m
        )
      );
      setMessages((prev) => [
        ...prev,
        {
          id: `n-${Date.now()}`,
          role: "notice",
          content:
            language === "bn"
              ? "অর্ডার ডেটা অসম্পূর্ণ হওয়ায় স্বয়ংক্রিয় অর্ডার প্লেস করা হয়নি। অনুগ্রহ করে চেকআউট পেজ ব্যবহার করুন।"
              : "Order payload is incomplete, so no order was placed. Please complete checkout directly.",
          timestamp: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        },
      ]);
      return;
    }

    setConfirmingActionId(msg.id);
    try {
      const res = await onConfirmOrderAction(action.orderPayload);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msg.id ? { ...m, pendingAction: null } : m
        )
      );
      if (res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: "assistant",
            content:
              language === "bn"
                ? "আপনার নিশ্চিতকরণের পর অর্ডারটি সফলভাবে প্লেস হয়েছে!"
                : "Your order has been placed following your confirmation!",
            timestamp: new Date().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `n-${Date.now()}`,
            role: "notice",
            content:
              res.errorMessage ||
              (language === "bn"
                ? "অর্ডার প্লেস করতে সমস্যা হয়েছে।"
                : "Failed to place the order."),
            timestamp: new Date().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
          },
        ]);
      }
    } finally {
      setConfirmingActionId(null);
    }
  };

  const handleCancelPendingAction = (msgId: string) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, pendingAction: null } : m))
    );
    setMessages((prev) => [
      ...prev,
      {
        id: `n-${Date.now()}`,
        role: "notice",
        content:
          language === "bn"
            ? "অর্ডার অ্যাকশন বাতিল করা হয়েছে—কোনো অর্ডার প্লেস হয়নি।"
            : "Order action cancelled — no order was placed.",
        timestamp: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      },
    ]);
  };

  if (!isOpen || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[85] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={
        language === "bn"
          ? "এআই শপিং অ্যাসিস্ট্যান্ট"
          : "Store AI Shopping Assistant"
      }
    >
      <div
        className="fixed inset-0 bg-zinc-950/55 backdrop-blur-[2px]"
        onClick={closeLayer}
      />

      <div className="relative w-full max-w-md h-full bg-white dark:bg-[#14171c] text-zinc-900 dark:text-zinc-100 shadow-2xl border-l border-zinc-200 dark:border-zinc-800 flex flex-col">
        {/* Header */}
        <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2.5 shrink-0 bg-white dark:bg-[#14171c]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-brand/10 border border-brand/20 flex items-center justify-center shrink-0 overflow-hidden">
              {aiLogoUrl && !logoFailed ? (
                <img
                  src={aiLogoUrl}
                  alt="AI"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoFailed(true)}
                  className="w-7 h-7 object-contain"
                />
              ) : (
                <Sparkles className="w-4 h-4 text-brand" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold text-zinc-950 dark:text-zinc-50 truncate leading-tight">
                {store.name
                  ? `${store.name} ${language === "bn" ? "এআই" : "AI"}`
                  : language === "bn"
                  ? "এআই শপিং অ্যাসিস্ট্যান্ট"
                  : "AI Shopping Assistant"}
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 flex items-center gap-1 truncate">
                <ShieldCheck className="w-3 h-3 text-emerald-600 shrink-0" />
                <span>
                  {language === "bn"
                    ? "সেশন-ভিত্তিক ও সুরক্ষিত (ডাটাবেজে সেভ হয় না)"
                    : "Isolated session-only chat (not stored in DB)"}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => setMessages([])}
                title={language === "bn" ? "চ্যাট পরিষ্কার করুন" : "Clear session chat"}
                aria-label="Clear session chat"
                className="w-8 h-8 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500 dark:text-zinc-400 flex items-center justify-center transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={closeLayer}
              aria-label="Close"
              className="w-8 h-8 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500 dark:text-zinc-400 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Message List */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-[#fafafa] dark:bg-[#0f1216]">
          {messages.length === 0 && (
            <div className="rounded-2xl bg-white dark:bg-[#14171c] border border-zinc-200 dark:border-zinc-800 p-4 space-y-3 text-center">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-brand/10 flex items-center justify-center overflow-hidden">
                {aiLogoUrl && !logoFailed ? (
                  <img
                    src={aiLogoUrl}
                    alt="AI Assistant"
                    referrerPolicy="no-referrer"
                    onError={() => setLogoFailed(true)}
                    className="w-8 h-8 object-contain"
                  />
                ) : (
                  <Sparkles className="w-6 h-6 text-brand" />
                )}
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
                  {language === "bn"
                    ? "কীভাবে সাহায্য করতে পারি?"
                    : "How can I help you shop today?"}
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                  {language === "bn"
                    ? "পণ্য খুঁজতে, ডেলিভারি চার্জ জানতে বা বাংলা/ইংরেজিতে ভয়েস মেসেজ দিয়ে প্রশ্ন করতে পারেন। অর্ডার প্লেস করার আগে সর্বদা আপনার Confirm / Cancel সম্মতি নেওয়া হবে।"
                    : "Ask about products, prices, or delivery in Bangla or English using text or voice. Any order placement always requires your explicit Confirm / Cancel approval."}
                </p>
              </div>
              <div className="flex items-start gap-2 text-left rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 px-3 py-2 text-[11px] text-amber-900 dark:text-amber-200">
                <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  {language === "bn"
                    ? "লাইভ এআই গেটওয়ে (Edge Function) যুক্ত না থাকা পর্যন্ত কোনো স্বয়ংক্রিয় বা ভুয়া উত্তর দেওয়া হবে না।"
                    : "Connected directly to /api/ai-assistant. Until the live Edge Function gateway is deployed, an honest notice will appear instead of simulated replies."}
                </span>
              </div>
            </div>
          )}

          {messages.map((msg) => {
            if (msg.role === "user") {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-brand text-brand-fg px-3.5 py-2.5 shadow-xs">
                    <p className="text-xs sm:text-sm whitespace-pre-wrap break-words leading-relaxed">
                      {msg.content}
                    </p>
                    <p className="text-[10px] opacity-75 text-right mt-1">
                      {msg.timestamp}
                    </p>
                  </div>
                </div>
              );
            }

            if (msg.role === "notice") {
              return (
                <div key={msg.id} className="flex justify-start">
                  <div className="max-w-[92%] rounded-2xl rounded-tl-sm bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/70 px-3.5 py-2.5 space-y-2">
                    <div className="flex items-start gap-2 text-xs text-amber-950 dark:text-amber-100 leading-relaxed">
                      <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <p className="whitespace-pre-wrap break-words">
                        {msg.content}
                      </p>
                    </div>
                    {msg.isNotDeployed && onOpenLiveChat && (
                      <button
                        type="button"
                        onClick={() => {
                          closeLayer();
                          onOpenLiveChat();
                        }}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-brand hover:underline cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>
                          {language === "bn"
                            ? "Live Chat খুলুন (Help & Support)"
                            : "Open Live Chat (Help & Support)"}
                        </span>
                      </button>
                    )}
                    <p className="text-[10px] text-amber-700 dark:text-amber-300/80">
                      {msg.timestamp}
                    </p>
                  </div>
                </div>
              );
            }

            return (
              <div key={msg.id} className="flex flex-col items-start gap-2">
                {msg.content && (
                  <div className="max-w-[88%] rounded-2xl rounded-tl-sm bg-white dark:bg-[#1b2028] border border-zinc-200 dark:border-zinc-700 px-3.5 py-2.5 shadow-2xs">
                    <p className="text-xs sm:text-sm text-zinc-800 dark:text-zinc-100 whitespace-pre-wrap break-words leading-relaxed">
                      {msg.content}
                    </p>
                    <p className="text-[10px] text-zinc-400 mt-1">
                      {msg.timestamp}
                    </p>
                  </div>
                )}

                {msg.pendingAction && msg.pendingAction.type === "place_order" && (
                  <div className="w-full max-w-[92%] rounded-2xl bg-white dark:bg-[#1b2028] border-2 border-brand/40 p-3.5 space-y-3 shadow-sm">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-brand shrink-0" />
                      <h4 className="text-xs sm:text-sm font-extrabold text-zinc-950 dark:text-zinc-50">
                        {language === "bn"
                          ? "অর্ডার নিশ্চিত করুন"
                          : "Confirm Order Action"}
                      </h4>
                    </div>
                    {msg.pendingAction.summary && (
                      <p className="text-xs text-zinc-600 dark:text-zinc-300">
                        {msg.pendingAction.summary}
                      </p>
                    )}
                    {Array.isArray(msg.pendingAction.items) &&
                      msg.pendingAction.items.length > 0 && (
                        <ul className="space-y-1 text-xs text-zinc-700 dark:text-zinc-200 border-t border-zinc-100 dark:border-zinc-700 pt-2">
                          {msg.pendingAction.items.map((it, idx) => (
                            <li key={idx} className="flex justify-between gap-2">
                              <span className="truncate">
                                {it.title} × {it.quantity}
                              </span>
                              <span className="font-bold tabular-nums shrink-0">
                                {formatTaka(it.price * it.quantity)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    {(msg.pendingAction.address ||
                      msg.pendingAction.payment_method ||
                      msg.pendingAction.total !== undefined) && (
                      <div className="text-[11px] text-zinc-600 dark:text-zinc-300 space-y-0.5 border-t border-zinc-100 dark:border-zinc-700 pt-2">
                        {msg.pendingAction.address && (
                          <p>
                            <span className="font-semibold">Address:</span>{" "}
                            {msg.pendingAction.address}
                          </p>
                        )}
                        {msg.pendingAction.payment_method && (
                          <p>
                            <span className="font-semibold">Payment:</span>{" "}
                            {msg.pendingAction.payment_method}
                          </p>
                        )}
                        {msg.pendingAction.total !== undefined && (
                          <p className="font-extrabold text-zinc-950 dark:text-white text-xs pt-1">
                            Total: {formatTaka(msg.pendingAction.total)}
                          </p>
                        )}
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        disabled={confirmingActionId === msg.id}
                        onClick={() => handleCancelPendingAction(msg.id)}
                        className="h-9 rounded-lg border border-zinc-300 dark:border-zinc-600 text-zinc-700 dark:text-zinc-200 text-xs font-bold hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                      >
                        {language === "bn" ? "Cancel / বাতিল" : "Cancel"}
                      </button>
                      <button
                        type="button"
                        disabled={confirmingActionId === msg.id}
                        onClick={() => void handleConfirmPendingAction(msg)}
                        className="h-9 rounded-lg bg-brand hover:bg-brand-hover text-brand-fg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        {confirmingActionId === msg.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : null}
                        <span>
                          {language === "bn" ? "Confirm Order" : "Confirm"}
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {isSending && (
            <div className="flex justify-start">
              <div className="rounded-2xl rounded-tl-sm bg-white dark:bg-[#1b2028] border border-zinc-200 dark:border-zinc-700 px-3.5 py-2.5 flex items-center gap-2 text-xs text-zinc-500">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-brand" />
                <span>
                  {language === "bn" ? "যোগাযোগ করা হচ্ছে..." : "Sending..."}
                </span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Composer */}
        <div className="border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#14171c] p-3 space-y-2 shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {voiceNotice && (
            <p className="text-[11px] text-rose-600 dark:text-rose-400 px-1">
              {voiceNotice}
            </p>
          )}

          <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400 px-1">
            <span>
              {speechSupported
                ? isListening
                  ? language === "bn"
                    ? "শুনছে... কথা বলুন"
                    : "Listening..."
                  : language === "bn"
                  ? "ভয়েস ভাষা:"
                  : "Voice language:"
                : language === "bn"
                ? "শুধু টেক্সট মোড"
                : "Text mode (voice unsupported)"}
            </span>
            {speechSupported && (
              <button
                type="button"
                onClick={() =>
                  setSpeechLang((l) => (l === "bn-BD" ? "en-US" : "bn-BD"))
                }
                className="font-bold text-brand hover:underline cursor-pointer"
              >
                {speechLang === "bn-BD" ? "বাংলা (bn-BD)" : "English (en-US)"}
              </button>
            )}
          </div>

          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={toggleVoiceInput}
              disabled={!speechSupported}
              aria-label={isListening ? "Stop voice input" : "Start voice input"}
              title={
                speechSupported
                  ? language === "bn"
                    ? "ভয়েস ইনপুট"
                    : "Voice input"
                  : language === "bn"
                  ? "ভয়েস ইনপুট সমর্থিত নয়"
                  : "Voice input not supported"
              }
              className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                isListening
                  ? "bg-rose-600 border-rose-600 text-white animate-pulse"
                  : "border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-[#1b2028] text-zinc-700 dark:text-zinc-200 hover:border-brand hover:text-brand"
              }`}
            >
              {isListening ? (
                <MicOff className="w-4 h-4" />
              ) : (
                <Mic className="w-4 h-4" />
              )}
            </button>

            <textarea
              ref={textareaRef}
              rows={1}
              enterKeyHint="enter"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                  e.preventDefault();
                  void handleSend();
                }
              }}
              placeholder={
                language === "bn"
                  ? "প্রশ্ন লিখুন বা মাইকে বলুন..."
                  : "Ask about products or delivery..."
              }
              className="flex-1 min-h-[40px] max-h-32 overflow-y-auto px-3 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#1b2028] text-sm text-zinc-900 dark:text-zinc-100 outline-none focus:border-brand resize-none leading-snug"
            />

            <button
              type="button"
              onClick={() => void handleSend()}
              disabled={!inputText.trim() || isSending}
              aria-label="Send message"
              className="w-10 h-10 rounded-xl bg-brand hover:bg-brand-hover text-brand-fg flex items-center justify-center shrink-0 transition-colors disabled:opacity-40 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
