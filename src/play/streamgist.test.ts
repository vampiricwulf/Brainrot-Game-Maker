import { describe, expect, it } from 'vitest';
import { streamGist } from './streamgist';

describe('▶ Play’s 📺 On stream fold, closed', () => {
  it('names the two cards, then only what isn’t the default', () => {
    expect(streamGist({})).toBe('“Starting soon” card · Be right back card');
    expect(streamGist({}, { showIt: true })).toBe('“Starting soon” card · 📺 Show it · Be right back card');
    expect(streamGist({ soonText: 'Back in a sec, chat', coverText: 'Snack break', clueCaption: true }, { reduceMotion: true })).toBe(
      '“Back in a sec, chat” · cover “Snack break” · captions on · reduce motion',
    );
  });

  it('a countdown running, the join code hidden with phones on, the RPG caption only with an RPG round', () => {
    expect(streamGist({ hideJoinCode: true, placeCaption: true }, { countdown: '4:12', phones: true })).toBe(
      '“Starting soon” card · countdown 4:12 · Be right back card · join code hidden',
    );
    expect(streamGist({ hideJoinCode: true, placeCaption: true }, { rpg: true })).toBe('“Starting soon” card · Be right back card · captions on');
  });

  it('says the stage still moves while the computer asks for less motion, until Reduce motion is ticked', () => {
    expect(streamGist({}, { osMotion: true })).toBe('“Starting soon” card · Be right back card · full motion, though your computer asks for less');
    expect(streamGist({}, { osMotion: true, reduceMotion: true })).toBe('“Starting soon” card · Be right back card · reduce motion');
  });

  it('says when the answer slides show the question above them', () => {
    expect(streamGist({ questionOnAnswer: true })).toBe('“Starting soon” card · Be right back card · question over answers');
    expect(streamGist({ questionOnAnswer: true, clueCaption: true })).toBe('“Starting soon” card · Be right back card · captions on · question over answers');
  });

  it('long words typed for a card are cut short', () => {
    expect(streamGist({ soonText: 'We are starting very soon, grab a snack and a drink' })).toBe('“We are starting very so…” · Be right back card');
  });
});
