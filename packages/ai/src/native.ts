import type { AIAPI, VoiceTool } from '@lean/shared';
import { parseCommand } from './commands';

export interface NativeSpeechPlugin {
  getAvailability(): Promise<{ speech: boolean; tts: boolean; microphone: string; offlineSpeechGuaranteed: boolean }>;
  startListening(options?: { language?: string }): Promise<void>;
  stopListening(): Promise<void>;
  speak(options: { text: string }): Promise<void>;
  stopSpeaking(): Promise<void>;
  addListener(event: 'speechResult', listener: (event: { text: string; isFinal: boolean }) => void): Promise<{ remove(): Promise<void> }>;
  addListener(event: 'speechError', listener: (event: { code: number; message: string }) => void): Promise<{ remove(): Promise<void> }>;
}
export type NativeVoiceEvents = {
  transcript(text: string, isFinal: boolean): void;
  text(text: string): void;
  proposal(tool: VoiceTool): void;
  error(message: string): void;
};

/** Inject registerPlugin<NativeSpeechPlugin>('LeanNative') from the native UI adapter.
 * Recognition availability is not a guarantee of offline language support.
 * Only explicit UI approval may execute emitted mutation proposals.
 */
export function createNativeVoice(native: NativeSpeechPlugin, ai: AIAPI, events: NativeVoiceEvents, options: {
  summary?: () => Promise<string>;
  read?: (tool: Extract<VoiceTool, { type: 'read' }>) => Promise<string>;
} = {}) {
  let generation = 0;
  let active = false;
  let listeners: { remove(): Promise<void> }[] = [];
  async function handle(text: string, current: number) {
    const tool = parseCommand(text);
    if (tool.type === 'read' && options.read) {
      const answer = await options.read(tool);
      if (current !== generation) return;
      events.text(answer);
      if ((await native.getAvailability()).tts && current === generation) await native.speak({ text: answer });
    } else if (tool.type !== 'unknown') {
      if (current === generation) events.proposal(tool);
    } else {
      const summary = await options.summary?.();
      if (current !== generation) return;
      const response = await ai.run({ id: crypto.randomUUID(), task: 'coach_text', input: { text, summary }, neverSendPhotos: false });
      if (current !== generation) return;
      if (!response.ok || !('proposals' in response.result)) {
        events.error('Coach unavailable; local commands and text logging remain available');
        return;
      }
      events.text(response.result.text);
      for (const proposal of response.result.proposals) if (proposal.type !== 'unknown') events.proposal(proposal);
      if ((await native.getAvailability()).tts && current === generation) await native.speak({ text: response.result.text });
    }
  }
  async function stop() {
    generation++;
    active = false;
    const previous = listeners;
    listeners = [];
    await Promise.allSettled([native.stopListening(), native.stopSpeaking(), ...previous.map(listener => listener.remove())]);
  }
  return {
    availability: () => native.getAvailability(),
    async start(language?: string) {
      await stop();
      const current = generation;
      const available = await native.getAvailability();
      if (current !== generation) return;
      if (!available.speech) throw new Error('Android speech recognition unavailable; use text');
      active = true;
      try {
        const resultListener = await native.addListener('speechResult', event => {
          if (!active || current !== generation) return;
          events.transcript(event.text, event.isFinal);
          if (event.isFinal) { active = false; void handle(event.text, current).catch(() => {
            if (current === generation) events.error('Voice unavailable; retry or use text');
          }); }
        });
        if (current !== generation) { await resultListener.remove(); return; }
        listeners.push(resultListener);
        const errorListener = await native.addListener('speechError', () => {
          if (active && current === generation) { active = false; events.error('Speech recognition ended; retry or use text'); }
        });
        if (current !== generation) { await errorListener.remove(); return; }
        listeners.push(errorListener);
        await native.stopSpeaking();
        if (current !== generation) return;
        await native.startListening({ language });
        if (current !== generation) await native.stopListening();
      } catch (error) { await stop(); throw error; }
    },
    stop,
    close: stop,
    async speak(text: string) { if (!(await native.getAvailability()).tts) throw new Error('Android speech output unavailable'); await native.speak({ text }); },
    interrupt: () => native.stopSpeaking(),
  };
}
