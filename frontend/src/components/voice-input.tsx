"use client";
import { useEffect, useRef, useState } from "react";
import { Mic, Square, LoaderCircle } from "lucide-react";
import { pitchRequest } from "@/lib/pitch";
import styles from "./workspace.module.css";

type Props = {
  workspace: string;
  expired: boolean;
  seconds: number;
  onText: (text: string) => void;
  onBusy: (busy: boolean) => void;
  onStart?: () => void;
};

export default function VoiceInput({ workspace, expired, seconds, onText, onBusy, onStart }: Props) {
  const [state, setState] = useState<"idle" | "asking" | "recording" | "sending">("idle");
  const [message, setMessage] = useState("");
  const pending = useRef<AbortController | null>(null);
  const asking = useRef(false);
  const recorder = useRef<MediaRecorder | null>(null);
  function stop() {
    const device = recorder.current;
    if (device && device.state !== "inactive") device.stop();
    device?.stream.getTracks().forEach((track) => track.stop());
    recorder.current = null;
  }
  useEffect(() => {
    function discard() {
      pending.current?.abort();
      pending.current = null;
      stop();
    }
    function leave() {
      if (document.hidden && pending.current && (recorder.current || asking.current)) {
        discard();
        setState("idle");
        onBusy(false);
        setMessage("Recording cancelled when you left this page. Continue with text or record again.");
      }
    }
    document.addEventListener("visibilitychange", leave);
    return () => {
      document.removeEventListener("visibilitychange", leave);
      discard();
      onBusy(false);
    };
  }, [onBusy]);
  useEffect(() => {
    if (expired) stop();
  }, [expired]);
  const disabled = useRef(expired);
  useEffect(() => {
    disabled.current = expired;
  }, [expired]);
  async function record() {
    if (pending.current || expired) return;
    setMessage("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setMessage("Recording is unavailable in this browser. Continue with text.");
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    pending.current = controller;
    function finish(error?: string) {
      if (signal.aborted) return;
      stop();
      pending.current = null;
      setState("idle");
      onBusy(false);
      if (error) setMessage(error);
    }
    asking.current = true;
    setState("asking");
    onBusy(true);
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (signal.aborted || disabled.current) {
        stream.getTracks().forEach((t) => t.stop());
        finish();
        return;
      }
      asking.current = false;
      const mimeType = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].find((t) =>
        MediaRecorder.isTypeSupported(t),
      );
      const device = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 48000 });
      recorder.current = device;
      const clips: Blob[] = [];
      device.ondataavailable = (e) => {
        if (e.data.size) clips.push(e.data);
      };
      let failed = false;
      device.onerror = () => {
        failed = true;
        stop();
      };
      device.onstop = async () => {
        clearTimeout(timer);
        device.stream.getTracks().forEach((t) => t.stop());
        if (signal.aborted) return;
        const clip = new Blob(clips);
        if (failed || clip.size < 32 || clip.size > 3145728) {
          finish("This clip could not be used. Try a shorter recording or type instead.");
          return;
        }
        setState("sending");
        try {
          const { transcript } = await pitchRequest<{ transcript: string }>(
            workspace,
            "/voice",
            clip,
            signal,
          );
          if (!signal.aborted) onText(transcript);
          finish();
        } catch (error) {
          finish(
            error instanceof Error
              ? error.message + " You can keep typing."
              : "Transcription failed. Continue with text.",
          );
        }
      };
      device.start(500);
      const timer = window.setTimeout(stop, seconds * 1000);
      onStart?.();
      setState("recording");
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      finish("Microphone unavailable. Check your browser permissions or continue with text.");
    }
  }
  function cancel() {
    pending.current?.abort();
    pending.current = null;
    stop();
    setState("idle");
    onBusy(false);
  }
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-3">
        {state === "idle" ? (
          <button className={styles.secondary} disabled={expired} onClick={record}>
            <Mic size={16} />
            Record voice
          </button>
        ) : (
          <>
            {state === "recording" ? (
              <button className={styles.primary} onClick={stop}>
                <Square size={15} fill="currentColor" />
                Stop & transcribe
              </button>
            ) : (
              <span role="status" className="flex items-center gap-2 text-sm">
                <LoaderCircle className="motion-safe:animate-spin" size={16} />
                {state === "asking" ? "Waiting for permission…" : "Transcribing…"}
              </span>
            )}
            <button className="min-h-11 text-sm font-bold underline" onClick={cancel}>
              Cancel voice
            </button>
          </>
        )}
        <span className="text-xs text-[#516875]">
          Up to {seconds}s. Stopping sends audio to Groq for transcription. Cancel to discard.
        </span>
      </div>
      {message && (
        <p role="alert" className="text-sm text-[#953e1c]">
          {message}
        </p>
      )}
    </div>
  );
}
