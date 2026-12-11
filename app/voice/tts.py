import json, re, sys, os, base64, copy
import numpy as np, soundfile as sf, librosa, torch, jiwer
from chatterbox.tts import ChatterboxTTS
from faster_whisper import WhisperModel
from num2words import num2words
L = json.loads(base64.b64decode(open("lines.b64").read()))
part, parts = int(sys.argv[1]), int(sys.argv[2])
mine = [l for i, l in enumerate(L) if i % parts == part]
torch.set_num_threads(4)
tts = ChatterboxTTS.from_pretrained(device="cpu")
asr = WhisperModel("small.en", device="cpu", compute_type="int8")
def norm(s):
    s = s.lower().replace("-", " ")
    s = re.sub(r"\d+", lambda m: " " + num2words(int(m.group())) + " ", s)
    return re.sub(r"[^a-z ]", " ", s.replace("-", " ")).split()
def trim(y, sr):
    _, idx = librosa.effects.trim(y, top_db=38); pad = int(0.06 * sr); return y[max(0, idx[0] - pad): idx[1] + pad]
os.makedirs("out", exist_ok=True)
for l in mine:
    ref = l.get("check", l["text"]); best = None
    for take in range(3):
        torch.manual_seed(take * 7 + len(l["key"]))
        w = tts.generate(l["say"], audio_prompt_path="ref.wav", exaggeration=l["emo"], cfg_weight=max(0.25, 0.5 - 0.2 * l["emo"]), temperature=0.8)
        y = trim(w.squeeze(0).numpy(), tts.sr)
        segs, _ = asr.transcribe(librosa.resample(y, orig_sr=tts.sr, target_sr=16000), language="en")
        hyp = " ".join(s.text for s in segs); hn = norm(hyp)
        if "check" in l: hn = hn[-len(norm(ref)):]
        e = jiwer.wer(" ".join(norm(ref)), " ".join(hn) or "x")
        print(l["key"], "take", take, "wer", round(e, 3), flush=True)
        if best is None or e < best[0]: best = (e, y)
        if e <= 0.05: break
    y = best[1] / max(1e-6, np.abs(best[1]).max()) * 0.92
    sf.write(f"out/{l['key']}.wav", y, tts.sr, subtype="PCM_16")
    print(f"::warning::{l['key']} wer {best[0]:.2f} dur {len(y) / tts.sr:.2f}", flush=True)
