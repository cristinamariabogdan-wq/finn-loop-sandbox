// The spoken coach. Uses the phone's own Romanian voice; without one it stays silent, because another language would mangle the words.
const synth = window.speechSynthesis;
const PATIENCE = 6000; // how long a line may wait for the phone to load its voices
const openedAt = Date.now();
const voices = () => synth?.getVoices() ?? [];
const romanian = () => voices().find((v) => /^ro\b|^ro[-_]/i.test(v.lang));
let timer = 0;
voices(); // the first question makes the phone start loading its list

/** While the list is still loading, assumes there is a voice, so nobody is told otherwise too early. */
export const canSpeak = () => Boolean(romanian() || (synth && !voices().length && Date.now() - openedAt < PATIENCE));

export function hush() {
  clearTimeout(timer);
  if (synth?.speaking || synth?.pending) synth.cancel();
}

/** Says one thing, dropping whatever was still being said. `delay` leaves room for the tone before it. */
export function say(text, delay = 0) {
  hush();
  if (!synth) return;
  const giveUp = Date.now() + delay + PATIENCE;
  const speak = () => {
    const voice = romanian();
    if (voice) {
      const line = new SpeechSynthesisUtterance(text);
      line.voice = voice;
      line.lang = voice.lang;
      synth.speak(line);
    } else if (!voices().length && Date.now() < giveUp) {
      timer = setTimeout(speak, 150);
    }
  };
  if (!delay && !voices().length) {
    // Phones allow speech only after a line started by a tap; an empty one keeps that permission while the voices load.
    synth.speak(new SpeechSynthesisUtterance(""));
  }
  if (delay) timer = setTimeout(speak, delay);
  else speak();
}
