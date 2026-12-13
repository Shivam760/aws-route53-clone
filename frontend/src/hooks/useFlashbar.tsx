"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type FlashbarType = "info" | "success" | "warning" | "error";

export interface FlashbarMessage {
  id: string;
  type: FlashbarType;
  header: string;
  content?: string;
}

interface FlashbarContextValue {
  messages: FlashbarMessage[];
  pushMessage: (msg: Omit<FlashbarMessage, "id">) => string;
  dismissMessage: (id: string) => void;
  clearMessages: () => void;
}

const FlashbarContext = createContext<FlashbarContextValue | null>(null);

export function FlashbarProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<FlashbarMessage[]>([]);

  const pushMessage = useCallback((msg: Omit<FlashbarMessage, "id">) => {
    const id = `flash_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setMessages((prev) => [{ ...msg, id }, ...prev.slice(0, 1)]);
    if (msg.type === "success" || msg.type === "info") {
      window.setTimeout(() => {
        setMessages((prev) => prev.filter((item) => item.id !== id));
      }, 6000);
    }
    return id;
  }, []);

  const dismissMessage = useCallback((id: string) => {
    setMessages((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clearMessages = useCallback(() => {
    setMessages([]);
  }, []);

  const value = useMemo(
    () => ({ messages, pushMessage, dismissMessage, clearMessages }),
    [messages, pushMessage, dismissMessage, clearMessages]
  );

  return (
    <FlashbarContext.Provider value={value}>{children}</FlashbarContext.Provider>
  );
}

export function useFlashbar(): FlashbarContextValue {
  const ctx = useContext(FlashbarContext);
  if (!ctx) {
    throw new Error("useFlashbar must be used inside FlashbarProvider");
  }
  return ctx;
}
