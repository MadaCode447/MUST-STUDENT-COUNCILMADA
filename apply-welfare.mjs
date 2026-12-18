// Connects the Accommodation & Student Welfare feature to your existing files:
//   - adds the new database tables to prisma/schema.prisma
//   - adds the menu link, the admin link and the homepage section
// Run from the project root:  node apply-welfare.mjs
// Each file is checked on its own. A file that does not match is left untouched and reported. Safe to run twice.
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const schemaBlock = existsSync("prisma/welfare-schema.txt") ? readFileSync("prisma/welfare-schema.txt", "utf8") : null;

const tasks = [
  {
    file: "prisma/schema.prisma",
    edits: [{
      name: "database tables",
      done: "model WelfareReport",
      append: schemaBlock ? "\n\n" + schemaBlock : null,
    }],
  },
  {
    file: "src/components/Header.tsx",
    edits: [{
      name: "menu link (Student Services)",
      done: '["/welfare", "Accommodation & welfare"]',
      find: '["/societies", "Societies"],',
      replace: '["/societies", "Societies"], ["/welfare", "Accommodation & welfare"],',
    }],
  },
  {
    file: "src/app/admin/layout.tsx",
    edits: [{
      name: "admin sidebar link",
      done: '"/admin/welfare"',
      find: '["/admin/lost-and-found", "Lost & Found", "lostfound.manage"],',
      replace: '["/admin/lost-and-found", "Lost & Found", "lostfound.manage"],\n  ["/admin/welfare", "Accommodation & welfare", "welfare.manage"],',
    }],
  },
  {
    file: "src/app/page.tsx",
    edits: [
      {
        name: "homepage import",
        done: 'import { WelfareHomeSection } from "@/components/WelfareHomeSection";',
        find: 'import { HeroSlideshow } from "@/components/HeroSlideshow";',
        replace: 'import { HeroSlideshow } from "@/components/HeroSlideshow";\nimport { WelfareHomeSection } from "@/components/WelfareHomeSection";',
      },
      {
        name: "homepage section",
        done: "<WelfareHomeSection />",
        find: '<Section eyebrow="HERE WHEN YOU NEED US" title="Student services">',
        replace: '<WelfareHomeSection />\n\n      <Section eyebrow="HERE WHEN YOU NEED US" title="Student services">',
      },
    ],
  },
];

let failed = 0;
for (const t of tasks) {
  if (!existsSync(t.file)) { console.log(`${t.file}\n  SKIPPED: file not found (run this from the project root)`); failed++; continue; }
  let text = readFileSync(t.file, "utf8");
  const notes = [];
  let ok = true;
  for (const e of t.edits) {
    if (text.includes(e.done)) { notes.push(`already done: ${e.name}`); continue; }
    if (e.append !== undefined) {
      if (!e.append) { notes.push(`FAILED: ${e.name}: prisma/welfare-schema.txt is missing`); ok = false; break; }
      text = text.replace(/\s*$/, "") + e.append;
      notes.push(`updated: ${e.name}`);
      continue;
    }
    const count = text.split(e.find).length - 1;
    if (count !== 1) { notes.push(`FAILED: ${e.name}: expected the text once but found it ${count} times. Add it by hand (see INSTALL.md).`); ok = false; break; }
    text = text.replace(e.find, () => e.replace);
    notes.push(`updated: ${e.name}`);
  }
  if (ok) writeFileSync(t.file, text, "utf8"); else failed++;
  console.log(`${t.file}\n  ` + notes.join("\n  "));
}
console.log(failed ? `\n${failed} file(s) need attention (see above). Nothing else was changed.` : "\nDone. Now run: npx prisma db push");
process.exit(failed ? 1 : 0);
