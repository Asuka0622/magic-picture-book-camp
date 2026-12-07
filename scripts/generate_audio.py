"""
全剧 24kHz 单声道 MP3 音频一键合成脚本
- 五声音阶点数音效 scale_1..10.mp3、wood_snap.mp3、gentle_bounce.mp3
- 四季轻缓五声水墨循环 BGM（春/夏/秋/冬）
- 15 只动物温柔听音定位提示音效
- 系统语音（萤火虫代劳、15 分钟远眺、30 分钟交还手机）+ 60 关双语完整句配音（Windows System.Speech + ffmpeg 24kHz Mono MP3）
"""
import json
import math
import os
import struct
import subprocess
import tempfile
import wave

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CURRICULUM_PATH = os.path.join(ROOT_DIR, "src", "configs", "curriculum_60.json")
SAMPLE_RATE = 24000


def write_wav(path, samples):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with wave.open(path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        frames = bytearray()
        for s in samples:
            clamped = max(-0.98, min(0.98, s))
            frames.extend(struct.pack("<h", int(clamped * 32767)))
        wf.writeframes(frames)


def wav_to_mp3(wav_path, mp3_path, bitrate="32k"):
    os.makedirs(os.path.dirname(mp3_path), exist_ok=True)
    cmd = [
        "ffmpeg", "-y", "-loglevel", "error",
        "-i", wav_path,
        "-ar", "24000",
        "-ac", "1",
        "-b:a", bitrate,
        mp3_path,
    ]
    subprocess.run(cmd, check=True)


def synth_plucked_note(freq, duration=0.42, volume=0.55):
    n = int(SAMPLE_RATE * duration)
    out = []
    for i in range(n):
        t = i / SAMPLE_RATE
        attack = min(1.0, t / 0.008)
        decay = math.exp(-t * 6.5)
        sig = (
            math.sin(2 * math.pi * freq * t) * 0.72
            + math.sin(2 * math.pi * freq * 2.0 * t) * 0.20 * math.exp(-t * 9.0)
            + math.sin(2 * math.pi * freq * 3.0 * t) * 0.08 * math.exp(-t * 14.0)
        )
        out.append(sig * attack * decay * volume)
    return out


def synth_wood_snap():
    n = int(SAMPLE_RATE * 0.14)
    out = []
    for i in range(n):
        t = i / SAMPLE_RATE
        env = math.exp(-t * 32.0)
        sig = math.sin(2 * math.pi * 680 * t) * 0.65 + math.sin(2 * math.pi * 1120 * t) * 0.35
        out.append(sig * env * 0.65)
    return out


def synth_gentle_bounce():
    n = int(SAMPLE_RATE * 0.24)
    out = []
    for i in range(n):
        t = i / SAMPLE_RATE
        freq = 320 - 110 * (t / 0.24)
        env = min(1.0, t / 0.01) * math.exp(-t * 10.5)
        out.append(math.sin(2 * math.pi * freq * t) * env * 0.5)
    return out


def synth_animal_cue(animal_idx):
    # 每种动物对应一组独特柔和的双音/三音自然听音提示，便于幼儿凭声定位
    pentatonic = [392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0]
    f1 = pentatonic[animal_idx % len(pentatonic)]
    f2 = pentatonic[(animal_idx + 2) % len(pentatonic)]
    n = int(SAMPLE_RATE * 0.48)
    out = [0.0] * n
    n1 = synth_plucked_note(f1, 0.28, 0.48)
    n2 = synth_plucked_note(f2, 0.30, 0.52)
    for i, v in enumerate(n1):
        out[i] += v
    offset = int(SAMPLE_RATE * 0.16)
    for i, v in enumerate(n2):
        if offset + i < n:
            out[offset + i] += v
    return out


def synth_season_bgm(season_key):
    # 8 秒舒缓中国五声循环 BGM
    patterns = {
        "spring": [261.63, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66, 329.63],
        "summer": [293.66, 392.0, 440.0, 523.25, 440.0, 392.0, 329.63, 293.66],
        "autumn": [220.0, 261.63, 329.63, 392.0, 329.63, 293.66, 261.63, 220.0],
        "winter": [261.63, 293.66, 392.0, 523.25, 440.0, 392.0, 329.63, 261.63],
    }
    notes = patterns[season_key]
    dur = 8.0
    n = int(SAMPLE_RATE * dur)
    out = [0.0] * n
    step = dur / len(notes)
    for idx, freq in enumerate(notes):
        start = int(idx * step * SAMPLE_RATE)
        pluck = synth_plucked_note(freq, 1.15, 0.24)
        for i, v in enumerate(pluck):
            pos = (start + i) % n
            out[pos] += v
    # 柔和低音铺底
    base_freq = notes[0] * 0.5
    for i in range(n):
        t = i / SAMPLE_RATE
        out[i] += math.sin(2 * math.pi * base_freq * t) * 0.08 * (0.7 + 0.3 * math.sin(2 * math.pi * t / dur))
    return out


def batch_generate_tts(jobs, tmp_dir):
    """单次 PowerShell 调用批量输出全部中英文 WAV，再由 ffmpeg 转 24kHz 单声道 MP3。"""
    manifest_path = os.path.join(tmp_dir, "tts_jobs.json")
    ps_script_path = os.path.join(tmp_dir, "run_tts.ps1")

    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(jobs, f, ensure_ascii=False)

    ps_code = r"""
param([string]$ManifestPath)
Add-Type -AssemblyName System.Speech
$jobs = Get-Content -Raw -Encoding UTF8 $ManifestPath | ConvertFrom-Json
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
$voices = $synth.GetInstalledVoices() | ForEach-Object { $_.VoiceInfo }
$zhVoice = ($voices | Where-Object { $_.Culture.Name -like 'zh*' } | Select-Object -First 1).Name
$enVoice = ($voices | Where-Object { $_.Culture.Name -like 'en*' } | Select-Object -First 1).Name

foreach ($job in $jobs) {
  if ($job.lang -eq 'en' -and $enVoice) {
    $synth.SelectVoice($enVoice)
    $synth.Rate = -2
  } elseif ($zhVoice) {
    $synth.SelectVoice($zhVoice)
    $synth.Rate = -1
  }
  $synth.SetOutputToWaveFile($job.wav)
  $synth.Speak($job.text)
}
$synth.SetOutputToNull()
$synth.Dispose()
"""
    with open(ps_script_path, "w", encoding="utf-8") as f:
        f.write(ps_code)

    subprocess.run(
        ["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", ps_script_path, manifest_path],
        check=True,
    )

    for job in jobs:
        wav_to_mp3(job["wav"], job["mp3"], bitrate="32k")


def main():
    with open(CURRICULUM_PATH, "r", encoding="utf-8") as f:
        curriculum = json.load(f)

    with tempfile.TemporaryDirectory() as tmp_dir:
        # 1. 通用音效：五声音阶 1..10 + 吸附/回弹
        scale_freqs = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98, 1760.0]
        sfx_dir = os.path.join(ROOT_DIR, "assets", "audio", "sfx")
        for idx, freq in enumerate(scale_freqs, start=1):
            wav_p = os.path.join(tmp_dir, f"scale_{idx}.wav")
            write_wav(wav_p, synth_plucked_note(freq, 0.36, 0.58))
            wav_to_mp3(wav_p, os.path.join(sfx_dir, f"scale_{idx}.mp3"))

        for name, samples in [("wood_snap", synth_wood_snap()), ("gentle_bounce", synth_gentle_bounce())]:
            wav_p = os.path.join(tmp_dir, f"{name}.wav")
            write_wav(wav_p, samples)
            wav_to_mp3(wav_p, os.path.join(sfx_dir, f"{name}.mp3"))

        # 2. 四季轻缓五声 BGM
        bgm_targets = {
            "spring": os.path.join(ROOT_DIR, "assets", "audio", "bgm_spring.mp3"),
            "summer": os.path.join(ROOT_DIR, "subpackages", "sub_summer", "audio", "bgm_summer.mp3"),
            "autumn": os.path.join(ROOT_DIR, "subpackages", "sub_autumn", "audio", "bgm_autumn.mp3"),
            "winter": os.path.join(ROOT_DIR, "subpackages", "sub_winter", "audio", "bgm_winter.mp3"),
        }
        for season_key, mp3_p in bgm_targets.items():
            wav_p = os.path.join(tmp_dir, f"bgm_{season_key}.wav")
            write_wav(wav_p, synth_season_bgm(season_key))
            wav_to_mp3(wav_p, mp3_p, bitrate="32k")

        # 3. 准备全部 TTS 任务 + 60 关动物听音定位 SFX
        tts_jobs = [
            {
                "lang": "zh",
                "text": "没关系，小萤火虫来帮你一起完成啦！",
                "wav": os.path.join(tmp_dir, "firefly_assist.wav"),
                "mp3": os.path.join(sfx_dir, "firefly_assist.mp3"),
            },
            {
                "lang": "zh",
                "text": "我们玩了好一会儿啦，跟着小鸟看看远处的绿树，休息二十秒吧！",
                "wav": os.path.join(tmp_dir, "eye_rest_20s.wav"),
                "mp3": os.path.join(sfx_dir, "eye_rest_20s.mp3"),
            },
            {
                "lang": "zh",
                "text": "小动物们要休息啦，快把手机送回给爸爸妈妈吧！",
                "wav": os.path.join(tmp_dir, "handoff_to_parent.wav"),
                "mp3": os.path.join(sfx_dir, "handoff_to_parent.mp3"),
            },
        ]

        seen_sfx = set()
        for ch in curriculum["chapters"]:
            cid = ch["chapter_id"]
            # 动物听音定位 SFX
            sfx_rel = ch["english"]["sfx"]
            if sfx_rel not in seen_sfx:
                seen_sfx.add(sfx_rel)
                animal_num = int(ch["animal"]["id"].split("_")[1])
                wav_p = os.path.join(tmp_dir, f"sfx_{cid}.wav")
                write_wav(wav_p, synth_animal_cue(animal_num - 1))
                wav_to_mp3(wav_p, os.path.join(ROOT_DIR, sfx_rel), bitrate="32k")

            # 英语完整短语（去除 /p/ 音标斜杠防止英文 TTS 读出 slash）
            raw_en = ch["english"]["phrase"]
            spoken_en = raw_en.replace("/", "").replace("!", "! ")
            tts_jobs.append({
                "lang": "en",
                "text": spoken_en,
                "wav": os.path.join(tmp_dir, f"{cid}_en.wav"),
                "mp3": os.path.join(ROOT_DIR, ch["english"]["voice"]),
            })

            # 中文造物汉字与词组
            hz = ch["hanzi"]["char"]
            w1, w2 = ch["hanzi"]["words"]
            tts_jobs.append({
                "lang": "zh",
                "text": f"{hz}，{w1}，{w2}。",
                "wav": os.path.join(tmp_dir, f"{cid}_zh.wav"),
                "mp3": os.path.join(ROOT_DIR, ch["hanzi"]["voice"]),
            })

        print(f"[INFO] Synthesizing {len(tts_jobs)} TTS clips + {len(seen_sfx)} animal cues + 16 SFX/BGM...")
        batch_generate_tts(tts_jobs, tmp_dir)
        print(f"[DONE] All {len(tts_jobs) + len(seen_sfx) + 16} 24kHz mono MP3 audio assets generated!")


if __name__ == "__main__":
    main()
