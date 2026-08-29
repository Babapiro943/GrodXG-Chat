import { GRODXG_AI_UID } from './brandService';
import { ChatMessage } from '../types';

export interface StreamCallbacks {
  onStart?: () => void;
  onChunk: (chunk: string, fullText: string) => void;
  onComplete: (fullText: string) => void;
  onError: (error: Error) => void;
}

/**
 * Stream chat response from GrodXG AI via /api/ai/chat-stream
 */
export const streamAIChatResponse = async (
  prompt: string,
  history: ChatMessage[],
  callbacks: StreamCallbacks
): Promise<void> => {
  try {
    callbacks.onStart?.();

    // Map history to simple role/parts
    const recentHistory = history
      .slice(-12)
      .map((m) => ({
        role: m.senderId === GRODXG_AI_UID ? 'model' : 'user',
        text: m.text || '',
      }))
      .filter((m) => m.text.trim().length > 0);

    const response = await fetch('/api/ai/chat-stream', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        prompt: prompt.trim(),
        history: recentHistory,
      }),
    });

    if (!response.ok || !response.body) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `AI sunucusu yanıt vermedi (${response.status})`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let accumulatedText = '';
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || ''; // keep trailing incomplete line

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || !trimmed.startsWith('data:')) continue;

        const payload = trimmed.replace(/^data:\s*/, '');
        if (payload === '[DONE]') {
          break;
        }

        try {
          const parsed = JSON.parse(payload);
          if (parsed.text) {
            accumulatedText += parsed.text;
            callbacks.onChunk(parsed.text, accumulatedText);
          } else if (parsed.error) {
            throw new Error(parsed.error);
          }
        } catch (jsonErr) {
          // If plain text chunk
          if (payload && !payload.startsWith('{')) {
            accumulatedText += payload;
            callbacks.onChunk(payload, accumulatedText);
          }
        }
      }
    }

    // If buffer still has remaining content
    if (buffer.trim().startsWith('data:')) {
      const payload = buffer.trim().replace(/^data:\s*/, '');
      if (payload && payload !== '[DONE]') {
        try {
          const parsed = JSON.parse(payload);
          if (parsed.text) {
            accumulatedText += parsed.text;
            callbacks.onChunk(parsed.text, accumulatedText);
          }
        } catch (_) {}
      }
    }

    callbacks.onComplete(accumulatedText);
  } catch (err: any) {
    console.warn('GrodXG AI Streaming response:', err?.message || err);
    callbacks.onError(err instanceof Error ? err : new Error(String(err)));
  }
};
