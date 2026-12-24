import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_VIDEO_LANGUAGE,
  PRESENTATION_VIDEO_SCENES,
  SCENE_VOICE_HOLD_OUT_SEC,
  SCENE_VOICE_LEAD_IN_SEC,
  TOTAL_PRESENTATION_VIDEO_SECONDS,
  VIDEO_LANGUAGE_OPTIONS,
  buildDynamicVideoTimeline,
  estimateWavDurationSec,
  findVideoSceneById,
  formatVideoClock,
  DEFAULT_VIDEO_VOICE_GENDER,
  getCanvasDimensionsForOrientation,
  getSceneText,
  getStaticVoiceoverUrl,
  getStudioNeuralVoiceId,
  getStudioPersonaLabel,
  getTranslateTtsLangCode,
  isValidVideoVoiceGender,
  isValidVideoVoiceLanguage,
  resolveDefaultVideoLanguageForCountry,
  resolveDynamicVideoSceneAtTime,
  resolveVideoSceneAtTime,
  splitCaptionForProgress,
  splitVoiceoverIntoTtsChunks,
} from './presentationVideoScript';

test('presentation video storyboard has 8 contiguous scenes totaling 76 seconds across all 8 languages', () => {
  assert.equal(PRESENTATION_VIDEO_SCENES.length, 8);
  assert.equal(TOTAL_PRESENTATION_VIDEO_SECONDS, 76);
  assert.equal(DEFAULT_VIDEO_LANGUAGE, 'en-US');
  assert.equal(VIDEO_LANGUAGE_OPTIONS.length, 8);

  let expectedStart = 0;
  for (let i = 0; i < PRESENTATION_VIDEO_SCENES.length; i += 1) {
    const scene = PRESENTATION_VIDEO_SCENES[i];
    assert.equal(scene.index, i + 1);
    assert.equal(scene.startSec, expectedStart);
    assert.ok(scene.endSec > scene.startSec, `Scene ${scene.id} must have positive duration`);
    expectedStart = scene.endSec;

    for (const opt of VIDEO_LANGUAGE_OPTIONS) {
      const copy = getSceneText(scene, opt.code);
      assert.ok(copy.headline.trim().length > 5, `${scene.id} missing headline in ${opt.code}`);
      assert.ok(copy.voiceover.trim().length > 20, `${scene.id} missing voiceover in ${opt.code}`);
      assert.ok(copy.subline.trim().length > 10, `${scene.id} missing subline in ${opt.code}`);
    }
  }
  assert.equal(expectedStart, 76);
});

test('resolveDefaultVideoLanguageForCountry maps every region and defaults to English (US)', () => {
  assert.equal(resolveDefaultVideoLanguageForCountry('US'), 'en-US');
  assert.equal(resolveDefaultVideoLanguageForCountry('GB'), 'en-GB');
  assert.equal(resolveDefaultVideoLanguageForCountry('IN'), 'hi-IN');
  assert.equal(resolveDefaultVideoLanguageForCountry('EU'), 'de-DE');
  assert.equal(resolveDefaultVideoLanguageForCountry('JP'), 'ja-JP');
  assert.equal(resolveDefaultVideoLanguageForCountry('CH'), 'de-CH');
  assert.equal(resolveDefaultVideoLanguageForCountry('GLOBAL'), 'en-US');
  assert.equal(resolveDefaultVideoLanguageForCountry(undefined), 'en-US');

  assert.equal(isValidVideoVoiceLanguage('en-US'), true);
  assert.equal(isValidVideoVoiceLanguage('hi-IN'), true);
  assert.equal(isValidVideoVoiceLanguage('ja-JP'), true);
  assert.equal(isValidVideoVoiceLanguage('invalid-lang'), false);
});

test('resolveVideoSceneAtTime, canvas dimensions, and clock formatting behave accurately', () => {
  const beforeStart = resolveVideoSceneAtTime(-5);
  assert.equal(beforeStart.clampedTimeSec, 0);
  assert.equal(beforeStart.scene.id, 'hero-hook');

  const midGem = resolveVideoSceneAtTime(32);
  assert.equal(midGem.scene.id, 'gem-selection');
  assert.equal(midGem.sceneProgress, 0.5);

  const pastEnd = resolveVideoSceneAtTime(120);
  assert.equal(pastEnd.clampedTimeSec, 76);
  assert.equal(pastEnd.scene.id, 'motivational-cta');

  assert.deepEqual(getCanvasDimensionsForOrientation('horizontal'), { width: 1280, height: 720 });
  assert.deepEqual(getCanvasDimensionsForOrientation('vertical'), { width: 720, height: 1280 });
  assert.equal(findVideoSceneById('gem-selection')?.index, 4);
  assert.equal(findVideoSceneById('does-not-exist'), undefined);

  assert.equal(formatVideoClock(0), '00:00');
  assert.equal(formatVideoClock(76), '01:16');
});

