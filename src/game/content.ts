// All the words that make the little world feel alive.

export type SpotId =
  | "home" | "coffee" | "cat" | "garden" | "pond" | "cherry" | "arcade"
  | "windmill" | "observatory" | "launch" | "mushroom" | "snow" | "beach" | "switch";

export interface Zone {
  id: SpotId;
  name: string;
  sub: string;
  icon: string;
  radius: number; // world units
}

export const ZONES: Zone[] = [
  { id: "home", name: "Bootstrap Meadow", sub: "where it all began", icon: "🏡", radius: 9 },
  { id: "garden", name: "Idea Garden", sub: "plant something that doesn't exist yet", icon: "🌱", radius: 7 },
  { id: "pond", name: "Rubber Duck Pond", sub: "explain your problems here", icon: "🦆", radius: 10 },
  { id: "cherry", name: "Cherry Blossom Branch", sub: "every petal is a tiny commit", icon: "🌸", radius: 8 },
  { id: "arcade", name: "Arcade Dusk", sub: "insert coin to remember", icon: "🕹️", radius: 8 },
  { id: "windmill", name: "Build Hill", sub: "the windmill compiles the breeze", icon: "🌬️", radius: 8 },
  { id: "observatory", name: "Stargazer Ridge", sub: "look up from the screen", icon: "🔭", radius: 8 },
  { id: "launch", name: "Launch Pad", sub: "ship it when you're ready", icon: "🚀", radius: 8 },
  { id: "mushroom", name: "Glowcap Grove", sub: "dark mode, naturally", icon: "🍄", radius: 9 },
  { id: "snow", name: "Cold Start Summit", sub: "warm your circuits", icon: "❄️", radius: 10 },
  { id: "beach", name: "Cassette Cove", sub: "side B of summer", icon: "📼", radius: 9 },
  { id: "switch", name: "Theme Toggle", sub: "a very important switch", icon: "🌗", radius: 5 },
];

export type BugBehavior = "wander" | "hop" | "circle" | "race" | "shy" | "leak" | "twin" | "wobble" | "regress";

export interface BugDef {
  id: number;
  name: string;
  fix: string;
  commit: string;
  color: string;
  spot: SpotId;
  offset: [number, number];
  behavior: BugBehavior;
}

export const BUGS: BugDef[] = [
  { id: 0, name: "Null Pointer", fix: "It pointed at nothing. Now it points at a butterfly.", commit: "fix: null pointer now points at joy", color: "#ff6b6b", spot: "home", offset: [-5, 5], behavior: "wander" },
  { id: 1, name: "Off-by-One", fix: "There were 10 bugs. Or 9. Or 11.", commit: "fix: off-by-one (or two)", color: "#ffa53b", spot: "garden", offset: [2, 5], behavior: "hop" },
  { id: 2, name: "Infinite Loop", fix: "break; 🦋", commit: "fix: added break; to infinite loop", color: "#a77bff", spot: "cherry", offset: [-2, 4], behavior: "circle" },
  { id: 3, name: "Race Condition", fix: "You won the race. This time.", commit: "fix: won a race condition", color: "#2ec4d6", spot: "pond", offset: [-9, 3], behavior: "race" },
  { id: 4, name: "Heisenbug", fix: "It only behaved because you were watching.", commit: "fix: observed the heisenbug", color: "#8e9fbd", spot: "observatory", offset: [4, 4], behavior: "shy" },
  { id: 5, name: "Memory Leak", fix: "Garbage collected ✨", commit: "fix: plugged memory leak", color: "#4fbf67", spot: "mushroom", offset: [3, 3], behavior: "leak" },
  { id: 6, name: "Merge Conflict", fix: "<<<<<<< resolved >>>>>>>", commit: "merge: resolved (both were right)", color: "#f0609a", spot: "arcade", offset: [3, 4], behavior: "twin" },
  { id: 7, name: "Uncentered Div", fix: "Finally. place-items: center;", commit: "style: centered the div. FINALLY", color: "#3d9cf0", spot: "windmill", offset: [-3, 4], behavior: "wobble" },
  { id: 8, name: "Regression", fix: "It stayed fixed this time. Probably.", commit: "test: added regression test", color: "#ff7f50", spot: "launch", offset: [5, 2], behavior: "regress" },
  { id: 9, name: "Segfault", fix: "Core dumped… straight into a butterfly.", commit: "fix: segfault → butterfly", color: "#e0506a", spot: "snow", offset: [4, 3], behavior: "wander" },
];

export interface MemoryDef {
  id: number;
  title: string;
  text: string;
  spot: SpotId;
  offset: [number, number];
}

