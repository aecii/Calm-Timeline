const test = require("node:test");
const assert = require("node:assert/strict");
const { analyze } = require("../src/filter.js");

function decide(text, settings) {
  return analyze(text, Object.assign({
    sensitivity: "balanced",
    useMutedWords: true,
    useCustomWords: true,
    useBait: true,
    usePoliticalTone: true,
    useReligious: true,
    useCultureWar: true,
    useCommissions: true,
    useAntiAi: true,
    useHostility: false,
    mutedWords: [],
    customWords: "",
  }, settings));
}

test("blank text stays", function () {
  assert.equal(decide("   ").hide, false);
});

test("muted word uses a boundary and ignores category", function () {
  const hit = decide("I saw a cat outside", { mutedWords: ["cat"] });
  const miss = decide("What category is this", { mutedWords: ["cat"] });
  assert.equal(hit.hide, true);
  assert.equal(hit.reason, "muted");
  assert.equal(miss.hide, false);
});

test("muted phrase and hashtag form both match", function () {
  assert.equal(decide("I want ice cream tonight", { mutedWords: ["ice cream"] }).hide, true);
  assert.equal(decide("Reading about the #Election", { mutedWords: ["election"] }).hide, true);
});

test("urls are not scanned for muted words", function () {
  assert.equal(decide("Look https://example.com/cat-photos", { mutedWords: ["cat"] }).hide, false);
});

test("custom words fold even when the tone rules are off", function () {
  const result = decide("Quiet note about bridges", {
    customWords: "bridges",
    useBait: false,
    usePoliticalTone: false,
  });
  assert.equal(result.reason, "custom");
});

test("politics alone stays visible", function () {
  assert.equal(decide("The senator spoke about the election today.").hide, false);
});

test("hostility alone stays visible unless that switch is on", function () {
  assert.equal(decide("I feel like an idiot about this recipe.").hide, false);
  const on = decide("I feel like an idiot, a clown, and a moron.", { useHostility: true });
  assert.equal(on.reason, "hostility");
});

test("politics plus an insult folds at balanced and waits at lenient", function () {
  const text = "The senator is a clown.";
  assert.equal(decide(text).reason, "political-tone");
  assert.equal(decide(text, { sensitivity: "lenient" }).hide, false);
  assert.equal(decide("The senator is a clown and a traitor.", { sensitivity: "lenient" }).reason, "political-tone");
});

test("a weak political word needs a stronger pairing", function () {
  assert.equal(decide("The government is garbage.").hide, false);
  assert.equal(decide("The government is garbage and a disgrace.").reason, "political-tone");
  assert.equal(decide("The government is garbage.", { sensitivity: "strict" }).reason, "political-tone");
});

test("one bait phrase folds at balanced and stays at lenient", function () {
  const text = "You won't believe what the park looked like.";
  assert.equal(decide(text).reason, "bait");
  assert.equal(decide(text, { sensitivity: "lenient" }).hide, false);
  const curly = decide("You won’t believe this park.");
  assert.equal(curly.reason, "bait");
});

test("short excitement stays at strict", function () {
  assert.equal(decide("Yes!!!", { sensitivity: "strict" }).hide, false);
});

test("allowlisted accounts still honor muted words", function () {
  const bait = decide("You won't believe this.", { skipSoft: true });
  const muted = decide("You won't believe this spoiler.", { skipSoft: true, mutedWords: ["spoiler"] });
  assert.equal(bait.hide, false);
  assert.equal(muted.reason, "muted");
});

test("a plain mention of AI stays visible", function () {
  assert.equal(decide("I tried a new AI model for the background.").hide, false);
});

test("anti-AI slogans fold at every sensitivity", function () {
  assert.equal(decide("AI slop is everywhere.").reason, "anti-ai");
  assert.equal(decide("AI slop is everywhere.", { sensitivity: "lenient" }).reason, "anti-ai");
  assert.equal(decide("#AISlop again", { sensitivity: "strict" }).reason, "anti-ai");
});

