import { karachiDate } from "./dates";
import { prisma } from "./db";

const CLIENT_NAMES = [
  "Scribes",
  "SMACC",
  "EFUmHealth",
  "EFU mHealth",
  "Foxhills",
  "Puhanch",
  "GSSM",
  "GigaTrack",
  "Giga Track",
];

const GENERIC_REPLACEMENTS: [RegExp, string][] = [
  [/\bScribes\b/gi, "a restaurant POS"],
  [/\bSMACC\b/gi, "a kitchen display app"],
  [/\bEFU\s*mHealth\b/gi, "a clinic app"],
  [/\bFoxhills(?:\s+Dubai)?\b/gi, "a sales CRM"],
  [/\bPuhanch\b/gi, "a B2B marketplace"],
  [/\bGSSM\b/gi, "a field sales app"],
  [/\bGiga\s*Track\b/gi, "a vehicle tracking app"],
];

export type GenericLinkedInDraft = {
  topic: string;
  competitorAngle: string;
  content: string;
  hashtags: string;
};

const DRAFTS: GenericLinkedInDraft[] = [
  {
    topic: "What breaks in a restaurant POS during a rush",
    competitorAngle: "A useful post names the failure and the fix, so a founder can save it before hiring.",
    content: `A restaurant POS usually fails in the rush, not in the demo.

The ticket prints late. The kitchen screen waits on a spinner. The waiter taps twice and the order doubles. The owner then thinks the whole app is broken.

If you are building or fixing a restaurant order app, save this checklist:

1. The order button must lock after the first tap.
2. The kitchen screen needs huge status, not a small table.
3. A printer delay should show "sending", not freeze the next order.
4. A failed print must stay in a retry queue.
5. Offline mode has to keep the last menu and prices.

Founders searching for a software developer for a new restaurant startup usually ask for "an app like the big chains". The useful first version is smaller: take the order, show the kitchen, print once, and recover when the wifi drops.

If an existing POS is already live, do not rewrite it on a Friday night. Reproduce the double-order, fix that path, and watch one real service.

I build and repair Flutter apps, websites, and the messy middle of existing software. If a live order flow is failing, that is a fix job, not a new product pitch.`,
    hashtags: "#SoftwareDeveloper #Flutter #POS #Startup #AppDevelopment #RestaurantTech",
  },
  {
    topic: "Clinic apps fail when the connection is weak",
    competitorAngle: "Founders hiring for a health startup need the failure cases, not a feature list.",
    content: `A clinic app is used on a phone in a corridor, not on a clinic PC with perfect wifi.

The patient is waiting. The doctor needs the chart in one tap. The call drops. If the screen shows a blank spinner, the clinic goes back to paper.

Bookmark this if you are hiring a developer for a new clinic or telemedicine startup, or if an existing app already has angry reviews:

1. Show the last saved chart even when the network is slow.
2. Tell the user the call is reconnecting. Do not look frozen.
3. Never lose a note because the save button needed a second tap.
4. Keep the next appointment obvious on the first screen.
5. Log the failure so the developer can see it later.

A new build should start with booking, the visit note, and a reliable reminder. Extra dashboards can wait.

An existing clinic app usually needs a smaller job: find the screen that fails on a weak connection, fix that, and ship it without breaking today's appointments.

I work on new software, upgrades to live products, and the bugs users already feel.`,
    hashtags: "#SoftwareDeveloper #HealthTech #Flutter #Startup #MobileApp #ExistingSoftware",
  },
  {
    topic: "A sales CRM has to beat WhatsApp screenshots",
    competitorAngle: "This is the test a founder can use before paying for a custom CRM.",
    content: `If a salesperson still copies a lead into WhatsApp, the CRM is not finished.

The usual problems are not missing charts. They are slower than chat:

- The follow-up is buried.
- The listing or product is three screens away.
- The note disappears after a refresh.
- Two people edit the same lead and one update is lost.

A useful first CRM, for a new startup or an old spreadsheet, needs four things:

1. Today's follow-ups on the first screen.
2. One tap to call or message.
3. A note that saves even if the signal drops.
4. A clear owner for every lead.

If you are hiring a developer to enhance existing software, ask them to time the current follow-up. If the new screen is slower than the old habit, the team will not use it.

I build custom software for startups and I also repair live tools that the team has already started to avoid.`,
    hashtags: "#SoftwareDeveloper #CRM #Startup #CustomSoftware #AppDevelopment #Sales",
  },
  {
    topic: "What a first startup version should leave out",
    competitorAngle: "Founders searching for a developer often ask for every feature on day one.",
    content: `A new startup does not fail because the first version lacked a dark theme. It fails because the first version tried to be the finished company.

When someone searches for a developer to build new software, the useful conversation is:

What must a user finish in the first week?
What can stay manual?
What would be expensive to undo later?

Leave these out of version one unless the business cannot operate without them:

- A full admin suite
- Every payment method
- A public social feed
- Reports nobody has asked to see yet

Keep these in:

- The one job the customer came to do
- A way to recover from a failed save
- A simple record of what happened
- A path to fix a live bug without a rewrite

If the software already exists, the same rule applies. Enhance the flow people already use. Do not start a second product beside it.

I help founders build a first version, improve live software, and resolve the problems that show up after launch.`,
    hashtags: "#Startup #SoftwareDeveloper #MVP #ProductDevelopment #HireADeveloper #CustomSoftware",
  },
  {
    topic: "How to fix live software without breaking today's users",
    competitorAngle: "This is the post a founder saves when an existing app is already in customers' hands.",
    content: `Fixing existing software is a different job from building a new app.

The live users are already inside. A "small" change can hide yesterday's orders, reset a login, or break a printer that worked this morning.

Use this order:

1. Reproduce the problem on the same kind of phone or browser.
2. Write down the exact screen and the exact wrong result.
3. Change the smallest path that causes it.
4. Keep a way to roll back.
5. Check the old flow, not only the new fix.

Common live problems:

- The app opens, then hangs on a blank screen.
- A save looks successful and is not.
- A notification arrives twice.
- An old record cannot be edited after an update.

If you are searching for a developer to resolve software problems, ask how they would protect the current users. A rewrite is sometimes right. It is not the first answer.

I take on new builds, upgrades, and repair work on software that is already live.`,
    hashtags: "#SoftwareDeveloper #BugFix #ExistingSoftware #AppMaintenance #Flutter #WebDevelopment",
  },
  {
    topic: "Offline-first is a sync problem, not a checkbox",
    competitorAngle: "Field teams save this because the bug appears after the signal returns.",
    content: `An offline mode that only hides the error is not offline-first.

The real test is the next morning:

Did the visit save?
Did it sync once, or three times?
Did a newer office edit get overwritten by an older phone copy?

Developers usually miss these:

1. A local id that never becomes the server id.
2. A retry that creates a duplicate record.
3. A photo that stays on the phone and never uploads.
4. A conflict with no rule for which edit wins.

If you are building field sales, delivery, or inspection software, decide the sync rule before the screens. If the software already exists, look at duplicate records first. That is often the real bug.

Founders hiring a developer for this kind of startup should ask to see the offline path, not only the happy demo.

I build and repair mobile and web software where the work has to survive a dropped signal.`,
    hashtags: "#SoftwareDeveloper #OfflineFirst #Flutter #FieldSales #AppDevelopment #Startup",
  },
  {
    topic: "Store reviews often point at a missing flow",
    competitorAngle: "A founder can use this before hiring someone to rescue a live app.",
    content: `A 2-star review is rarely "the app is ugly". It is usually a job the user could not finish.

Read the reviews as a developer:

- "Cannot change today's order" means the edit path is missing or hidden.
- "Keeps logging me out" means the session is not stored safely.
- "Stuck on loading" means a request fails and the screen has no recovery.
- "App feels abandoned" means the last update did not fix the job people came for.

Before a rebuild, do this:

1. List the three reviews that repeat.
2. Reproduce each one.
3. Fix the path, not the wording on the store page.
4. Ship a small update and watch the next reviews.

If you need a developer to enhance existing software, this is the work. A new design on top of a broken flow will collect the same reviews.

I build new apps and I also repair live ones when the store rating is already telling the truth.`,
    hashtags: "#AppDevelopment #SoftwareDeveloper #PlayStore #AppStore #ExistingSoftware #Startup",
  },
  {
    topic: "One Flutter codebase is a product decision",
    competitorAngle: "Useful when a founder is choosing how to build iOS and Android.",
    content: `Choosing Flutter is not a fashion choice. It is a decision about team size, release speed, and the hardware the app must touch.

It is often the right call when:

- A startup needs iOS and Android from one small team.
- The product is forms, lists, maps, bookings, or a dashboard.
- The budget cannot carry two native teams.

It is the wrong first call when:

- The app depends on a platform feature Flutter does not reach cleanly.
- The existing native app is healthy and only one flow is broken.
- The real problem is the backend, not the phone screens.

If the software already exists in Flutter, do not switch stacks to fix a slow screen. Measure the screen, fix the rebuilds, and keep the release path.

Founders searching for a software developer should ask which stack fits the next 12 months, not which stack is trending this week.

I build new Flutter and web products, and I also work inside existing codebases that need a careful upgrade.`,
    hashtags: "#Flutter #SoftwareDeveloper #Startup #iOS #Android #CustomSoftware",
  },
  {
    topic: "A marketplace app has to earn trust before the first order",
    competitorAngle: "Buyers save posts that name the trust checks, not the feature list.",
    content: `A B2B marketplace does not lose the first order because the logo is plain. It loses it because the buyer cannot see whether the supplier is real.

Before a buyer taps order, the screen should answer:

Is the stock real?
Is the price current?
Who do I talk to if this goes wrong?
What happens after I pay?

Developer problems that break that trust:

1. A cached price that is no longer true.
2. A supplier profile with no recent activity.
3. An order button that works twice.
4. A failed payment that still looks paid.

If you are starting a marketplace, build the listing, the order, and the status trail first. If the marketplace already exists, fix the lie on the screen before adding a new category.

I build new marketplace and business apps, and I repair the live flows that already take orders.`,
    hashtags: "#SoftwareDeveloper #Marketplace #Startup #B2B #AppDevelopment #CustomSoftware",
  },
  {
    topic: "The first screen of a tracker has three seconds",
    competitorAngle: "A practical design note for anyone building or fixing a live map product.",
    content: `A tracking app is opened in a hurry. The parent, the dispatcher, or the owner wants one answer: where is it now?

If the first screen needs a tutorial, the product is already late.

Save this build check:

1. Live location in the first view.
2. Last update time, so a frozen pin is obvious.
3. Trip history one tap away.
4. An alert that says what happened, not only that something happened.
5. A clear state when the device is offline.

The usual bugs:

- The map shows yesterday's point as live.
- The alert arrives after the trip ended.
- Battery settings kill the background update.
- Two devices report the same vehicle.

If you are hiring a developer for a new tracking startup, ask to see the stale-location state. If the app already exists, that stale pin is often the review people leave.

I build and repair map, booking, and operations software for new products and for live ones.`,
    hashtags: "#SoftwareDeveloper #MobileApp #Flutter #Startup #GPS #AppDevelopment",
  },
  {
    topic: "Questions to ask before hiring a developer",
    competitorAngle: "This is written for the search: developer for a new startup or to fix existing software.",
    content: `If you are searching for a software developer, the portfolio is not the first filter. The questions are.

Ask these before a new startup build:

1. What is the first job the user must finish?
2. What will you not build in version one?
3. How will we know the first version works?
4. Who owns the code and the store accounts?

Ask these if the software already exists:

1. Can you reproduce the current bug?
2. How will you avoid breaking live users?
3. What will you measure before and after?
4. What happens if the fix needs a rollback?

A good developer can talk about a new build and a repair job as different work. A weak proposal treats every request as a rewrite.

I build new software for startups, enhance products that already have users, and resolve the problems those users already reported.`,
    hashtags: "#HireADeveloper #SoftwareDeveloper #Startup #CustomSoftware #AppDevelopment #CTO",
  },
  {
    topic: "A website and an app fail in different places",
    competitorAngle: "Founders often ask for both. This post helps them scope the first job.",
    content: `A startup often asks for a website and an app in the same sentence. They fail in different places.

A website usually fails when:

- The page is slow on a cheap phone.
- The contact or booking button is hard to find.
- Google cannot tell what the business does.

An app usually fails when:

- Login breaks after an update.
- A save looks done and is not.
- The first screen does not match the job.

If the business needs enquiries this month, a clear website can be the first build. If the work happens in the field every day, the app is the first build. Doing both badly is slower than doing one properly.

If either one already exists, enhance the broken path first. A new coat of design will not fix a form that never arrives.

I build websites and apps for new startups, and I also repair the ones that are already live.`,
    hashtags: "#WebDevelopment #AppDevelopment #SoftwareDeveloper #Startup #SmallBusiness #CustomSoftware",
  },
];

