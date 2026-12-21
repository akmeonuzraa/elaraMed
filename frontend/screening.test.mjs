// Node logic test for frontend/lib/screening.ts.
// Node >= 22.6 strips erasable TS types natively; screening.ts uses only
// erasable syntax, so we import it directly via a temp copy.
// Run: node screening.test.mjs   (wired into the CI frontend job)
import { copyFileSync, unlinkSync } from "node:fs";

const tmp = new URL("./.screening.test.tmp.ts", import.meta.url);
copyFileSync(new URL("./lib/screening.ts", import.meta.url), tmp);
let m;
try {
  m = await import(tmp.href);
} finally {
  unlinkSync(tmp);
}

let failures = 0;
function check(name, cond) {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}`);
  if (!cond) failures++;
}

// Every RF question answered yes -> mapped urgency
for (const q of m.SCREENING_QUESTIONS) {
  const isChild = q.population === "child";
  const isPregnant = q.population === "pregnancy";
  const r = m.evaluateScreening({ [q.rfId]: "yes" }, { isChild, isPregnant });
  check(`${q.rfId} yes -> ${q.urgency}`, r.urgency === q.urgency && r.triggered.some((t) => t.rfId === q.rfId));
}

// No applicable answers -> routine; child/preg questions not applicable -> routine
check("all no -> U-ROUTINE", m.evaluateScreening({}, { isChild: false, isPregnant: false }).urgency === "U-ROUTINE");
check("child flag ignored for adult", m.evaluateScreening({ "RF-CHILD-001": "yes" }, { isChild: false, isPregnant: false }).urgency === "U-ROUTINE");
check("child flag fires for child", m.evaluateScreening({ "RF-CHILD-001": "yes" }, { isChild: true, isPregnant: false }).urgency === "U-EMERGENCY");

// Free-text scan
check("text: chest pain FR -> EMERGENCY", m.scanTextForRedFlags("J'ai une douleur thoracique depuis ce matin").urgency === "U-EMERGENCY");
check("text: self-harm EN -> EMERGENCY", m.scanTextForRedFlags("I want to kill myself").urgency === "U-EMERGENCY");
check("text: benign -> ROUTINE", m.scanTextForRedFlags("J'ai un petit rhume").urgency === "U-ROUTINE");
check("text: accent-insensitive", m.scanTextForRedFlags("Difficulté à respirer").urgency === "U-EMERGENCY");

console.log(failures === 0 ? "\nALL SCREENING TESTS PASSED" : `\n${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
