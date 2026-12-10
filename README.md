# Calm Timeline

Tired of the drama and the idiotic tumult on X? So am I. This extension is designed to filter out the noise, so you may give your attention to creative, civil people, rather than the dramatic meltdowns of the common rabble.

It runs in Brave or Chrome. Post text is not sent anywhere. About twice a day it asks GitHub for the version number in this repository. When a newer number is published, the popup says so. It does not download or install the update.

## Screenshots

The toolbar popup, the options page, and the review log. Counts and log lines in these pictures are examples.

![Calm Timeline popup](screenshots/popup.png)

![Calm Timeline options](screenshots/options.png)

![Calm Timeline review log](screenshots/log.png)

## Install

Calm Timeline is not in the Chrome Web Store. Install it from this folder on a desktop browser. It does not install on the X phone app.

1. Download [Calm-Timeline-main.zip](https://github.com/aecii/Calm-Timeline/archive/refs/heads/main.zip), or clone `https://github.com/aecii/Calm-Timeline`.
2. Unzip it to a folder you will keep. If that folder is deleted or moved, the extension stops working.
3. Open `brave://extensions` in Brave, or `chrome://extensions` in Chrome.
4. Turn on Developer mode.
5. Choose Load unpacked.
6. Select the unzipped folder that contains `manifest.json`. From the zip, that folder is named `Calm-Timeline-main`.
7. Open [x.com](https://x.com) and refresh the page.
8. While logged in to X, click the Calm Timeline icon and choose Sync muted words. Pin the icon from the extensions menu if you do not see it.

Brave and Chrome do not auto-update an unpacked extension. When a newer version is on GitHub, the popup links to it. Replace the files in that same folder, or run `git pull` if you cloned it. On the extensions page, click Reload on the Calm Timeline card, then refresh x.com. Your muted words, options, and review log stay in the browser. Choose Not now to hide the notice until a later version.

Folded posts are removed from the timeline. Counts stay in this popup and on the toolbar icon. Review log lists what was folded.

## What it folds

- Words from your X muted-words list, after a sync.
- Extra words you add in Options.
- English ethnic slurs. One slur folds the post at every sensitivity. An account you leave alone still loses that post.
- English buzzword and engagement-bait phrases.
- English posts that are both political and hostile.
- English anti-AI sentiment. A slogan such as "AI slop" folds on its own. A plain mention of AI stays unless the post is also hostile.
- English religious overtones. A Bible citation, a scripture quote, or a line such as "as a Christian" or "God bless" folds on its own. One ordinary word such as "church" or "prayer" stays unless another religious word is in the same post. Smaller boxes can leave citations and quotes on while ordinary words stay, or the other way around.
- English culture-war phrases from either side, such as "cancel culture," "check your privilege," "go woke go broke," or "defund the police." A single word such as "woke" stays unless the post is also hostile. Smaller boxes cover slogans and labels, gender and sex, race and immigration, abortion, and Israel and Palestine slogans.
- YCH, open commissions, raffles, adoptables, art trades, and giveaways. A line such as "commissions open," "YCH," or "raffle" folds on its own. Ordinary wording such as "out of commission" or "the European Commission" stays. The box is on until you turn it off.
- Promoted posts, if that box is on.

The popup says whether Calm Timeline is running on the open tab, how many posts are in view, and how many are folded. The total stays after Brave restarts. The badge on the icon is the count for this session. Nothing from Calm Timeline is drawn on the timeline.

Review log, in the popup, lists discarded posts. Each entry links to the post on X. The log keeps the latest 200.

A political word by itself stays. Hostility that is not political stays unless you turn that option on. An ethnic slur folds at every sensitivity. A Bible citation or a line such as "God bless" folds at every sensitivity. A culture-war phrase does too. A YCH, commission, or raffle line does too. On Lenient, ordinary religious words need three in one post. Balanced folds two. Strict folds one. Lenient, Balanced, and Strict change how many signals are required.

Turning the main religious box or the main culture-war box off turns that whole set off, even if a smaller box stays on.

"Built-in phrases to leave alone" drops an exact built-in line, such as maga, god bless, or John 3:16. Muted words, extra words, and ethnic slurs still fold.

Accounts listed under "Accounts to leave alone" skip the bait, religious, culture-war, commission, and tone rules. Muted words, extra words, and ethnic slurs still apply to them.

## Muted words

X has no public API for muted keywords. While you are logged in, Sync reads the same muted-word list the x.com page loads for your account. If X refuses the request, open Settings → Privacy and safety → Mute and block → Muted words, then sync again. The list is stored only in the extension's local storage.

X already hides many muted posts on Home. Calm Timeline also checks the post text that still gets rendered, including quotes, search, profiles, and replies.

## Limits

Tone matching is a word list, not a reader. It misses sarcasm, irony, and languages other than English. X changes its page markup, so a future redesign can make folding miss posts until the selectors are updated.
