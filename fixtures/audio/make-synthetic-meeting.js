const fs = require("fs");
const { execFileSync } = require("child_process");
const meSpeak = require("mespeak");
meSpeak.loadConfig(require("mespeak/src/mespeak_config.json"));
const voices = {
  us: require("mespeak/voices/en/en-us.json"),
  rp: require("mespeak/voices/en/en-rp.json"),
  wm: require("mespeak/voices/en/en-wm.json"),
};
for (const v of Object.values(voices)) meSpeak.loadVoice(v);
// Three distinct speakers: voice, variant, pitch, speed.
const S = {
  ADA: { voice: "en/en-rp", variant: "f2", pitch: 72, speed: 150 },
  TUNDE: { voice: "en/en-us", variant: "m3", pitch: 30, speed: 158 },
  EMEKA: { voice: "en/en-wm", variant: "m7", pitch: 52, speed: 150 },
};
const lines = [
  ["ADA", "Good afternoon everyone. My name is Adaeze, and I will chair this meeting. Tunde and Emeka are here. We have three things today: the new supplier price, the point of sale problem, and the December stock."],
  ["TUNDE", "Good afternoon Adaeze. Tunde here. I am ready."],
  ["EMEKA", "Good afternoon. Emeka here. Make we start."],
  ["ADA", "First item. Emeka, you spoke to the rice supplier. What did they say?"],
  ["EMEKA", "Yes. They increased the price again. The fifty kilogram bag was eighty five thousand naira last month. Now it is ninety two thousand. They said it is because of transport and the dollar."],
  ["ADA", "Ninety two thousand? That one don cost well well."],
  ["TUNDE", "The supplier in Mile twelve sells it for eighty nine thousand, but delivery is five thousand extra per trip."],
  ["ADA", "Emeka, please compare the two suppliers, including fuel for our own bus, and send me the numbers by Friday."],
  ["EMEKA", "No wahala. I will send it by Friday."],
  ["ADA", "Second item. The point of sale machine. Customers are complaining that transfers do not reflect."],
  ["TUNDE", "Yes. Yesterday alone, three customers paid and it did not show until evening. One woman left the shop angry."],
  ["ADA", "Okay. From today, we will use the Opay machine as the main one. The Moniepoint machine is only a backup. That is our decision."],
  ["TUNDE", "Understood. I will also call Moniepoint tomorrow morning so they can come and check the machine."],
  ["ADA", "Thank you Tunde. Third item. December is coming and customers will buy plenty. We need to stock up before the fifteenth of December."],
  ["EMEKA", "How many bags should we buy?"],
  ["ADA", "We will decide the quantity after we see your price comparison on Friday. I do not want to guess."],
  ["TUNDE", "Customers are also asking if we will do home delivery in December."],
  ["ADA", "That is a good idea, but we have not decided who will do it. Let us discuss delivery at the next meeting."],
  ["EMEKA", "One more thing. The generator is using too much fuel. We spend almost forty thousand naira every week."],
  ["ADA", "I know. I will get a quotation for solar panels from an installer next week."],
  ["ADA", "Let me summarise. Emeka will compare the two rice suppliers and send the numbers by Friday. Tunde will call Moniepoint tomorrow morning. Opay is now our main machine. I will get a solar quotation next week. We will discuss delivery and the stock quantity next time."],
  ["TUNDE", "That is correct."],
  ["EMEKA", "Correct. Thank you madam."],
  ["ADA", "Our next meeting is next Monday, same time. Thank you everyone. Let us go back to work."],
];
const parts = [];
lines.forEach(([who, text], i) => {
  const s = S[who];
  const buf = meSpeak.speak(text, { rawdata: "buffer", voice: s.voice, variant: s.variant, pitch: s.pitch, speed: s.speed, wordgap: 1 });
  const f = `part-${String(i).padStart(2, "0")}.wav`;
  fs.writeFileSync(f, Buffer.from(buf));
  parts.push(f);
});
fs.writeFileSync("list.txt", parts.map((p) => `file '${p}'\nfile 'gap.wav'`).join("\n"));
console.log("parts", parts.length);