test("an AI mention folds when the post is also hostile", function () {
  assert.equal(decide("ChatGPT is garbage.").reason, "anti-ai");
  assert.equal(decide("ChatGPT is garbage.", { sensitivity: "lenient" }).hide, false);
  assert.equal(decide("ChatGPT is garbage and a disgrace.", { sensitivity: "lenient" }).reason, "anti-ai");
});

test("anti-AI can be turned off and skipped for allowlisted accounts", function () {
  assert.equal(decide("AI slop is everywhere.", { useAntiAi: false }).hide, false);
  assert.equal(decide("AI slop is everywhere.", { skipSoft: true }).hide, false);
});

test("turning a category off drops only that category", function () {
  assert.equal(decide("You won't believe this.", { useBait: false }).hide, false);
  assert.equal(decide("The senator is a clown.", { usePoliticalTone: false }).hide, false);
  assert.equal(decide("spoiler alert", { mutedWords: ["spoiler"], useMutedWords: false }).hide, false);
  assert.equal(decide("John 3:16", { useReligious: false }).hide, false);
  assert.equal(decide("Cancel culture again.", { useCultureWar: false }).hide, false);
});

test("a bible citation folds at every sensitivity", function () {
  assert.equal(decide("Please read John 3:16 tonight.").detail, "Religious: John 3:16");
  assert.equal(decide("JOHN 3:16", { sensitivity: "lenient" }).reason, "religious");
  assert.equal(decide("1 Corinthians 13:4-7", { sensitivity: "strict" }).detail, "Religious: 1 Corinthians 13:4");
  assert.equal(decide("Psalm 23").detail, "Religious: Psalm 23");
  assert.equal(decide("Ps. 23").detail, "Religious: Ps. 23");
  assert.equal(decide("Phil 4:13").reason, "religious");
  assert.equal(decide("2 Chronicles 7:14").reason, "religious");
  assert.equal(decide("Romans 8:28").reason, "religious");
  assert.equal(decide("Notes at https://example.com/john-3:16").hide, false);
});

test("a scripture quote or a virtue-signal line folds", function () {
  assert.equal(decide("For God so loved the world.").detail, "Religious: for god so loved the world");
  assert.equal(decide("As a Christian I had to share this.").reason, "religious");
  assert.equal(decide("God bless you all.").reason, "religious");
  assert.equal(decide("God’s plan is bigger.").reason, "religious");
  assert.equal(decide("Faith over fear, always.").reason, "religious");
});

test("casual oaths and ordinary mentions stay", function () {
  assert.equal(decide("Oh my god, that movie was good.").hide, false);
  assert.equal(decide("Jesus Christ, that hurt.").hide, false);
  assert.equal(decide("Thank god the build finished.").hide, false);
  assert.equal(decide("God damn this traffic.").hide, false);
  assert.equal(decide("Meet John at 3:16.").hide, false);
  assert.equal(decide("Meet me at 3:16.").hide, false);
  assert.equal(decide("I went to church.").hide, false);
  assert.equal(decide("The style bible for small kitchens.").hide, false);
  assert.equal(decide("Corinthians won 3-1.").hide, false);
  assert.equal(decide("John has 3 dogs.").hide, false);
  assert.equal(decide("I like this recipe.").hide, false);
  assert.equal(decide("Proverbs about kitchens.").hide, false);
});

test("ordinary religious words fold together, and one folds on strict", function () {
  const pair = "The sermon at church ran long.";
  assert.equal(decide(pair).reason, "religious");
  assert.equal(decide(pair).detail, "Religious tone");
  assert.equal(decide(pair, { sensitivity: "lenient" }).hide, false);
  assert.equal(decide("The pastor's sermon at church ran long.", { sensitivity: "lenient" }).reason, "religious");
  assert.equal(decide("I went to church.", { sensitivity: "strict" }).reason, "religious");
});

