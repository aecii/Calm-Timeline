# Calm Feed

A Brave extension that folds posts on x.com. It runs in the browser. Post text is not sent anywhere.

## Load it

1. Open `brave://extensions`.
2. Turn on Developer mode.
3. Choose Load unpacked.
4. Select this folder: `C:\Users\aecii\CalmFeed`.
5. Open [x.com](https://x.com) and refresh the page.
6. Click the Calm Feed icon and choose Sync muted words.

Folded posts are removed from the timeline. Counts stay in this popup and on the toolbar icon. Review log lists what was folded.

## What it folds

- Words from your X muted-words list, after a sync.
- Extra words you add in Options.
- English buzzword and engagement-bait phrases.
- English posts that are both political and hostile.
- English anti-AI sentiment. A slogan such as "AI slop" folds on its own. A plain mention of AI stays unless the post is also hostile.
- English religious overtones. A Bible citation, a scripture quote, or a line such as "as a Christian" or "God bless" folds on its own. One ordinary word such as "church" or "prayer" stays unless another religious word is in the same post. Smaller boxes can leave citations and quotes on while ordinary words stay, or the other way around.
- English culture-war phrases from either side, such as "cancel culture," "check your privilege," "go woke go broke," or "defund the police." A single word such as "woke" stays unless the post is also hostile. Smaller boxes cover slogans and labels, gender and sex, race and immigration, abortion, and Israel and Palestine slogans.
- YCH, open commissions, raffles, adoptables, art trades, and giveaways. A line such as "commissions open," "YCH," or "raffle" folds on its own. Ordinary wording such as "out of commission" or "the European Commission" stays. The box is on until you turn it off.
- Promoted posts, if that box is on.

The popup says whether Calm Feed is running on the open tab, how many posts are in view, and how many are folded. The total stays after Brave restarts. The badge on the icon is the count for this session. Nothing from Calm Feed is drawn on the timeline.

Review log, in the popup, lists discarded posts. Each entry links to the post on X. The log keeps the latest 200.

A political word by itself stays. Hostility that is not political stays unless you turn that option on. A Bible citation or a line such as "God bless" folds at every sensitivity. A culture-war phrase does too. A YCH, commission, or raffle line does too. On Lenient, ordinary religious words need three in one post. Balanced folds two. Strict folds one. Lenient, Balanced, and Strict change how many signals are required.

Turning the main religious box or the main culture-war box off turns that whole set off, even if a smaller box stays on.

"Built-in phrases to leave alone" drops an exact built-in line, such as maga, god bless, or John 3:16. Muted words and extra words still fold.

Accounts listed under "Accounts to leave alone" skip the bait, religious, culture-war, commission, and tone rules. Muted words and extra words still apply to them.

## Muted words

X has no public API for muted keywords. While you are logged in, Sync reads the same muted-word list the x.com page loads for your account. If X refuses the request, open Settings → Privacy and safety → Mute and block → Muted words, then sync again. The list is stored only in the extension's local storage.

X already hides many muted posts on Home. Calm Feed also checks the post text that still gets rendered, including quotes, search, profiles, and replies.

## Limits

Tone matching is a word list, not a reader. It misses sarcasm, irony, and languages other than English. X changes its page markup, so a future redesign can make folding miss posts until the selectors are updated.