test('buildDynamicVideoTimeline expands each part to fit 100% of measured voiceover without truncation', () => {
  const measured: Record<string, number> = {
    'hero-hook': 12.4,
    'retail-problem': 14.1,
    'five-layer-pipeline': 15.8,
    'gem-selection': 17.2,
    'lower-circuit': 16.5,
    'three-stage-exit': 13.6,
    'super-brain': 16.9,
    'motivational-cta': 14.0,
  };

  const timeline = buildDynamicVideoTimeline(measured, 'hi-IN');
  assert.equal(timeline.slots.length, 8);
  assert.ok(timeline.totalDurationSec > 125, 'Total Hindi duration must expand beyond fixed 76s');

  let prevEnd = 0;
  for (const slot of timeline.slots) {
    assert.equal(slot.hasMeasuredVoice, true);
    assert.equal(slot.startSec, prevEnd);
    const minRequired =
      measured[slot.scene.id] + SCENE_VOICE_LEAD_IN_SEC + SCENE_VOICE_HOLD_OUT_SEC;
    assert.ok(
      slot.durationSec >= minRequired - 0.02,
      `Part ${slot.partNumber} must never cut off voiceover`,
    );
    prevEnd = slot.endSec;
  }
  assert.equal(timeline.totalDurationSec, prevEnd);

  const part4 = timeline.slots[3];
  const midPart4 = resolveDynamicVideoSceneAtTime(
    part4.startSec + part4.leadInSec + part4.voiceDurationSec / 2,
    timeline,
  );
  assert.equal(midPart4.partNumber, 4);
  assert.equal(midPart4.scene.id, 'gem-selection');
  assert.ok(midPart4.voiceProgress > 0.45 && midPart4.voiceProgress < 0.55);
});

test('estimateWavDurationSec and splitCaptionForProgress work for Latin, Hindi, and Japanese scripts', () => {
  // 24kHz 16-bit mono = 48,000 bytes/sec
  assert.equal(estimateWavDurationSec(44 + 48000 * 12), 12);
  assert.equal(estimateWavDurationSec(20), 0);

  const hiSplit = splitCaptionForProgress('बाज़ार भावनाओं को नहीं अनुशासन को इनाम देता है।', 0.5);
  assert.ok(hiSplit.spoken.length > 0 && hiSplit.upcoming.length > 0);
  assert.equal(`${hiSplit.spoken} ${hiSplit.upcoming}`, 'बाज़ार भावनाओं को नहीं अनुशासन को इनाम देता है।');

  const jaSplit = splitCaptionForProgress('市場が報いるのは感情ではなく規律です。', 0.5);
  assert.ok(jaSplit.spoken.length > 0 && jaSplit.upcoming.length > 0);
  assert.equal(`${jaSplit.spoken}${jaSplit.upcoming}`, '市場が報いるのは感情ではなく規律です。');
});

test('splitVoiceoverIntoTtsChunks preserves 100% of narration across all 8 scenes and languages under chunk cap', () => {
  assert.equal(getTranslateTtsLangCode('en-US'), 'en-US');
  assert.equal(getTranslateTtsLangCode('hi-IN'), 'hi');
  assert.equal(getTranslateTtsLangCode('hinglish'), 'hi');
  assert.equal(getTranslateTtsLangCode('ja-JP'), 'ja');
  assert.equal(getTranslateTtsLangCode('de-CH'), 'de');

  for (const scene of PRESENTATION_VIDEO_SCENES) {
    for (const opt of VIDEO_LANGUAGE_OPTIONS) {
      const voiceover = getSceneText(scene, opt.code).voiceover;
      const chunks = splitVoiceoverIntoTtsChunks(voiceover, 165);
      assert.ok(chunks.length >= 1, `${scene.id} ${opt.code} must produce at least 1 chunk`);
      for (const ch of chunks) {
        assert.ok(
          ch.length <= 165,
          `${scene.id} ${opt.code} chunk exceeded 165 chars (${ch.length})`,
        );
      }
      const rejoined = chunks.join(opt.code === 'ja-JP' ? '' : ' ').replace(/\s+/g, '');
      const originalCompact = voiceover.replace(/\s+/g, '');
      assert.equal(
        rejoined,
        originalCompact,
        `${scene.id} ${opt.code} chunking lost or altered narration characters`,
      );
    }
  }
});

test('single-voice gender lock guarantees distinct Male and Female studio neural voices for every language', () => {
  assert.equal(DEFAULT_VIDEO_VOICE_GENDER, 'male');
  assert.equal(isValidVideoVoiceGender('male'), true);
  assert.equal(isValidVideoVoiceGender('female'), true);
  assert.equal(isValidVideoVoiceGender('mixed'), false);

  for (const opt of VIDEO_LANGUAGE_OPTIONS) {
    const maleId = getStudioNeuralVoiceId(opt.code, 'male');
    const femaleId = getStudioNeuralVoiceId(opt.code, 'female');
    assert.ok(maleId.endsWith('Neural'), `${opt.code} male voice must be a Neural voice`);
    assert.ok(femaleId.endsWith('Neural'), `${opt.code} female voice must be a Neural voice`);
    assert.notEqual(maleId, femaleId, `${opt.code} male and female voices must be distinct`);
    assert.ok(getStudioPersonaLabel(opt.code, 'male').includes('Male'));
    assert.ok(getStudioPersonaLabel(opt.code, 'female').includes('Female'));
    assert.equal(
      getStaticVoiceoverUrl(opt.code, 'hero-hook', 'male'),
      `/assets/presentation-voiceovers/male/${opt.code}/hero-hook.mp3`,
    );
  }
});