export const MEMORIES: MemoryDef[] = [
  { id: 0, title: "boot_sound.wav", text: "The whirr of a floppy drive at 7am, promising that something amazing was about to load.", spot: "home", offset: [-2.5, -6] },
  { id: 1, title: "first_words.py", text: "print('hello, world')\n\n…and the screen answered back. You've been chasing that feeling ever since.", spot: "pond", offset: [2.6, -1.5] },
  { id: 2, title: "one_more_level.sav", text: "Staying up way past bedtime, whispering 'just one more level' to nobody at all.", spot: "cherry", offset: [4.5, -3] },
  { id: 3, title: "dialup.mp3", text: "Krrr-shhh-BING-bong. The sound of the entire world connecting to your bedroom.", spot: "arcade", offset: [-5.5, -3.5] },
  { id: 4, title: "masterpiece.bmp", text: "A house drawn in a paint program with the spray-can tool. Objectively the best art ever made.", spot: "windmill", offset: [4, -3.5] },
  { id: 5, title: "turtle.logo", text: "A tiny turtle drawing squares on a green screen — because YOU told it to.", spot: "mushroom", offset: [-1, -5] },
  { id: 6, title: "summer_mix.tape", text: "Recording songs off the radio, praying the DJ wouldn't talk over the ending.", spot: "beach", offset: [4.5, 2.5] },
  { id: 7, title: "mentor.txt", text: "Someone who showed you how computers work, and truly believed you could make one dance.", spot: "snow", offset: [-4, 2] },
];

export const IDEAS = [
  "a game about a tiny robot",
  "an app that reminds you to drink water",
  "a website that is one perfect button",
  "a bot that writes poems about semicolons",
  "a garden you water with commits",
  "something for someone you love",
  "a synth made of raindrops",
  "the thing you keep putting off",
  "a map of every good bench",
  "an inbox that sends hugs",
];

export interface Catch {
  name: string;
  icon: string;
  note: string;
}

export const CATCHES: Catch[] = [
  { name: "Golden Semicolon", icon: "✨", note: "Legendary. It ends everything; beautifully." },
  { name: "Wild Pull Request", icon: "🐙", note: "+4,200 −3. Looks good to me." },
  { name: "Legacy Boot", icon: "🥾", note: "Nobody knows what it does. Do NOT delete it." },
  { name: "Message in a Bottle", icon: "🍾", note: "It reads: “works on my machine”." },
  { name: "404 Fish", icon: "🐟", note: "Fish not found. You caught it anyway." },
  { name: "Ducky Jr.", icon: "🐤", note: "He debugs in lowercase." },
  { name: "A Feature", icon: "🐠", note: "Formerly a bug." },
  { name: "Shiny Token", icon: "🪙", note: "Your context window feels warmer." },
];

export const LETTERS = [
  { from: "your first program", text: "Do you remember when we thought printing words on a screen was magic? It still is." },
  { from: "you, last Tuesday", text: "Reminder: you don't have to ship everything today. But maybe one small thing?" },
  { from: "the compiler", text: "Most of the bugs weren't your fault. (Some were.) I still like working with you." },
  { from: "🦆", text: "quack. (translation: come to the pond, the light is lovely right now)" },
  { from: "a stranger on the internet", text: "I used your tiny project once, years ago. It helped more than you'll ever know." },
];

export const CHATTER = [
  "hello, world!",
  "is this a feature?",
  "compiling joy…",
  "*happy beep*",
  "i love it here",
  "who wrote this? …oh. me.",
  "note to self: pet the cat",
  "this sky has great UI",
  "one more commit…",
  "touching grass.exe",
  "the view is not a bug",
  "beep boop, but make it cozy",
  "i should refactor that cloud",
];

export interface Constellation {
  id: number;
  name: string;
  story: string;
  points: [number, number][];
}

export const CONSTELLATIONS: Constellation[] = [
  {
    id: 0,
    name: "The Rubber Duck",
    story: "Listens to every developer at 3am. Has never once interrupted.",
    points: [[0.22, 0.62], [0.3, 0.76], [0.55, 0.78], [0.74, 0.68], [0.8, 0.52], [0.62, 0.55], [0.6, 0.34], [0.46, 0.26], [0.36, 0.36], [0.2, 0.38], [0.38, 0.48], [0.22, 0.62]],
  },
  {
    id: 1,
    name: "The Little Rocket",
    story: "Launches whenever someone, somewhere, presses deploy and holds their breath.",
    points: [[0.5, 0.14], [0.63, 0.34], [0.63, 0.62], [0.76, 0.8], [0.58, 0.72], [0.5, 0.86], [0.42, 0.72], [0.24, 0.8], [0.37, 0.62], [0.37, 0.34], [0.5, 0.14]],
  },
  {
    id: 2,
    name: "The Open Heart",
    story: "Made of every open-source contributor who fixed a typo just to be kind.",
    points: [[0.5, 0.35], [0.62, 0.2], [0.8, 0.24], [0.84, 0.44], [0.68, 0.64], [0.5, 0.82], [0.32, 0.64], [0.16, 0.44], [0.2, 0.24], [0.38, 0.2], [0.5, 0.35]],
  },
];
