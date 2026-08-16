import { VivaVoiceState } from '../types/index.js';

export type SpeechCallback = (transcript: string, isFinal: boolean) => void;
export type StateCallback = (state: VivaVoiceState) => void;

class VivaSpeechService {
  private recognition: any = null;
  private isListening = false;
  private onSpeechCallback: SpeechCallback | null = null;
  private onStateCallback: StateCallback | null = null;
  private currentVoiceState: VivaVoiceState = 'IDLE';
  private synthesisVoice: SpeechSynthesisVoice | null = null;

  constructor() {
    this.initRecognition();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = () => {
        this.loadVoices();
      };
      this.loadVoices();
    }
  }

  private initRecognition() {
    if (typeof window === 'undefined') return;

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      console.warn('Speech recognition not supported in this browser. Fallback text mode active.');
      return;
    }

    try {
      this.recognition = new SpeechRecognition();
      this.recognition.continuous = true;
      this.recognition.interimResults = true;
      this.recognition.lang = 'en-US';

      this.recognition.onstart = () => {
        this.isListening = true;
        this.setVoiceState('LISTENING');
      };

      this.recognition.onresult = (event: any) => {
        let interimTranscript = '';
        let finalTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalTranscript += transcript;
          } else {
            interimTranscript += transcript;
          }
        }

        if (finalTranscript && this.onSpeechCallback) {
          this.onSpeechCallback(finalTranscript.trim(), true);
        } else if (interimTranscript && this.onSpeechCallback) {
          this.onSpeechCallback(interimTranscript.trim(), false);
        }
      };

      this.recognition.onerror = (event: any) => {
        console.warn('Speech recognition event:', event.error);
        if (event.error === 'not-allowed') {
          this.setVoiceState('ERROR');
        } else if (event.error !== 'no-speech') {
          this.setVoiceState('IDLE');
        }
      };

      this.recognition.onend = () => {
        this.isListening = false;
        if (this.currentVoiceState === 'LISTENING') {
          this.setVoiceState('IDLE');
        }
      };
    } catch (e) {
      console.error('Failed to initialize speech recognition:', e);
    }
  }

  private loadVoices() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const voices = window.speechSynthesis.getVoices();
    // Prefer natural English voices
    this.synthesisVoice =
      voices.find((v) => v.name.includes('Natural') || v.name.includes('Google') || v.name.includes('Samantha')) ||
      voices.find((v) => v.lang.startsWith('en')) ||
      voices[0] ||
      null;
  }

  registerCallbacks(onSpeech: SpeechCallback, onState: StateCallback) {
    this.onSpeechCallback = onSpeech;
    this.onStateCallback = onState;
  }

  startListening(): boolean {
    if (!this.recognition) {
      this.initRecognition();
      if (!this.recognition) {
        this.setVoiceState('ERROR');
        return false;
      }
    }

    try {
      this.stopSpeaking();
      this.recognition.start();
      this.isListening = true;
      this.setVoiceState('LISTENING');
      return true;
    } catch (e) {
      // If already started
      this.isListening = true;
      this.setVoiceState('LISTENING');
      return true;
    }
  }

  stopListening() {
    if (this.recognition && this.isListening) {
      try {
        this.recognition.stop();
      } catch (e) {}
    }
    this.isListening = false;
    if (this.currentVoiceState === 'LISTENING') {
      this.setVoiceState('IDLE');
    }
  }

  toggleListening(): boolean {
    if (this.isListening) {
      this.stopListening();
      return false;
    } else {
      return this.startListening();
    }
  }

  speak(text: string, onEnd?: () => void) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      if (onEnd) onEnd();
      return;
    }

    this.stopSpeaking();

    // Clean markdown formatting before speaking aloud
    const cleanText = text
      .replace(/[*#_`~\[\]]/g, '')
      .replace(/https?:\/\/\S+/g, 'link')
      .trim();

    if (!cleanText) {
      if (onEnd) onEnd();
      return;
    }

    this.setVoiceState('SPEAKING');

    const utterance = new SpeechSynthesisUtterance(cleanText);
    if (this.synthesisVoice) {
      utterance.voice = this.synthesisVoice;
    }
    utterance.rate = 1.05;
    utterance.pitch = 1.0;

    utterance.onend = () => {
      this.setVoiceState('IDLE');
      if (onEnd) onEnd();
    };

    utterance.onerror = () => {
      this.setVoiceState('IDLE');
      if (onEnd) onEnd();
    };

    window.speechSynthesis.speak(utterance);
  }

  stopSpeaking() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (this.currentVoiceState === 'SPEAKING') {
      this.setVoiceState('IDLE');
    }
  }

  setVoiceState(state: VivaVoiceState) {
    this.currentVoiceState = state;
    if (this.onStateCallback) {
      this.onStateCallback(state);
    }
  }

  getState(): VivaVoiceState {
    return this.currentVoiceState;
  }

  getIsListening(): boolean {
    return this.isListening;
  }
}

export const speechService = new VivaSpeechService();
