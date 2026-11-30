import {describe, expect, it} from 'vitest'
import {SINGLE_FILE_CRAWLER} from "./crawler";
import descriptorPayload from "./snowcamp27-overflow-talks.json";

/**
 * Extract of snowcamp27 descriptor, where 2 talks are retransmitted in an overflow room: they appear twice in
 * talks[] with the same id, once with isOverflow=false and once with isOverflow=true (in another room)
 */
describe('single-file crawler: overflow talks', () => {
  const MAIN_ROOM_ID = 'st_1770487846070';
  const OVERFLOW_ROOM_ID = 'st_1770487867987';
  const TALK_IDS = ['9OsVFQ3cnIep5plRiZvq', 'fTTBivnSMBo15LAVpsDU'];

  const crawl = async () => {
    const descriptor = SINGLE_FILE_CRAWLER.descriptorParser.parse(descriptorPayload);
    return SINGLE_FILE_CRAWLER.crawlerImpl('snowcamp27', descriptor, {});
  }

  it('keeps main talk (not its overflow) as detailed talk', async () => {
    const fullEvent = await crawl();

    TALK_IDS.forEach(talkId => {
      const detailedTalk = fullEvent.talks.find(talk => talk.id === talkId);
      expect(detailedTalk, `detailed talk ${talkId}`).toBeDefined();
      expect(detailedTalk!.isOverflow).toBe(false);
      expect(detailedTalk!.room?.id).toBe(MAIN_ROOM_ID);
      expect(detailedTalk!.title.startsWith('[OVERFLOW]')).toBe(false);
    });
  })

  it('allocates both main and [OVERFLOW] prefixed overflow talks in schedule', async () => {
    const fullEvent = await crawl();
    const scheduledTalks = fullEvent.daySchedules
      .flatMap(daySchedule => daySchedule.timeSlots)
      .flatMap(timeslot => timeslot.type === 'talks' ? timeslot.talks : []);

    TALK_IDS.forEach(talkId => {
      const talks = scheduledTalks.filter(talk => talk.id === talkId);
      expect(talks.map(talk => ({ isOverflow: talk.isOverflow, roomId: talk.room?.id, prefixed: talk.title.startsWith('[OVERFLOW]') })))
        .toEqual([
          { isOverflow: false, roomId: MAIN_ROOM_ID, prefixed: false },
          { isOverflow: true, roomId: OVERFLOW_ROOM_ID, prefixed: true },
        ]);
    });
  })

  it('keeps main room on speaker talks, without duplicates', async () => {
    const fullEvent = await crawl();

    TALK_IDS.forEach(talkId => {
      const speakerTalks = fullEvent.lineupSpeakers.flatMap(speaker => speaker.talks).filter(talk => talk.id === talkId);
      expect(speakerTalks.length).toBeGreaterThan(0);
      speakerTalks.forEach(speakerTalk => expect(speakerTalk.allocation?.room?.id).toBe(MAIN_ROOM_ID));
      fullEvent.lineupSpeakers.forEach(speaker =>
        expect(speaker.talks.filter(talk => talk.id === talkId).length).toBeLessThanOrEqual(1));
    });
  })
})
