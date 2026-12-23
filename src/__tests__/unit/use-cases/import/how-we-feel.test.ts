import { describe, expect, it } from "vitest";
import { ImportFeelingsSchema } from "@/lib/validators/import";
import { parseCsv } from "@/use-cases/import/csv";
import { feelingGroup } from "@/use-cases/import/feelings";
import { readHowWeFeel } from "@/use-cases/import/how-we-feel";

const HEADER =
  "Date,Mood,Mood Key,Tags (People),Tags Key (People),Tags (Places),Tags Key (Places),Tags (Events),Tags Key (Events),Exercise,Sleep,Menstrual,Steps,Meditation,Weather,Temperature (F),Water (cups),Caffeine (mg),Alcoholic Drinks,Notes,Reflections,Takeaways";

const line = (values: Record<string, string>) =>
  HEADER.split(",").map((name) => {
    const value = values[name] ?? "";
    return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
  }).join(",");
const file = (...rows: Record<string, string>[]) => [HEADER, ...rows.map(line)].join("\n");
const read = (rows: Record<string, string>[], dayStartsAt = 0) => readHowWeFeel(file(...rows), dayStartsAt);

describe("parseCsv", () => {
  it("keeps commas, doubled quotes and line breaks inside quotes", () => {
    expect(parseCsv('a,b\r\n"one, two","say ""hi""\nthere"\r\n')).toEqual([["a", "b"], ["one, two", 'say "hi"\nthere']]);
  });

  it("ignores the byte order mark and empty lines", () => {
    expect(parseCsv("\uFEFFa,b\n\n1,\n")).toEqual([["a", "b"], ["1", ""]]);
  });
});

describe("readHowWeFeel", () => {
  it("reads a check-in", () => {
    const { rows, unreadable } = read([{
      Date: "2026 Tue Nov 3 8:05 PM", Mood: "Calm; Pleased", "Tags (People)": "Friends", "Tags (Places)": "Home;Park",
      "Tags (Events)": "Reading", Exercise: "35.0", Sleep: "7.5", Meditation: "0.0", Steps: "", Notes: "Long walk,\nthen tea",
    }]);
    expect(unreadable).toBe(0);
    expect(rows).toEqual([{
      externalId: expect.stringMatching(/^2026-11-03T20:05~\w+$/), at: "2026-11-03T20:05", day: "2026-11-03", feelings: ["Calm", "Pleased"], people: ["Friends"],
      places: ["Home", "Park"], events: ["Reading"], note: "Long walk,\nthen tea", sleepHours: 7.5, exerciseMin: 35,
      meditationMin: null, steps: null,
    }]);
    expect(ImportFeelingsSchema.safeParse({ rows }).success).toBe(true);
  });

  it("counts a check-in at night to the day before when the day starts later", () => {
    const night = [{ Date: "2026 Wed Nov 4 2:20 AM", Mood: "Tired" }];
    expect(read(night, 4).rows[0]).toMatchObject({ day: "2026-11-03", at: "2026-11-04T02:20" });
    expect(read(night, 0).rows[0].day).toBe("2026-11-04");
  });

  it("keeps a 0 of sleep or exercise as a 0, and reads no answer from a 0 of meditation", () => {
    const [row] = read([{ Date: "2026 Tue Nov 3 8:05 PM", Mood: "Calm", Exercise: "0.0", Sleep: "0.0", Meditation: "0.0" }]).rows;
    expect(row).toMatchObject({ exerciseMin: 0, sleepHours: 0, meditationMin: null });
  });

  it("reads dates from a phone with a 24-hour clock, and with a narrow space before PM", () => {
    expect(read([{ Date: "2026 Tue Nov 3 20:05", Mood: "Calm" }]).rows[0].at).toBe("2026-11-03T20:05");
    expect(read([{ Date: "2026 Tue Nov 3 8:05\u202FPM", Mood: "Calm" }]).rows[0].at).toBe("2026-11-03T20:05");
  });

  it("keeps only the person's own words from the guided questions", () => {
    const Reflections = JSON.stringify([{ role: "assistant", text: "What helped?" }, { role: "user", text: "Going outside" }]);
    expect(read([{ Date: "2026 Tue Nov 3 8:05 PM", Mood: "Calm", Notes: "Better", Reflections }]).rows[0].note).toBe("Better\n\nGoing outside");
  });

  it("gives two check-ins in one minute their own ids, the same ones each time", () => {
    const twice = [{ Date: "2026 Tue Nov 3 8:05 PM", Mood: "Calm" }, { Date: "2026 Tue Nov 3 8:05 PM", Mood: "Sad" }];
    const ids = read(twice).rows.map((row) => row.externalId);
    expect(new Set(ids).size).toBe(2);
    expect(read(twice).rows.map((row) => row.externalId)).toEqual(ids);
  });

  it("counts rows it cannot read and refuses another file", () => {
    expect(read([{ Date: "yesterday", Mood: "Calm" }, { Date: "2026 Tue Nov 3 8:05 PM", Mood: "Calm" }]).unreadable).toBe(1);
    expect(() => readHowWeFeel("Name,Age\nA,1", 0)).toThrow("not a How We Feel export");
    expect(() => readHowWeFeel("", 0)).toThrow("not a How We Feel export");
  });
});

describe("feelingGroup", () => {
  it("sorts words by energy and pleasantness", () => {
    expect(["Upbeat", "At Ease", "Anxious", "Burned Out", "Meh"].map(feelingGroup)).toEqual([
      "high-pleasant", "low-pleasant", "high-unpleasant", "low-unpleasant", "low-unpleasant",
    ]);
  });

  it("puts words where How We Feel puts them", () => {
    expect(["Nostalgic", "Disgusted", "Insecure", "Vulnerable", "Humiliated", "Blissful", "Hyper", "Wishful", "Blessed"].map(feelingGroup)).toEqual([
      "low-unpleasant", "low-unpleasant", "low-unpleasant", "low-unpleasant", "low-unpleasant", "low-pleasant",
      "high-unpleasant", "high-pleasant", "low-pleasant",
    ]);
  });

  it("does not guess an unknown word", () => {
    expect(feelingGroup("Zorbed")).toBeNull();
  });
});