test("religious folding can be turned off and skipped for allowlisted accounts", function () {
  assert.equal(decide("John 3:16", { useReligious: false }).hide, false);
  assert.equal(decide("God bless you.", { skipSoft: true }).hide, false);
  assert.equal(decide("God bless this spoiler.", { skipSoft: true, mutedWords: ["spoiler"] }).reason, "muted");
});

test("culture-war phrases fold at every sensitivity", function () {
  assert.equal(decide("Cancel culture is exhausting.").detail, "Culture war: cancel culture");
  assert.equal(decide("Go woke go broke.", { sensitivity: "lenient" }).reason, "culture-war");
  assert.equal(decide("Check your privilege.", { sensitivity: "strict" }).reason, "culture-war");
  assert.equal(decide("Defund the police.").reason, "culture-war");
  assert.equal(decide("Trans women are women.").reason, "culture-war");
  assert.equal(decide("All lives matter.").reason, "culture-war");
  assert.equal(decide("From the river to the sea.").reason, "culture-war");
  assert.equal(decide("My body, my choice.").reason, "culture-war");
  assert.equal(decide("Let's go Brandon.").reason, "culture-war");
});

test("a single culture-war-adjacent word stays", function () {
  assert.equal(decide("That movie felt woke.").hide, false);
  assert.equal(decide("She is trans.").hide, false);
  assert.equal(decide("The flight was cancelled.").hide, false);
  assert.equal(decide("I believe women should be paid the same.").hide, false);
  assert.equal(decide("Karen brought cookies.").hide, false);
  assert.equal(decide("The CRT shader looks sharp.").hide, false);
  assert.equal(decide("I want ice cream tonight.").hide, false);
});

test("culture-war folding can be turned off and skipped for allowlisted accounts", function () {
  assert.equal(decide("Cancel culture again.", { useCultureWar: false }).hide, false);
  assert.equal(decide("Cancel culture again.", { skipSoft: true }).hide, false);
  assert.equal(decide("Cancel culture spoiler.", { skipSoft: true, mutedWords: ["spoiler"] }).reason, "muted");
});

test("culture-war groups and religious pieces can be turned off on their own", function () {
  assert.equal(decide("Cancel culture again.", { useCultureSlogans: false }).hide, false);
  assert.equal(decide("Trans women are women.", { useCultureSlogans: false }).reason, "culture-war");
  assert.equal(decide("Trans women are women.", { useCultureGender: false }).hide, false);
  assert.equal(decide("Open borders.").reason, "culture-war");
  assert.equal(decide("Open borders.", { useCultureRace: false }).hide, false);
  assert.equal(decide("My body, my choice.", { useCultureAbortion: false }).hide, false);
  assert.equal(decide("From the river to the sea.", { useCultureConflict: false }).hide, false);
  assert.equal(decide("God bless you.", { useReligiousQuotes: false }).hide, false);
  assert.equal(decide("John 3:16", { useReligiousQuotes: false }).hide, false);
  assert.equal(decide("The sermon at church ran long.", { useReligiousQuotes: false }).reason, "religious");
  assert.equal(decide("The sermon at church ran long.", { useReligiousWords: false }).hide, false);
  assert.equal(decide("John 3:16", { useReligiousWords: false }).reason, "religious");
  assert.equal(decide("Cancel culture again.", { useCultureWar: false, useCultureSlogans: true }).hide, false);
  assert.equal(decide("John 3:16", { useReligious: false, useReligiousQuotes: true }).hide, false);
});

test("ych, commission, and raffle posts fold at every sensitivity", function () {
  assert.equal(decide("Commissions are open this week.").detail, "Commissions: commissions are open");
  assert.equal(decide("YCH auction tonight.", { sensitivity: "lenient" }).reason, "commissions");
  assert.equal(decide("Check this #YCH").reason, "commissions");
  assert.equal(decide("Art raffle is up.", { sensitivity: "strict" }).reason, "commissions");
  assert.equal(decide("Adoptable, offers welcome.").reason, "commissions");
  assert.equal(decide("Your character here.").reason, "commissions");
  assert.equal(decide("Comms open for June.").reason, "commissions");
  assert.equal(decide("Big giveaway tonight.").reason, "commissions");
});