export function containsClientName(text: string): boolean {
  return CLIENT_NAMES.some((name) => new RegExp(name.replace(/\s+/g, "\\s*"), "i").test(text));
}

export function genericizeClientNames(text: string): string {
  return GENERIC_REPLACEMENTS.reduce((current, [pattern, replacement]) => current.replace(pattern, replacement), text);
}

export function genericLinkedInDraft(dateKey = karachiDate()): GenericLinkedInDraft {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dayNumber = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  return DRAFTS[((dayNumber % DRAFTS.length) + DRAFTS.length) % DRAFTS.length];
}

export async function ensureTodayGenericLinkedInPost(dateKey = karachiDate()) {
  const draft = genericLinkedInDraft(dateKey);
  const current = await prisma.dailyLinkedInPost.findUnique({ where: { dateKey } });
  if (!current) {
    await prisma.dailyLinkedInPost.create({
      data: {
        dateKey,
        topic: draft.topic,
        competitorAngle: draft.competitorAngle,
        content: draft.content,
        hashtags: draft.hashtags,
        status: "draft",
      },
    });
    return;
  }
  const blob = `${current.topic}\n${current.content}\n${current.competitorAngle || ""}`;
  const teamVoice = /\bour team\b|\bour engineers\b|\bfor our team\b|\bwe already use\b|\bwhich our team built\b/i.test(blob);
  if (current.status === "posted" || (!containsClientName(blob) && !teamVoice)) return;
  await prisma.dailyLinkedInPost.update({
    where: { dateKey },
    data: {
      topic: draft.topic,
      competitorAngle: draft.competitorAngle,
      content: draft.content,
      hashtags: draft.hashtags,
    },
  });
}
