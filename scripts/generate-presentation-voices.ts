import fs from 'node:fs';
import path from 'node:path';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import {
  PRESENTATION_VIDEO_SCENES,
  VIDEO_LANGUAGE_OPTIONS,
  getSceneText,
  getStudioNeuralVoiceId,
  type VideoVoiceGender,
  type VideoVoiceLanguage,
} from '../src/utils/presentationVideoScript.ts';

const OUTPUT_ROOT = path.resolve(process.cwd(), 'public/assets/presentation-voiceovers');
const GENDERS: readonly VideoVoiceGender[] = ['male', 'female'];
const CONCURRENCY = 6;

interface SynthesisJob {
  gender: VideoVoiceGender;
  lang: VideoVoiceLanguage;
  sceneId: string;
  voiceId: string;
  text: string;
  outFile: string;
}

async function synthesizeOne(job: SynthesisJob): Promise<{ bytes: number; voiceId: string }> {
  let lastErr: unknown = null;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const tts = new MsEdgeTTS();
    try {
      await tts.setMetadata(job.voiceId, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
      const { audioStream } = tts.toStream(job.text);
      const chunks: Buffer[] = [];
      for await (const chunk of audioStream) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      const buffer = Buffer.concat(chunks);
      if (buffer.byteLength < 1024) {
        throw new Error(`Too short (${buffer.byteLength} bytes)`);
      }
      fs.mkdirSync(path.dirname(job.outFile), { recursive: true });
      fs.writeFileSync(job.outFile, buffer);
      return { bytes: buffer.byteLength, voiceId: job.voiceId };
    } catch (err) {
      lastErr = err;
      await new Promise((r) => setTimeout(r, 400 * attempt));
    } finally {
      try {
        tts.close();
      } catch {
        // ignore
      }
    }
  }
  throw lastErr ?? new Error(`Failed synthesizing ${job.gender}/${job.lang}/${job.sceneId}`);
}

async function main() {
  const forceRegenerate = process.argv.includes('--force');
  const jobs: SynthesisJob[] = [];

  for (const gender of GENDERS) {
    for (const langOpt of VIDEO_LANGUAGE_OPTIONS) {
      const voiceId = getStudioNeuralVoiceId(langOpt.code, gender);
      for (const scene of PRESENTATION_VIDEO_SCENES) {
        const outFile = path.join(OUTPUT_ROOT, gender, langOpt.code, `${scene.id}.mp3`);
        const copy = getSceneText(scene, langOpt.code);
        jobs.push({
          gender,
          lang: langOpt.code,
          sceneId: scene.id,
          voiceId,
          text: copy.voiceover,
          outFile,
        });
      }
    }
  }

  console.log(
    `[Voiceover Generator] Preparing ${jobs.length} single-voice studio MP3 tracks (8 slides x 8 languages x Male/Female)...`,
  );

  let completed = 0;
  let totalBytes = 0;
  const manifestEntries: Array<{
    gender: VideoVoiceGender;
    lang: VideoVoiceLanguage;
    sceneId: string;
    voiceId: string;
    bytes: number;
  }> = [];

  let cursor = 0;
  const workers = Array.from({ length: CONCURRENCY }, async () => {
    while (cursor < jobs.length) {
      const idx = cursor;
      cursor += 1;
      const job = jobs[idx];

      if (!forceRegenerate && fs.existsSync(job.outFile)) {
        const stat = fs.statSync(job.outFile);
        if (stat.size >= 1024) {
          completed += 1;
          totalBytes += stat.size;
          manifestEntries.push({
            gender: job.gender,
            lang: job.lang,
            sceneId: job.sceneId,
            voiceId: job.voiceId,
            bytes: stat.size,
          });
          continue;
        }
      }

      const res = await synthesizeOne(job);
      completed += 1;
      totalBytes += res.bytes;
      manifestEntries.push({
        gender: job.gender,
        lang: job.lang,
        sceneId: job.sceneId,
        voiceId: res.voiceId,
        bytes: res.bytes,
      });

      if (completed % 16 === 0 || completed === jobs.length) {
        console.log(
          `[Voiceover Generator] ${completed}/${jobs.length} complete (${(totalBytes / 1024 / 1024).toFixed(2)} MB)`,
        );
      }
    }
  });

  await Promise.all(workers);

  fs.mkdirSync(OUTPUT_ROOT, { recursive: true });
  fs.writeFileSync(
    path.join(OUTPUT_ROOT, 'manifest.json'),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        totalFiles: manifestEntries.length,
        totalBytes,
        entries: manifestEntries,
      },
      null,
      2,
    ),
  );

  console.log(
    `[Voiceover Generator] DONE! ${manifestEntries.length}/${jobs.length} consistent studio MP3 files ready (${(totalBytes / 1024 / 1024).toFixed(2)} MB).`,
  );
}

main().catch((err) => {
  console.error('[Voiceover Generator] Fatal error:', err);
  process.exit(1);
});