test("ordinary commission and auction wording stays", function () {
  assert.equal(decide("The machine is out of commission.").hide, false);
  assert.equal(decide("The European Commission published a report.").hide, false);
  assert.equal(decide("I might commission a portrait later.").hide, false);
  assert.equal(decide("They adopted a dog from the shelter.").hide, false);
  assert.equal(decide("The auction house is downtown.").hide, false);
  assert.equal(decide("Press enter to start.").hide, false);
});

test("commission folding can be turned off, skipped, or left alone", function () {
  assert.equal(decide("Commissions are open.", { useCommissions: false }).hide, false);
  assert.equal(decide("YCH auction tonight.", { skipSoft: true }).hide, false);
  assert.equal(decide("Office raffle tonight.", { skipPhrases: "raffle" }).hide, false);
  assert.equal(decide("YCH and a raffle.", { skipPhrases: "ych" }).reason, "commissions");
  assert.equal(decide("Commissions open spoiler.", { mutedWords: ["spoiler"] }).reason, "muted");
});

test("a built-in phrase can be left alone", function () {
  assert.equal(decide("MAGA rally tonight.", { skipPhrases: "maga" }).hide, false);
  assert.equal(decide("Cancel culture and MAGA.", { skipPhrases: "maga" }).reason, "culture-war");
  assert.equal(decide("God bless you all.", { skipPhrases: "god bless" }).hide, false);
  assert.equal(decide("Please read John 3:16 tonight.", { skipPhrases: "John 3:16" }).hide, false);
  assert.equal(decide("Psalm 23 and John 3:16", { skipPhrases: "John 3:16" }).detail, "Religious: Psalm 23");
  assert.equal(decide("spoiler about maga", { skipPhrases: "maga", mutedWords: ["spoiler"] }).reason, "muted");
  assert.equal(decide("AI slop is everywhere.", { skipPhrases: "ai slop" }).hide, false);
  assert.equal(decide("You won't believe what the park looked like.", { skipPhrases: "you won't believe" }).hide, false);
});

test("an ethnic slur folds at every sensitivity", function () {
  assert.equal(decide("What a kike.").detail, "Ethnic slur: kike");
  assert.equal(decide("What a kike.", { sensitivity: "lenient" }).reason, "ethnic-slur");
  assert.equal(decide("What a kike.", { sensitivity: "strict" }).reason, "ethnic-slur");
  assert.equal(decide("He said sand nigger.").detail, "Ethnic slur: sand nigger");
  assert.equal(decide("Check this #Wetback").reason, "ethnic-slur");
  assert.equal(decide("towel  head again").reason, "ethnic-slur");
});

test("a longer ordinary word that only contains a slur stays", function () {
  assert.equal(decide("Japan is on the itinerary.").hide, false);
  assert.equal(decide("A Japanese maple in the yard.").hide, false);
  assert.equal(decide("A raccoon crossed the road.").hide, false);
  assert.equal(decide("The cocoon hatched.").hide, false);
  assert.equal(decide("Spicy noodles tonight.").hide, false);
  assert.equal(decide("That was niggardly of them.").hide, false);
  assert.equal(decide("He gave a snigger.").hide, false);
  assert.equal(decide("I bought crackers.").hide, false);
  assert.equal(decide("Gypsy jazz on the radio.").hide, false);
  assert.equal(decide("She is Jewish.").hide, false);
});

test("ethnic slurs still fold when an account or phrase is left alone", function () {
  assert.equal(decide("What a kike.", { useEthnicSlurs: false }).hide, false);
  assert.equal(decide("What a kike.", { skipSoft: true }).reason, "ethnic-slur");
  assert.equal(decide("What a kike.", { skipPhrases: "kike" }).reason, "ethnic-slur");
  assert.equal(decide("kike spoiler", { mutedWords: ["spoiler"] }).reason, "muted");
});
