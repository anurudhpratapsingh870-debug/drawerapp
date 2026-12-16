import test from 'node:test';
import assert from 'node:assert/strict';
import { canvasAudio } from './canvasAudioEngine';

test('canvasAudio handles mute toggle idempotently', () => {
  const initialMute = canvasAudio.isMuted();
  canvasAudio.toggleMute();
  assert.equal(canvasAudio.isMuted(), !initialMute);
  canvasAudio.setMuted(initialMute);
  assert.equal(canvasAudio.isMuted(), initialMute);
});

test('canvasAudio safe execution in non-browser Node runtime does not throw', () => {
  assert.doesNotThrow(() => {
    canvasAudio.play('thud');
    canvasAudio.play('snap');
    canvasAudio.play('pop');
    canvasAudio.play('clap');
    canvasAudio.play('crumple');
    canvasAudio.play('bell');
  });
});

test('canvasAudio Lo-Fi toggle in headless environment degrades gracefully', () => {
  assert.doesNotThrow(() => {
    canvasAudio.startLoFi();
    assert.equal(canvasAudio.isLoFiPlaying(), false); // in Node window.AudioContext is undefined
    canvasAudio.stopLoFi();
  });
});
