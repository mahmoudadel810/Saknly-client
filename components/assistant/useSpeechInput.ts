"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// The Web Speech API is not in TypeScript's DOM types yet: the parts used here.
interface SpeechAlternative {
  transcript: string;
}
interface SpeechResult {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: SpeechAlternative;
}
interface SpeechResultEvent {
  readonly resultIndex: number;
  readonly results: { readonly length: number; [index: number]: SpeechResult };
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionConstructor = new () => Recognition;

const recognitionClass = (): RecognitionConstructor | null => {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

const ERRORS: Record<string, string> = {
  "not-allowed": "اسمح للمتصفح باستخدام الميكروفون ثم حاول مرة أخرى.",
  "service-not-allowed": "اسمح للمتصفح باستخدام الميكروفون ثم حاول مرة أخرى.",
  "audio-capture": "لم نجد ميكروفون متصلاً بالجهاز.",
  "no-speech": "لم أسمع شيئاً. اضغط على الميكروفون وتكلم.",
  network: "التعرف على الصوت يحتاج اتصالاً بالإنترنت.",
};

/** Recording stops by itself after this long: a question, not a voice note. */
const MAX_SECONDS = 60;

/**
 * Voice typing with the browser's speech recognition (Egyptian Arabic): the words appear in the field as they
 * are recognised, after what was already typed, and stay there to be checked before sending.
 */
export function useSpeechInput({ lang = "ar-EG", onText }: { lang?: string; onText: (text: string) => void }) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const recognition = useRef<Recognition | null>(null);
  const onTextRef = useRef(onText);
  onTextRef.current = onText;

  useEffect(() => setSupported(recognitionClass() !== null), []);

  useEffect(() => {
    if (!listening) return;
    setSeconds(0);
    const timer = window.setInterval(() => {
      setSeconds((s) => {
        if (s + 1 >= MAX_SECONDS) recognition.current?.stop();
        return s + 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [listening]);

  useEffect(() => () => recognition.current?.abort(), []);

  const start = useCallback((typedSoFar: string) => {
    const Recognition = recognitionClass();
    if (!Recognition || recognition.current) return;
    const rec = new Recognition();
    rec.lang = lang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    const before = typedSoFar.trim() ? `${typedSoFar.trim()} ` : "";
    rec.onresult = (event) => {
      let heard = "";
      for (let i = 0; i < event.results.length; i++) heard += event.results[i][0].transcript;
      onTextRef.current(before + heard.trim());
    };
    rec.onerror = (event) => {
      if (event.error !== "aborted") setError(ERRORS[event.error] ?? "تعذّر التعرف على الصوت. حاول مرة أخرى.");
    };
    rec.onend = () => {
      recognition.current = null;
      setListening(false);
    };
    setError(null);
    recognition.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      recognition.current = null;
      setError("تعذّر تشغيل الميكروفون. حاول مرة أخرى.");
    }
  }, [lang]);

  const stop = useCallback(() => recognition.current?.stop(), []);
  const cancel = useCallback(() => recognition.current?.abort(), []);

  return { supported, listening, seconds, error, clearError: () => setError(null), start, stop, cancel };
}
