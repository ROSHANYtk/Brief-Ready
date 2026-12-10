export const QUESTION_CATEGORIES = {
  scope: "Scope",
  timeline: "Timeline",
  budget: "Budget",
  audience: "Audience",
  technical: "Technical",
  content: "Content",
  design: "Design",
  success: "Success",
};

const q = (category, text, why) => ({ category, text, why });

export const QUESTION_LIBRARY = {
  website: [
    q("scope", "Which pages need to exist on launch day, and which can wait?", "Page count is the biggest driver of a site estimate."),
    q("scope", "Is this a new site or a rebuild of an existing one?", "Rebuilds carry migration and redirect work that never shows in a screenshot."),
    q("content", "Do you have final copy and images, or is writing and sourcing in scope?", "Missing copy stalls design and is the most common reason a launch slips."),
    q("audience", "Who is the visitor, and what is the one action they should take?", "A page that speaks to everyone converts no one."),
    q("technical", "Where will it be hosted, and who owns the domain and DNS?", "Launch day stalls when nobody has the DNS login."),
    q("design", "Is there an existing brand, or does this need a visual direction?", "Brand work is a separate scope from layout."),
    q("timeline", "What date does this have to be live, and what happens on that date?", "A demo day deadline changes the plan; 'soon' does not."),
    q("budget", "What range have you set aside for the build?", "Budget decides whether the answer is a template or a custom build."),
    q("success", "What has to be true 30 days after launch for this to be a win?", "Defines the metric you optimise instead of guessing."),
  ],
  web_app: [
    q("scope", "Who logs in, and what can each role do?", "Roles are the skeleton of every app screen."),
    q("scope", "Which tool does this replace today, and what must carry over?", "Replacing a tool means matching the workflows people already rely on."),
    q("technical", "Where does the data live now, and how do we get it in?", "Import work is routinely underestimated by a factor of two."),
    q("technical", "Does anything need to be real time?", "Realtime changes both the architecture and the running cost."),
    q("content", "What does an empty account look like on day one?", "Empty states are screens too, and they are where new users churn."),
    q("success", "Which single workflow must work perfectly at launch?", "Protects the core from being diluted by nice-to-haves."),
    q("timeline", "Is there a pilot group, or a public launch?", "A pilot can ship with rough edges; a public launch cannot."),
    q("budget", "Is this a fixed fee or a build-as-we-go engagement?", "Determines how much scope can change mid-build."),
    q("design", "Do you need a design system or just the screens in scope?", "A system is a much larger commitment than a set of screens."),
  ],
  mobile_app: [
    q("scope", "iOS, Android, or both, and in which order?", "Two platforms means two builds, two review processes and two QA passes."),
    q("technical", "Do users need accounts, and how do they sign in?", "Sign-in touches onboarding, support and privacy."),
    q("technical", "Does it need to work offline?", "Offline sync is the most expensive requirement in a mobile app."),
    q("technical", "Which OS versions and devices must be supported?", "Supporting old devices limits the APIs you can use."),
    q("scope", "Are push notifications part of launch?", "Push needs permissions, a backend and a reason to exist."),
    q("success", "What habit do you want users to build?", "The habit defines the home screen and the notification strategy."),
    q("timeline", "Have you accounted for App Store review time?", "Review can add days and a rejection cycle you cannot control."),
    q("budget", "Is the store listing in your name or mine?", "Developer account ownership blocks release if it is unclear."),
  ],
};