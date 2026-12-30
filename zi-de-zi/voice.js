// The spoken coach. Uses the phone's own Romanian voice; without one it stays silent, because another language would mangle the words.
const synth = window.speechSynthesis;
const romanian = () => synth?.getVoices().find((v) => /^ro\b|^ro[-_]/i.test(v.lang));
synth?.getVoices(); // some phones load the list only after the first question

export const canSpeak = () => Boolean(romanian());

export function hush() {
  clearTimeout(say.timer);
  if (synth?.speaking || synth?.pending) synth.cancel(); // cancelling silence makes some phones swallow the next line
}

/** Says one thing, dropping whatever was still being said. `delay` leaves room for the tone before it. */
export function say(text, delay = 0) {
  hush();
  const speak = () => {
    const voice = romanian();
    if (!voice) return;
    const line = new SpeechSynthesisUtterance(text);
    line.voice = voice;
    line.lang = voice.lang;
    synth.speak(line);
  };
  if (delay) say.timer = setTimeout(speak, delay);
  else speak(); // straight away, so it still counts as part of the tap
}
