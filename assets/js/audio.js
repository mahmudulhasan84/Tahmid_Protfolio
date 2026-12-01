/**
 * Web Audio API Sound Effects & Ambience
 * কোনো বাহ্যিক অডিও ফাইলের প্রয়োজন নেই — সম্পূর্ণ সিন্থেসাইজড ও পারফেক্ট সাউন্ড
 */

class SoundManager {
  constructor() {
    this.ctx = null;
    this.isMuted = false; // ডিফল্টভাবে আনমিউট থাকে যাতে ব্যবহারকারীর ইন্টারঅ্যাকশনে শব্দ বাজে
    this.masterGain = null;
    this.lastTickTime = 0;
  }

  init() {
    if (this.ctx) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioContext();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.18;
      this.masterGain.connect(this.ctx.destination);
    } catch (e) {
      console.warn("AudioContext unsupported", e);
    }
  }

  unlockAudio() {
    this.init();
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume();
    }
    if (this.masterGain && this.masterGain.gain.value === 0) {
      this.masterGain.gain.value = 0.18;
    }
  }

  toggleMute() {
    this.init();
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume();
    }
    this.isMuted = !this.isMuted;
    if (this.masterGain) {
      this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : 0.18, this.ctx.currentTime);
    }
    return !this.isMuted;
  }

  // রোটেশন বা চাকার টিক সাউন্ড
  playTick(frequency = 520) {
    if (this.isMuted || !this.ctx) return;
    const now = performance.now();
    if (now - this.lastTickTime < 45) return; // থ্রটলিং
    this.lastTickTime = now;

    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(frequency, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(120, this.ctx.currentTime + 0.04);

      gain.gain.setValueAtTime(0.08, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.04);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start();
      osc.stop(this.ctx.currentTime + 0.04);
    } catch (e) {}
  }

  // সিলেকশন ও ওপেনিং সাউন্ড
  playSelect() {
    if (this.isMuted || !this.ctx) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "triangle";
      osc.frequency.setValueAtTime(320, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(640, this.ctx.currentTime + 0.12);

      gain.gain.setValueAtTime(0.12, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.15);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start();
      osc.stop(this.ctx.currentTime + 0.15);
    } catch (e) {}
  }

  // ড্রয়ার বা মডাল ওপেন হলে সুইশ সাউন্ড
  playSwoosh() {
    if (this.isMuted || !this.ctx) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(180, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(440, this.ctx.currentTime + 0.18);

      gain.gain.setValueAtTime(0.06, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.2);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start();
      osc.stop(this.ctx.currentTime + 0.2);
    } catch (e) {}
  }

  // তাহমিদ ও ওয়ার্ল্ড লেখার সাউন্ড
  playTahmidWorldSound(type = 'tahmid') {
    this.unlockAudio();
    if (!this.ctx) return;
    
    // Tahmid: Uplifting bright arpeggio; World: Deep resonant chord
    const freqs = type === 'tahmid' 
      ? [329.63, 392.00, 493.88, 659.25, 783.99, 987.77] // E minor pentatonic shimmer
      : [261.63, 329.63, 392.00, 523.25, 659.25]; // C major bright chord
      
    freqs.forEach((f, idx) => {
      setTimeout(() => {
        try {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(f, this.ctx.currentTime);
          osc.frequency.exponentialRampToValueAtTime(f * 1.04, this.ctx.currentTime + 0.28);
          
          gain.gain.setValueAtTime(0.14, this.ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.32);
          
          osc.connect(gain);
          gain.connect(this.masterGain || this.ctx.destination);
          
          osc.start();
          osc.stop(this.ctx.currentTime + 0.32);
        } catch (e) {}
      }, idx * 42);
    });
  }
}

window.soundManager = new SoundManager();

// প্রথম যেকোনো ইউজার ইন্টারঅ্যাকশনে (ক্লিক, পয়েন্টার, টাচ) অডিও কনটেক্সট স্বয়ংক্রিয়ভাবে আনলক করা
if (typeof window !== "undefined") {
  const unlockEvents = ['pointerdown', 'click', 'touchstart', 'keydown', 'mouseenter'];
  const unlockHandler = () => {
    if (window.soundManager) window.soundManager.unlockAudio();
  };
  unlockEvents.forEach(evt => {
    window.addEventListener(evt, unlockHandler, { passive: true });
  });
}
